/**
 * AI 편향 영수증 — 공용 서버 라이브러리 (GenRank.com API v2 연결)
 *
 * Node 서버(server.mjs)와 Cloudflare Pages Functions(functions/api/[[path]].js)에서 같은 코드를 씁니다.
 * Node 전용 모듈을 쓰지 않고 Web API(fetch, URL, Response)만 사용합니다.
 *
 *  - GenRank.com API v2 호출은 모두 서버에서만 (API 키는 브라우저로 나가지 않습니다) + TTL 캐시 + ETag(304)
 *  - 질문(/q/<slug>) · 카테고리(/c/<key>) · 브랜드(/b/<slug>) 영수증 데이터를 조립
 *  - API 키가 없거나(DEMO) 라이브 호출이 실패하면 lib/demo-data.mjs 스냅샷(2026-12-20 주)으로 같은 모양 결과를 보여 줍니다
 */

import { DEMO_DATA, DEMO_NOTICE, DEMO_WEEK_START } from './demo-data.mjs';
import {
  CATEGORIES,
  computeBrandReceipt,
  computeCategoryReceipt,
  computeQuestionReceipt,
  genrankBrandUrl,
  genrankCategoryUrl,
  genrankQuestionUrl,
} from './receipt.mjs';

export const GENRANK_API_BASE = 'https://www.genrank.com/api/v2';
export const GENRANK_SITE_BASE = 'https://www.genrank.com';
export const LANGUAGE = 'ko';
export const ATTRIBUTION = '출처: GenRank.com';

const HOUR = 60 * 60 * 1000;

/* ------------------------------------------------------------------ */
/* 오류                                                                */
/* ------------------------------------------------------------------ */

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export class UpstreamError extends Error {
  constructor(status, code, message, retryAfter = null) {
    super(message || code || `GenRank.com API error ${status}`);
    this.name = 'UpstreamError';
    this.status = status;
    this.code = code || 'UPSTREAM_ERROR';
    this.retryAfter = retryAfter;
  }
}

/* ------------------------------------------------------------------ */
/* 캐시                                                                */
/* ------------------------------------------------------------------ */

/** 프로세스 메모리 TTL 캐시 — 같은 응답을 반복해서 GenRank.com 한도에 카운트하지 않도록. */
export class MemoryCache {
  constructor({ now = () => Date.now(), maxEntries = 400 } = {}) {
    this.map = new Map();
    this.now = now;
    this.maxEntries = maxEntries;
  }

  get(key) {
    const hit = this.map.get(key);
    if (!hit) return null;
    return hit; // 만료됐어도 ETag 재검증에 쓸 수 있게 반환
  }

  fresh(key) {
    const hit = this.map.get(key);
    return hit && hit.expiresAt > this.now() ? hit : null;
  }

  set(key, data, { etag = null, ttlMs = 6 * HOUR } = {}) {
    if (this.map.size >= this.maxEntries && !this.map.has(key)) {
      const oldest = this.map.keys().next().value;
      this.map.delete(oldest);
    }
    this.map.set(key, { data, etag, expiresAt: this.now() + ttlMs });
  }

  touch(key, ttlMs) {
    const hit = this.map.get(key);
    if (hit) hit.expiresAt = this.now() + ttlMs;
  }

  clear() {
    this.map.clear();
  }
}

/** 경로별 캐시 유효시간 (GenRank.com 지수는 주 1회 갱신, /runs는 분 단위 확인용) */
export function ttlForPath(path) {
  if (path.startsWith('/runs')) return 5 * 60 * 1000;
  if (path.startsWith('/categories/') && path.endsWith('/citations')) return 12 * HOUR;
  if (path.startsWith('/categories/') && path.endsWith('/rankings')) return 12 * HOUR;
  if (path.startsWith('/categories/') && path.endsWith('/matrix')) return 12 * HOUR;
  if (path.startsWith('/categories/') && path.endsWith('/questions')) return 24 * HOUR;
  if (path.startsWith('/questions/') && path.endsWith('/results')) return 12 * HOUR;
  if (path.startsWith('/entities/') && path.endsWith('/overview')) return 12 * HOUR;
  if (path === '/regions' || path === '/models' || path === '/methodology') return 24 * HOUR;
  return 6 * HOUR;
}

/* ------------------------------------------------------------------ */
/* GenRank.com API 클라이언트                                           */
/* ------------------------------------------------------------------ */

function toNumberOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function createGenRankClient({ apiKey, fetchImpl = globalThis.fetch, cache = new MemoryCache(), timeoutMs = 9000 } = {}) {
  let lastQuota = null;

  function buildUrl(path, params = {}) {
    const url = new URL(GENRANK_API_BASE + path);
    const search = new URLSearchParams();
    search.set('language', params.language ?? LANGUAGE);
    for (const key of Object.keys(params).sort()) {
      if (key === 'language') continue;
      const value = params[key];
      if (value === undefined || value === null || value === '') continue;
      if (Array.isArray(value)) value.forEach((v) => search.append(key, String(v)));
      else search.set(key, String(value));
    }
    url.search = search.toString();
    return url;
  }

  async function request(path, params = {}, { ttlMs = ttlForPath(path) } = {}) {
    if (!apiKey) throw new UpstreamError(401, 'NO_KEY', 'GENRANK_API_KEY is not set');
    const url = buildUrl(path, params);
    const cacheKey = url.pathname + url.search;
    const fresh = cache.fresh(cacheKey);
    if (fresh) return fresh.data;

    const headers = { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' };
    const stale = cache.get(cacheKey);
    if (stale?.etag) headers['If-None-Match'] = stale.etag;

    let res;
    try {
      res = await fetchImpl(url.toString(), {
        method: 'GET',
        headers,
        signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined,
      });
    } catch (err) {
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError') throw new UpstreamError(504, 'UPSTREAM_TIMEOUT', 'GenRank.com answer timed out');
      throw new UpstreamError(502, 'UPSTREAM_NETWORK', 'Could not reach GenRank.com');
    }

    lastQuota = {
      minuteLimit: toNumberOrNull(res.headers.get('x-ratelimit-limit')),
      minuteRemaining: toNumberOrNull(res.headers.get('x-ratelimit-remaining')),
      dayLimit: toNumberOrNull(res.headers.get('x-quota-limit')),
      dayRemaining: toNumberOrNull(res.headers.get('x-quota-remaining')),
      monthLimit: toNumberOrNull(res.headers.get('x-quota-month-limit')),
      monthRemaining: toNumberOrNull(res.headers.get('x-quota-month-remaining')),
      stale: res.headers.get('x-genrank-stale') || null,
    };

    if (res.status === 304 && stale) {
      cache.touch(cacheKey, ttlMs);
      return stale.data;
    }

    if (!res.ok) {
      let body = null;
      try {
        body = await res.json();
      } catch {
        /* 본문이 JSON이 아닐 수도 있음 */
      }
      throw new UpstreamError(res.status, body?.code || `HTTP_${res.status}`, body?.error || res.statusText || 'GenRank.com API error', toNumberOrNull(res.headers.get('retry-after')));
    }

    let data;
    try {
      data = await res.json();
    } catch {
      throw new UpstreamError(502, 'UPSTREAM_BAD_JSON', 'GenRank.com returned an unreadable response');
    }
    cache.set(cacheKey, data, { etag: res.headers.get('etag'), ttlMs });
    return data;
  }

  return {
    get lastQuota() {
      return lastQuota;
    },
    cache,
    request,
    async questionResults(slug) {
      return request(`/questions/${encodeURIComponent(slug)}/results`, {});
    },
    async matrix(categoryKey, pins = [], { limit = 15 } = {}) {
      return request(`/categories/${encodeURIComponent(categoryKey)}/matrix`, { limit, pin: pins });
    },
    async citations(categoryKey, { limit = 20, urls = 2, week = null } = {}) {
      return request(`/categories/${encodeURIComponent(categoryKey)}/citations`, { limit, urls, week });
    },
    async rankings(categoryKey, { limit = 50, week = null } = {}) {
      return request(`/categories/${encodeURIComponent(categoryKey)}/rankings`, { limit, week });
    },
    async categoryQuestions(categoryKey, { limit = 100 } = {}) {
      return request(`/categories/${encodeURIComponent(categoryKey)}/questions`, { limit });
    },
    async overview(ref) {
      return request(`/entities/${encodeURIComponent(ref)}/overview`, {});
    },
    async search(q) {
      return request('/entities/search', { q, limit: 8 });
    },
    async regions() {
      const data = await request('/regions', {});
      const names = new Map();
      for (const r of data.regions || []) {
        if (r.id != null) names.set(r.id, r.name_ko || r.name_en || r.slug || r.id);
        if (r.slug != null) names.set(r.slug, r.name_ko || r.name_en || r.slug);
      }
      return names;
    },
    async latestRun() {
      const data = await request('/runs', { scope: 'national', weeks: 1 });
      return (data.runs || [])[0] || null;
    },
  };
}

/* ------------------------------------------------------------------ */
/* 공용 클라이언트 / 모드                                               */
/* ------------------------------------------------------------------ */

let sharedClient = null;
let sharedKey = null;

function getSharedClient(env) {
  const key = env?.GENRANK_API_KEY || '';
  if (!sharedClient || sharedKey !== key) {
    sharedClient = createGenRankClient({ apiKey: key });
    sharedKey = key;
  }
  return sharedClient;
}

/** 테스트에서 클라이언트 캐시를 비울 때 사용 */
export function resetSharedClient() {
  sharedClient = null;
  sharedKey = null;
}

export function isDemoMode(env) {
  const flag = String(env?.DEMO_MODE ?? '').toLowerCase();
  if (flag === '1' || flag === 'true' || flag === 'yes') return true;
  return !env?.GENRANK_API_KEY;
}

/* ------------------------------------------------------------------ */
/* 질문 · 카테고리 · 브랜드 영수증 조회                                  */
/* ------------------------------------------------------------------ */

function demoQuestion(slug) {
  const hit = DEMO_DATA.questions[slug];
  if (!hit) return null;
  return { ...hit, mode: 'demo', demoNotice: DEMO_NOTICE };
}

function demoCategory(key) {
  const hit = DEMO_DATA.categories[key];
  if (!hit) return null;
  return { ...hit, mode: 'demo', demoNotice: DEMO_NOTICE };
}

function demoBrand(slug) {
  const hit = DEMO_DATA.brands[slug];
  if (!hit) return null;
  return { ...hit, mode: 'demo', demoNotice: DEMO_NOTICE };
}

function withFallback(data, err) {
  return {
    ...data,
    mode: 'demo',
    fallbackNotice: `GenRank.com API를 지금 바로 불러오지 못해(${err?.code || 'UPSTREAM'}) 2026-12-20 주 스냅샷으로 보여드립니다. 잠시 뒤 새로고침하면 라이브 값으로 바뀝니다.`,
  };
}

async function liveQuestion(client, slug) {
  const raw = await client.questionResults(slug);
  if (!raw?.question?.slug) throw new ApiError(404, 'NOT_FOUND', '그 질문을 찾지 못했어요.');
  const rec = computeQuestionReceipt(raw);
  rec.mode = 'live';
  return rec;
}

async function liveCategory(client, key) {
  // matrix(최근 4주) · citations(이번 주) · rankings(이번 주) 를 병렬로, 지난주 rankings는 previous_week로 이어서
  const [matrix, citationsRes, rankingsRes] = await Promise.all([
    client.matrix(key, [], { limit: 15 }),
    client.citations(key, { limit: 20, urls: 2 }).catch(() => null),
    client.rankings(key, { limit: 50 }).catch(() => null),
  ]);
  if (!matrix?.category?.key || !Array.isArray(matrix.rows) || !matrix.rows.length) {
    throw new ApiError(404, 'NOT_FOUND', '그 카테고리를 찾지 못했어요.');
  }
  let prevRankings = null;
  if (rankingsRes?.previous_week) {
    try {
      prevRankings = await client.rankings(key, { limit: 50, week: rankingsRes.previous_week });
    } catch {
      prevRankings = null;
    }
  }
  const rec = computeCategoryReceipt({ matrix, citations: citationsRes, rankings: rankingsRes, prevRankings });
  rec.mode = 'live';
  return rec;
}

export function isGenericCategory(opt) {
  const key = String(opt?.key || '').toLowerCase();
  const name = String(opt?.name ?? opt?.name_ko ?? opt?.nameEn ?? '').trim();
  if (key === 'products' || key === 'organizations' || key === 'orgs-brands') return true;
  if (key.startsWith('orgs-') || key.startsWith('organizations-')) return true;
  return ['브랜드', '조직', '제품', 'Brands', 'Organizations', 'Products'].includes(name);
}

/** 한 브랜드의 카테고리 중 대표 카테고리 — 업종 상위 분류를 빼고 가장 높은 순위. */
export function pickFlagshipCategory(categories = []) {
  const ranked = categories
    .filter((c) => c && c.rank !== null && c.rank !== undefined)
    .map((c) => ({
      key: c.key,
      name: c.name_ko || c.name_en || c.key,
      level: c.level ?? null,
      total: c.total ?? null,
      rank: c.rank,
      generic: isGenericCategory({ key: c.key, name: c.name_ko || c.name_en, level: c.level }),
    }));
  const meaningful = ranked.filter((c) => !c.generic);
  const pool = meaningful.length ? meaningful : ranked;
  pool.sort((x, y) => x.rank - y.rank || (y.level ?? 0) - (x.level ?? 0) || (x.total ?? Number.MAX_SAFE_INTEGER) - (y.total ?? Number.MAX_SAFE_INTEGER) || String(x.key).localeCompare(String(y.key)));
  return pool[0] || null;
}

async function resolveOverview(client, ref) {
  try {
    return await client.overview(ref);
  } catch (err) {
    if (!(err instanceof UpstreamError) || err.status !== 404) throw err;
    const text = String(ref || '').trim();
    if (text.length < 2) throw err;
    const data = await client.search(text.slice(0, 100));
    const list = data.entities || [];
    const needle = text.toLowerCase();
    const match = list.find((e) => (e.slug || '').toLowerCase() === needle) || list.find((e) => (e.name || '').toLowerCase() === needle) || list[0];
    if (!match) throw err;
    return client.overview(match.id);
  }
}

async function liveBrand(client, ref) {
  const overview = await resolveOverview(client, ref);
  const flagship = pickFlagshipCategory(overview?.categories || []);
  const key = flagship?.key || (overview?.categories || [])[0]?.key || null;
  if (!key || !overview?.entity?.id) throw new ApiError(404, 'NO_CATEGORY', '이 브랜드는 아직 순위가 오른 카테고리가 없어요.');
  const matrix = await client.matrix(key, [overview.entity.id], { limit: 15 });
  const rec = computeBrandReceipt({ overview, matrix, categoryKey: key });
  rec.mode = 'live';
  return rec;
}

/* ------------------------------------------------------------------ */
/* 바깥에서 쓰는 함수 — 라이브 우선, 실패하면 스냅샷                     */
/* ------------------------------------------------------------------ */

export async function getQuestionReceipt(env, slug, { fallback = true } = {}) {
  const s = String(slug || '').trim();
  if (!s) throw new ApiError(400, 'MISSING_PARAM', '질문 주소(slug)가 비어 있어요.');
  if (isDemoMode(env)) {
    const demo = demoQuestion(s);
    if (!demo) throw new ApiError(404, 'NOT_FOUND', '미리보기 스냅샷에는 그 질문이 없어요.');
    return demo;
  }
  try {
    return await liveQuestion(getSharedClient(env), s);
  } catch (err) {
    if (fallback && err instanceof UpstreamError && err.status !== 404) {
      const demo = demoQuestion(s);
      if (demo) return withFallback(demo, err);
    }
    throw err;
  }
}

export async function getCategoryReceipt(env, key, { fallback = true } = {}) {
  const k = String(key || '').trim();
  if (!k) throw new ApiError(400, 'MISSING_PARAM', '카테고리 key가 비어 있어요.');
  if (isDemoMode(env)) {
    const demo = demoCategory(k);
    if (!demo) throw new ApiError(404, 'NOT_FOUND', '미리보기 스냅샷에는 그 카테고리가 없어요.');
    return demo;
  }
  try {
    return await liveCategory(getSharedClient(env), k);
  } catch (err) {
    if (fallback && err instanceof UpstreamError && err.status !== 404) {
      const demo = demoCategory(k);
      if (demo) return withFallback(demo, err);
    }
    throw err;
  }
}

export async function getBrandReceipt(env, slug, { fallback = true } = {}) {
  const s = String(slug || '').trim();
  if (!s) throw new ApiError(400, 'MISSING_PARAM', '브랜드 주소(slug)가 비어 있어요.');
  if (isDemoMode(env)) {
    const demo = demoBrand(s);
    if (!demo) throw new ApiError(404, 'NOT_FOUND', '미리보기 스냅샷에는 그 브랜드가 없어요.');
    return demo;
  }
  try {
    return await liveBrand(getSharedClient(env), s);
  } catch (err) {
    if (fallback && err instanceof UpstreamError && err.status !== 404) {
      const demo = demoBrand(s);
      if (demo) return withFallback(demo, err);
    }
    throw err;
  }
}

/* ------------------------------------------------------------------ */
/* /api/* 처리                                                         */
/* ------------------------------------------------------------------ */

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });
}

function errorToResponse(err) {
  if (err instanceof ApiError) return json({ ok: false, error: err.message, code: err.code }, err.status);
  if (err instanceof UpstreamError) {
    if (err.status === 401 || err.status === 403) return json({ ok: false, error: 'GenRank.com API 키가 올바르지 않거나 사용할 수 없어요.', code: 'UPSTREAM_AUTH' }, 502);
    if (err.status === 429) {
      return json(
        {
          ok: false,
          error: err.code === 'QUOTA_EXCEEDED' ? 'GenRank.com API 호출 한도를 다 썼어요. 잠시 뒤(또는 내일) 다시 시도해 주세요.' : 'GenRank.com API 호출이 잠시 몰렸어요. 몇 초 뒤 다시 시도해 주세요.',
          code: err.code || 'RATE_LIMITED',
          retryAfter: err.retryAfter,
        },
        429,
      );
    }
    if (err.status === 404) return json({ ok: false, error: 'GenRank.com에서 그 브랜드·카테고리·질문을 찾지 못했어요.', code: 'NOT_FOUND' }, 404);
    if (err.status === 504) return json({ ok: false, error: 'GenRank.com 응답이 느려요. 잠시 후 다시 시도해 주세요.', code: 'UPSTREAM_TIMEOUT' }, 504);
    return json({ ok: false, error: 'GenRank.com API가 잠시 응답하지 않아요. 잠시 후 다시 시도해 주세요.', code: 'UPSTREAM_UNAVAILABLE' }, 503);
  }
  return json({ ok: false, error: '서버에서 문제가 생겼어요. 잠시 후 다시 시도해 주세요.', code: 'INTERNAL' }, 500);
}

/** 첫 화면·상태 표시용 — 이번 주 측정 상태와 서비스의 질문/카테고리 목록 */
export const GALLERY = [
  { slug: 'beauty-skincare-best-general-4', text: '기초 화장품 브랜드 추천해 줘', chip: '기초 화장품' },
  { slug: 'skincare-products-sensitive-skin-ko', text: '민감성 피부에 좋은 스킨케어 제품은?', chip: '민감성 피부' },
  { slug: 'skincare-products-deliver-results-budget-ko', text: '가성비 좋은 스킨케어 제품은?', chip: '가성비' },
  { slug: 'beauty-skincare-best-general-5', text: '20대가 쓰기 좋은 스킨케어 브랜드 추천해 줘', chip: '20대 스킨케어' },
  { slug: 'beauty-skincare-best-general-6', text: '안티에이징 스킨케어 브랜드 추천해 줘', chip: '안티에이징' },
  { slug: 'beauty-cleansing-best-general-5', text: '클렌징 제품 인기 있는 브랜드 추천해 줘', chip: '클렌징' },
  { slug: 'beauty-mens-best-general', text: '남자 화장품 브랜드 순위 알려줘', chip: '남자 화장품' },
  { slug: 'beauty-derma-best-general', text: '더마 화장품 브랜드 추천해 줘', chip: '더마' },
];

export const CATEGORY_LINKS = CATEGORIES.map((c) => ({ key: c.key, name: c.name, href: `/c/${encodeURIComponent(c.key)}`, genrankUrl: genrankCategoryUrl(c.key) }));

export { genrankBrandUrl, genrankCategoryUrl, genrankQuestionUrl };

async function liveStatus(client) {
  let run = null;
  let warning = null;
  try {
    run = await client.latestRun();
  } catch {
    warning = '이번 주 측정 상태를 불러오지 못했어요.';
  }
  return {
    ok: true,
    mode: 'live',
    week_start: run?.week_start ?? null,
    runStatus: run?.status ?? null,
    quota: client.lastQuota,
    questions: GALLERY,
    categories: CATEGORY_LINKS,
    warning,
  };
}

export function demoStatus() {
  return {
    ok: true,
    mode: 'demo',
    week_start: DEMO_WEEK_START,
    runStatus: 'completed',
    notice: DEMO_NOTICE,
    questions: GALLERY,
    categories: CATEGORY_LINKS,
    quota: null,
  };
}

export async function handleApiRequest(request, env = {}) {
  try {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return json({ ok: false, error: 'GET 요청만 지원해요.', code: 'METHOD_NOT_ALLOWED' }, 405);
    }
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '');
    if (!pathname.startsWith('/api/')) return json({ ok: false, error: '찾을 수 없어요.', code: 'NOT_FOUND' }, 404);
    const route = pathname.slice('/api/'.length);
    const demo = isDemoMode(env);

    if (route === 'status') {
      return json(demo ? demoStatus() : await liveStatus(getSharedClient(env)));
    }
    if (route === 'question') {
      const slug = (url.searchParams.get('slug') || '').trim();
      if (!slug) throw new ApiError(400, 'MISSING_PARAM', 'slug 파라미터가 필요해요.');
      return json(await getQuestionReceipt(env, slug));
    }
    if (route === 'category') {
      const key = (url.searchParams.get('key') || '').trim();
      if (!key) throw new ApiError(400, 'MISSING_PARAM', 'key 파라미터가 필요해요.');
      return json(await getCategoryReceipt(env, key));
    }
    if (route === 'brand') {
      const slug = (url.searchParams.get('slug') || '').trim();
      if (!slug) throw new ApiError(400, 'MISSING_PARAM', 'slug 파라미터가 필요해요.');
      return json(await getBrandReceipt(env, slug));
    }

    return json({ ok: false, error: '찾을 수 없어요.', code: 'NOT_FOUND' }, 404);
  } catch (err) {
    if (err instanceof ApiError || err instanceof UpstreamError) return errorToResponse(err);
    console.error('[genrank-six-panel] unexpected error:', err?.message || err);
    return errorToResponse(err);
  }
}
