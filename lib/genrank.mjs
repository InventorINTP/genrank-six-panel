/**
 * AI 6인 심사단 — 공용 서버 라이브러리
 *
 * Node 서버(server.mjs)와 Cloudflare Pages Functions(functions/api/[[path]].js)에서
 * 같은 코드를 그대로 씁니다. Node 전용 모듈을 쓰지 않고 Web API(fetch, URL, Response)만 사용합니다.
 *
 * 하는 일
 *  1. GenRank.com API v2 호출 (서버에서만 — 키는 브라우저로 나가지 않습니다) + TTL 캐시 + ETag(304)
 *  2. 두 브랜드의 'AI 서비스별 표심'과 순위·추이·동반 언급·출처·지역을 하나의 결과로 조립
 *  3. API 키가 없을 때는 lib/demo-snapshot.mjs의 공개 페이지 스냅샷으로 같은 모양의 결과를 반환
 */

import {
  DEMO_CATEGORY,
  DEMO_ENTITIES,
  DEMO_EXAMPLES,
  DEMO_META,
  DEMO_SURFACES,
  DEMO_TRIALS,
  DEMO_WEEKS,
  LIVE_EXAMPLES,
} from './demo-snapshot.mjs';
import {
  attachPlaybooks,
  computeBrandGap,
  computeCategoryGap,
  genrankBrandUrl,
  genrankCategoryUrl,
  isGenericCategory,
  pickFlagshipCategory,
} from './playbook.mjs';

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

/**
 * 프로세스 메모리 TTL 캐시.
 * GenRank.com 순위는 일주일에 한 번 바뀌므로, 같은 요청을 반복해서 API 한도에
 * 카운트하지 않도록 응답을 저장해 둡니다. (한도: 기본 키 분당 10·하루 100·월 1,000)
 */
export class MemoryCache {
  constructor({ now = () => Date.now(), maxEntries = 500 } = {}) {
    this.map = new Map();
    this.now = now;
    this.maxEntries = maxEntries;
  }

  get(key) {
    const hit = this.map.get(key);
    if (!hit) return null;
    if (hit.expiresAt <= this.now()) return hit; // 만료됐어도 ETag 재검증에 쓸 수 있게 반환
    return hit;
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
  if (path.startsWith('/entities/search')) return 24 * HOUR;
  if (path.startsWith('/entities/') && path.endsWith('/overview')) return 12 * HOUR;
  if (path.startsWith('/categories/') && path.endsWith('/matrix')) return 12 * HOUR;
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

export function createGenRankClient({
  apiKey,
  fetchImpl = globalThis.fetch,
  cache = new MemoryCache(),
  timeoutMs = 9000,
} = {}) {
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
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
        throw new UpstreamError(504, 'UPSTREAM_TIMEOUT', 'GenRank.com answer timed out');
      }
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
      throw new UpstreamError(
        res.status,
        body?.code || `HTTP_${res.status}`,
        body?.error || res.statusText || 'GenRank.com API error',
        toNumberOrNull(res.headers.get('retry-after')),
      );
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
    async search(q) {
      return request('/entities/search', { q, limit: 8 });
    },
    async overview(ref) {
      return request(`/entities/${encodeURIComponent(ref)}/overview`, {});
    },
    async matrix(categoryKey, pins, { limit = 15 } = {}) {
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
    async questionResults(slug, { week = null } = {}) {
      return request(`/questions/${encodeURIComponent(slug)}/results`, { week });
    },
    async categoryHistory(categoryKey, { weeks = 4, top = 15, entity = null } = {}) {
      return request(`/categories/${encodeURIComponent(categoryKey)}/history`, { weeks, top, entity });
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
/* 카테고리 고르기                                                      */
/* ------------------------------------------------------------------ */

/**
 * 두 브랜드가 함께 순위에 오른 카테고리(공통)를 찾고, 공통이 없으면 A의 카테고리를 씁니다.
 *
 * 대표 카테고리 정렬 기준 — '브랜드 수가 가장 적은 카테고리'가 아니라
 * 두 브랜드가 모두 높은 순위에 오른, 업종과 맞는 카테고리를 먼저 고릅니다.
 *  1) 두 브랜드가 모두 순위에 오른 카테고리
 *  2) '브랜드·조직·제품' 같은 상위 분류가 아닌 것
 *  3) 둘 중 더 낮은 순위가 더 높은 카테고리 (두 브랜드가 함께 상위권)
 *  4) 두 순위의 합이 작은 것 → 5) 브랜드 수가 적은(더 구체적인) 것
 * 예: Aestura vs 토리든의 공통 카테고리에서 브랜드 수가 가장 적은 클렌징(59위·39위)보다
 *     스킨케어(1위·2위)를 먼저 고릅니다.
 */
export function pickCategoryOptions(aOverview, bOverview) {
  const aCats = aOverview?.categories || [];
  const bCats = bOverview?.categories || [];
  const bByKey = new Map(bCats.map((c) => [c.key, c]));

  const common = [];
  for (const c of aCats) {
    const bc = bByKey.get(c.key);
    if (bc) {
      common.push({
        key: c.key,
        name: c.name_ko || c.name_en || c.key,
        nameEn: c.name_en || null,
        level: c.level ?? bc.level ?? null,
        total: c.total ?? bc.total ?? null,
        common: true,
        rankA: c.rank ?? null,
        rankB: bc.rank ?? null,
      });
    }
  }
  common.sort(compareCategoryOptions);

  if (common.length) return { options: common, common: true };

  const onlyA = aCats
    .map((c) => ({
      key: c.key,
      name: c.name_ko || c.name_en || c.key,
      nameEn: c.name_en || null,
      level: c.level ?? null,
      total: c.total ?? null,
      common: false,
      rankA: c.rank ?? null,
      rankB: null,
    }))
    .sort(compareCategoryOptions);
  return { options: onlyA, common: false };
}

function compareCategoryOptions(x, y) {
  const both = (o) => (o.rankA != null && o.rankB != null ? 0 : 1);
  if (both(x) !== both(y)) return both(x) - both(y);
  const gen = (o) => (isGenericCategory(o) ? 1 : 0);
  if (gen(x) !== gen(y)) return gen(x) - gen(y);
  const BIG = 1e9;
  const worstX = Math.max(x.rankA ?? BIG, x.rankB ?? BIG);
  const worstY = Math.max(y.rankA ?? BIG, y.rankB ?? BIG);
  if (worstX !== worstY) return worstX - worstY;
  const sumX = (x.rankA ?? BIG) + (x.rankB ?? BIG);
  const sumY = (y.rankA ?? BIG) + (y.rankB ?? BIG);
  if (sumX !== sumY) return sumX - sumY;
  const totalX = x.total ?? Number.MAX_SAFE_INTEGER;
  const totalY = y.total ?? Number.MAX_SAFE_INTEGER;
  if (totalX !== totalY) return totalX - totalY;
  return String(x.key).localeCompare(String(y.key));
}

export function chooseCategoryKey(options, requested) {
  if (!options.length) return null;
  if (requested && options.some((o) => o.key === requested)) return requested;
  return options[0].key;
}

/* ------------------------------------------------------------------ */
/* 결과 조립                                                            */
/* ------------------------------------------------------------------ */

export function summarizeTrend(overview, categoryKey) {
  const trend = (overview?.trend || []).find((t) => t?.category?.key === categoryKey);
  const points = Array.isArray(trend?.points) ? trend.points : [];
  if (!points.length) return null;
  const sorted = [...points]
    .sort((x, y) => String(x.week_start).localeCompare(String(y.week_start)))
    .map((p) => ({
      week_start: p.week_start,
      rank: p.rank ?? null,
      total: p.total ?? null,
      methodology_version: p.methodology_version ?? null,
    }));
  const last = sorted[sorted.length - 1];
  const prev = sorted.length > 1 ? sorted[sorted.length - 2] : null;
  // change > 0 이면 순위가 올라간 것 (예: 지난주 5위 → 이번 주 3위 = +2)
  const change = prev && prev.rank != null && last.rank != null ? prev.rank - last.rank : null;
  return { points: sorted, change };
}

function summarizeEntity(overview, otherOverview, categoryKey, regionNames) {
  const entity = overview?.entity || {};
  const other = otherOverview?.entity || {};
  const cat = (overview?.categories || []).find((c) => c.key === categoryKey) || null;

  const categoryNames = new Map();
  for (const c of overview?.categories || []) categoryNames.set(c.key, c.name_ko || c.name_en || c.key);
  for (const c of otherOverview?.categories || []) if (!categoryNames.has(c.key)) categoryNames.set(c.key, c.name_ko || c.name_en || c.key);

  const co = overview?.co_mentions || [];
  const hit =
    co.find((x) => x.id === other.id) ||
    co.find((x) => x.slug && other.slug && x.slug === other.slug) ||
    co.find((x) => x.name && other.name && x.name === other.name) ||
    null;

  const regions = (overview?.regions || [])
    .map((r) => ({
      regionId: r.region_id ?? null,
      region: (regionNames && (regionNames.get(r.region_id) || regionNames.get(r.region_slug))) || r.region_slug || r.region_id || '지역',
      categoryKey: r.category_key || null,
      categoryName: categoryNames.get(r.category_key) || null,
      rank: r.rank ?? null,
      weekStart: r.week_start ?? null,
    }))
    .sort((x, y) => (x.rank ?? Number.MAX_SAFE_INTEGER) - (y.rank ?? Number.MAX_SAFE_INTEGER))
    .slice(0, 6);

  const questions = (overview?.questions || []).slice(0, 10).map((q) => ({
    slug: q.slug,
    text: q.text || q.slug,
    inclusionRate: q.inclusion_rate_4w ?? null,
    meanRank: q.mean_rank ?? null,
    models: (q.models || []).map((m) => ({
      model_id: m.model_id,
      trials: m.trials ?? null,
      mentions: m.mentions ?? null,
    })),
  }));

  return {
    id: entity.id,
    slug: entity.slug ?? null,
    name: entity.name ?? '',
    website: entity.website ?? null,
    genrankUrl: genrankBrandUrl(entity.slug ?? null),
    rank: cat?.rank ?? null,
    total: cat?.total ?? null,
    score: cat?.score ?? null,
    mentions4w: cat?.mentions_4w ?? null,
    questions4w: cat?.questions ?? null,
    trend: summarizeTrend(overview, categoryKey),
    coMentions: {
      top: co.slice(0, 3).map((x) => ({ id: x.id ?? null, slug: x.slug ?? null, name: x.name, answers: x.answers ?? null })),
      withOther: hit ? hit.answers ?? null : null,
    },
    sources: (overview?.sources || []).slice(0, 6).map((s) => ({
      domain: s.domain,
      type: s.type ?? null,
      answers: s.answers ?? null,
      questions: s.questions ?? null,
    })),
    questions,
    regions,
  };
}

/**
 * 두 브랜드의 overview + 카테고리 matrix 응답을 하나의 '표심' 결과로 조립합니다.
 * 화면에 보이는 모든 숫자는 이 함수에 들어온 GenRank.com API 응답 값 그대로입니다.
 */
export function buildBattle({ aOverview, bOverview, categoryKey, matrix, regionNames = null, mode = 'live' }) {
  const rowA = matrix?.rows?.find((r) => r.id === aOverview?.entity?.id) || matrix?.rows?.find((r) => r.slug && r.slug === aOverview?.entity?.slug);
  const rowB = matrix?.rows?.find((r) => r.id === bOverview?.entity?.id) || matrix?.rows?.find((r) => r.slug && r.slug === bOverview?.entity?.slug);

  const surfaces = (matrix?.surfaces || []).map((s) => {
    const cellA = (rowA?.cells || []).find((c) => c.model_id === s.model_id);
    const cellB = (rowB?.cells || []).find((c) => c.model_id === s.model_id);
    const mentionsA = cellA?.mentions ?? 0;
    const mentionsB = cellB?.mentions ?? 0;
    const trials = cellA?.trials ?? cellB?.trials ?? null;
    let winner = 'tie';
    if (mentionsA > mentionsB) winner = 'a';
    else if (mentionsB > mentionsA) winner = 'b';
    return {
      model_id: s.model_id,
      name: s.name,
      role: s.role ?? 'scored',
      weight: s.weight ?? null,
      trials,
      mentionsA,
      mentionsB,
      winner,
      tieKind: winner === 'tie' ? (mentionsA === 0 ? 'none' : 'equal') : null,
    };
  });

  const tally = { a: 0, b: 0, tie: 0 };
  for (const s of surfaces) tally[s.winner] += 1;
  const winner = tally.a > tally.b ? 'a' : tally.b > tally.a ? 'b' : 'tie';

  const a = summarizeEntity(aOverview, bOverview, categoryKey, regionNames);
  const b = summarizeEntity(bOverview, aOverview, categoryKey, regionNames);

  const categoryTop = [...(matrix?.rows || [])]
    .filter((r) => r.rank != null)
    .sort((x, y) => x.rank - y.rank)
    .slice(0, 5)
    .map((r) => ({
      rank: r.rank,
      name: r.name,
      slug: r.slug ?? null,
      id: r.id,
      isA: r.id === aOverview?.entity?.id || (r.slug && r.slug === aOverview?.entity?.slug),
      isB: r.id === bOverview?.entity?.id || (r.slug && r.slug === bOverview?.entity?.slug),
      mentions: r.total?.mentions ?? null,
      trials: r.total?.trials ?? null,
    }));

  const matrixCat = matrix?.category || null;
  const catKey = categoryKey || matrixCat?.key || null;
  const weekStart = matrix?.meta?.week_start ?? aOverview?.meta?.week_start ?? null;
  const methodology = matrix?.meta?.methodology_version ?? aOverview?.meta?.methodology_version ?? null;

  const battle = {
    ok: true,
    mode,
    category: {
      key: catKey,
      name: matrixCat?.name_ko || matrixCat?.name_en || catKey,
      nameEn: matrixCat?.name_en || null,
      level: matrixCat?.level ?? null,
      geoMode: matrixCat?.geo_mode ?? null,
      options: [],
      url: genrankCategoryUrl(catKey),
    },
    a,
    b,
    together: a.coMentions.withOther ?? b.coMentions.withOther ?? null,
    surfaces,
    tally,
    winner,
    categoryTop,
    meta: {
      week_start: weekStart,
      methodology_version: methodology,
      measured_at: matrix?.meta?.measured_at ?? aOverview?.meta?.measured_at ?? null,
      generated_at: matrix?.meta?.generated_at ?? aOverview?.meta?.generated_at ?? null,
      window: matrix?.window ?? null,
      attribution: ATTRIBUTION,
      categoryUrl: genrankCategoryUrl(catKey),
    },
  };

  // 사각지대·역전 우선순위 계산을 붙입니다(양쪽 기준 + 기본 기준).
  return attachPlaybooks(battle);
}

/* ------------------------------------------------------------------ */
/* DEMO (API 키 없을 때 — 공개 페이지 스냅샷)                           */
/* ------------------------------------------------------------------ */

const demoId = (slug) => `demo:${slug}`;

function demoFindByRef(ref) {
  if (!ref) return null;
  const key = String(ref).trim();
  const bare = key.startsWith('demo:') ? key.slice(5) : key;
  return (
    DEMO_ENTITIES.find((e) => e.slug === bare) ||
    DEMO_ENTITIES.find((e) => e.name === bare || e.name.toLowerCase() === bare.toLowerCase()) ||
    null
  );
}

function demoOverview(entity) {
  const co = entity.co.map(([name, answers]) => {
    const target = DEMO_ENTITIES.find((x) => x.name === name);
    return {
      id: target ? demoId(target.slug) : `demo:other:${name}`,
      slug: target ? target.slug : null,
      name,
      answers,
      questions: null,
      surfaces: null,
    };
  });
  const category = {
    key: DEMO_CATEGORY.key,
    name_ko: DEMO_CATEGORY.name,
    name_en: DEMO_CATEGORY.name_en,
    level: DEMO_CATEGORY.level,
    geo_mode: DEMO_CATEGORY.geo_mode,
    rank: entity.rank,
    total: DEMO_CATEGORY.total,
    score: entity.score,
    mentions_4w: entity.mentions_4w,
    questions: DEMO_CATEGORY.questions,
  };
  return {
    meta: {
      api_version: 'v2',
      language: LANGUAGE,
      scope: 'national',
      methodology_version: DEMO_META.methodology_version,
      week_start: DEMO_META.week_start,
    },
    entity: {
      id: demoId(entity.slug),
      slug: entity.slug,
      name: entity.name,
      type: 'brand',
      aliases: [],
      website: null,
      region_id: null,
      parent_entity_id: null,
    },
    categories: [category],
    co_mentions: co,
    sources: entity.sources.map(([domain, answers, type]) => ({
      domain,
      type: type || null,
      answers,
      questions: null,
      surfaces: null,
    })),
    regions: [],
    trend: entity.trend
      ? [
          {
            category: { key: DEMO_CATEGORY.key, name_ko: DEMO_CATEGORY.name, name_en: DEMO_CATEGORY.name_en, level: DEMO_CATEGORY.level, geo_mode: DEMO_CATEGORY.geo_mode },
            points: entity.trend.map((rank, i) => ({
              week_start: DEMO_WEEKS[i],
              methodology_version: DEMO_META.methodology_version,
              rank,
              total: DEMO_CATEGORY.total,
            })),
          },
        ]
      : [],
    runs: [],
  };
}

function demoMatrix() {
  return {
    meta: {
      api_version: 'v2',
      language: LANGUAGE,
      scope: 'national',
      methodology_version: DEMO_META.methodology_version,
      week_start: DEMO_META.week_start,
      measured_at: null,
      generated_at: null,
    },
    category: {
      key: DEMO_CATEGORY.key,
      name_ko: DEMO_CATEGORY.name,
      name_en: DEMO_CATEGORY.name_en,
      level: DEMO_CATEGORY.level,
      geo_mode: DEMO_CATEGORY.geo_mode,
    },
    window: { from_week: DEMO_META.from_week, to_week: DEMO_META.week_start },
    surfaces: DEMO_SURFACES,
    rows: DEMO_ENTITIES.map((e) => ({
      id: demoId(e.slug),
      slug: e.slug,
      name: e.name,
      rank: e.rank,
      pinned: false,
      cells: DEMO_SURFACES.map((s, i) => ({ model_id: s.model_id, trials: DEMO_TRIALS, mentions: e.cells[i] })),
      total: { trials: DEMO_TRIALS * DEMO_SURFACES.length, mentions: e.cells.reduce((sum, n) => sum + n, 0) },
    })),
  };
}

export function demoSearch(q) {
  const needle = String(q || '').trim().toLowerCase();
  const entities = DEMO_ENTITIES.filter(
    (e) => e.name.toLowerCase().includes(needle) || e.slug.toLowerCase().includes(needle),
  ).map((e) => ({
    id: demoId(e.slug),
    slug: e.slug,
    name: e.name,
    type: 'brand',
    aliases: [],
    website: null,
    categories: [
      { key: DEMO_CATEGORY.key, name: DEMO_CATEGORY.name, name_ko: DEMO_CATEGORY.name, name_en: DEMO_CATEGORY.name_en, level: DEMO_CATEGORY.level, geo_mode: DEMO_CATEGORY.geo_mode },
    ],
    score_summary: {
      // 스냅샷에는 공개 페이지에 없던 지표를 지어내지 않도록 언급률을 비워 둡니다.
      inclusion_rate_4w: null,
      trials_4w: DEMO_TRIALS * DEMO_SURFACES.length,
      mentions_4w: e.mentions_4w,
      questions: DEMO_CATEGORY.questions,
    },
    match: { kind: 'name', score: 1 },
  }));
  return { ok: true, mode: 'demo', entities };
}

export function demoBattle(aRef, bRef, requestedCategory) {
  const ea = demoFindByRef(aRef);
  const eb = demoFindByRef(bRef);
  if (!ea) throw new ApiError(404, 'NOT_FOUND', `미리보기 스냅샷에서 '${aRef}' 브랜드를 찾지 못했어요. 예시 브랜드 중에서 골라 주세요.`);
  if (!eb) throw new ApiError(404, 'NOT_FOUND', `미리보기 스냅샷에서 '${bRef}' 브랜드를 찾지 못했어요. 예시 브랜드 중에서 골라 주세요.`);
  if (ea.slug === eb.slug) throw new ApiError(400, 'SAME_BRAND', '서로 다른 브랜드를 골라 주세요.');

  const aOverview = demoOverview(ea);
  const bOverview = demoOverview(eb);
  const { options } = pickCategoryOptions(aOverview, bOverview);
  const chosenKey = chooseCategoryKey(options, requestedCategory);
  const result = buildBattle({ aOverview, bOverview, categoryKey: chosenKey, matrix: demoMatrix(), regionNames: null, mode: 'demo' });
  result.category.options = options;
  result.notice = DEMO_META.notice;
  result.meta.edition_label = DEMO_META.edition_label;
  result.meta.sourceUrl = DEMO_META.source_url;
  // 카테고리 options가 붙은 뒤 카테고리 격차까지 다시 계산합니다.
  attachPlaybooks(result);
  return result;
}

/* ------------------------------------------------------------------ */
/* HTTP 핸들러 (Node 서버 + Cloudflare Pages Functions 공용)            */
/* ------------------------------------------------------------------ */

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

function errorToResponse(err) {
  if (err instanceof ApiError) {
    return json({ ok: false, error: err.message, code: err.code }, err.status);
  }
  if (err instanceof UpstreamError) {
    if (err.status === 401 || err.status === 403) {
      return json({ ok: false, error: 'GenRank.com API 키가 올바르지 않거나 사용할 수 없어요.', code: 'UPSTREAM_AUTH' }, 502);
    }
    if (err.status === 429) {
      return json(
        {
          ok: false,
          error:
            err.code === 'QUOTA_EXCEEDED'
              ? 'GenRank.com API 호출 한도를 다 썼어요. 잠시 뒤(또는 내일) 다시 시도해 주세요.'
              : 'GenRank.com API 호출이 잠시 몰렸어요. 몇 초 뒤 다시 시도해 주세요.',
          code: err.code || 'RATE_LIMITED',
          retryAfter: err.retryAfter,
        },
        429,
      );
    }
    if (err.status === 404) {
      return json({ ok: false, error: 'GenRank.com에서 그 브랜드나 카테고리를 찾지 못했어요.', code: 'NOT_FOUND' }, 404);
    }
    if (err.status === 504) {
      return json({ ok: false, error: 'GenRank.com 응답이 느려요. 잠시 후 다시 시도해 주세요.', code: 'UPSTREAM_TIMEOUT' }, 504);
    }
    return json({ ok: false, error: 'GenRank.com API가 잠시 응답하지 않아요. 잠시 후 다시 시도해 주세요.', code: 'UPSTREAM_UNAVAILABLE' }, 503);
  }
  return json({ ok: false, error: '서버에서 문제가 생겼어요. 잠시 후 다시 시도해 주세요.', code: 'INTERNAL' }, 500);
}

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

function isDemoMode(env) {
  const flag = String(env?.DEMO_MODE ?? '').toLowerCase();
  if (flag === '1' || flag === 'true' || flag === 'yes') return true;
  return !env?.GENRANK_API_KEY;
}

async function liveStatus(client) {
  let run = null;
  let warning = null;
  try {
    run = await client.latestRun();
  } catch (err) {
    warning = '이번 주 측정 상태를 불러오지 못했어요.';
  }
  return {
    ok: true,
    mode: 'live',
    week_start: run?.week_start ?? null,
    runStatus: run?.status ?? null,
    methodology_version: null,
    quota: client.lastQuota,
    examples: LIVE_EXAMPLES,
    warning,
  };
}

function demoStatus() {
  return {
    ok: true,
    mode: 'demo',
    week_start: DEMO_META.week_start,
    runStatus: 'completed',
    methodology_version: DEMO_META.methodology_version,
    edition_label: DEMO_META.edition_label,
    notice: DEMO_META.notice,
    sourceUrl: DEMO_META.source_url,
    quota: null,
    examples: DEMO_EXAMPLES.map((e) => ({ label: e.label, a: demoId(e.a), b: demoId(e.b) })),
  };
}

async function liveSearch(client, q) {
  const data = await client.search(q);
  const entities = (data.entities || []).map((e) => ({
    id: e.id,
    slug: e.slug ?? null,
    name: e.name,
    type: e.type ?? null,
    aliases: e.aliases ?? [],
    website: e.website ?? null,
    categories: (e.categories || []).map((c) => ({
      key: c.key,
      name: c.name_ko || c.name_en || c.key,
      nameEn: c.name_en || null,
      level: c.level,
      geoMode: c.geo_mode ?? null,
    })),
    score_summary: e.score_summary ?? null,
    match: e.match ?? null,
  }));
  return { ok: true, mode: 'live', entities };
}

async function liveBattle(client, { aRef, bRef, categoryKey }) {
  const [aOverview, bOverview] = await Promise.all([client.overview(aRef), client.overview(bRef)]);

  if (aOverview?.entity?.id && bOverview?.entity?.id && aOverview.entity.id === bOverview.entity.id) {
    throw new ApiError(400, 'SAME_BRAND', '서로 다른 브랜드를 골라 주세요.');
  }

  const { options, common } = pickCategoryOptions(aOverview, bOverview);
  if (!options.length) {
    throw new ApiError(422, 'NO_CATEGORY', '두 브랜드가 함께 순위에 오른 카테고리가 없어요. 다른 브랜드를 골라 주세요.');
  }
  const chosenKey = chooseCategoryKey(options, categoryKey);
  const chosenOption = options.find((o) => o.key === chosenKey);

  const matrix = await client.matrix(chosenKey, [aOverview.entity.id, bOverview.entity.id]);

  let regionNames = null;
  if ((aOverview.regions || []).length || (bOverview.regions || []).length) {
    try {
      regionNames = await client.regions();
    } catch {
      regionNames = null; // 지역 이름을 못 읽어도 결과는 그대로 보여 줍니다
    }
  }

  const battle = buildBattle({ aOverview, bOverview, categoryKey: chosenKey, matrix, regionNames, mode: 'live' });
  battle.category.options = options;
  battle.category.common = common;
  if (chosenOption && chosenOption.common === false) battle.category.note = 'B 브랜드는 이 카테고리 순위권 밖이에요. 그래도 두 브랜드를 나란히 비교해 드립니다.';
  // 카테고리 options가 붙은 뒤 카테고리 격차까지 다시 계산합니다.
  attachPlaybooks(battle);
  return battle;
}

/* ------------------------------------------------------------------ */
/* 개별 페이지(SSR)용 데이터 불러오기                                   */
/* ------------------------------------------------------------------ */

function demoBrandRaw(ref) {
  const entity = demoFindByRef(ref);
  if (!entity) throw new ApiError(404, 'NOT_FOUND', `미리보기 스냅샷에서 '${ref}' 브랜드를 찾지 못했어요.`);
  return { mode: 'demo', overview: demoOverview(entity), matrix: demoMatrix(), categoryKey: DEMO_CATEGORY.key };
}

function demoCategoryRaw(key) {
  if (key !== DEMO_CATEGORY.key) {
    throw new ApiError(404, 'NOT_FOUND', '미리보기 스냅샷에는 스킨케어 카테고리만 있어요.');
  }
  return { mode: 'demo', matrix: demoMatrix() };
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
    const match =
      list.find((e) => (e.slug || '').toLowerCase() === needle) ||
      list.find((e) => (e.name || '').toLowerCase() === needle) ||
      list[0];
    if (!match) throw err;
    return client.overview(match.id);
  }
}

async function liveBrandRaw(client, ref) {
  const overview = await resolveOverview(client, ref);
  const flagship = pickFlagshipCategory(overview?.categories || []);
  const key = flagship?.key || (overview?.categories || [])[0]?.key || null;
  if (!key || !overview?.entity?.id) {
    throw new ApiError(404, 'NO_CATEGORY', '이 브랜드는 아직 순위가 오른 카테고리가 없어요.');
  }
  const matrix = await client.matrix(key, [overview.entity.id], { limit: 15 });
  return { mode: 'live', overview, matrix, categoryKey: key };
}

async function liveCategoryRaw(client, key) {
  const matrix = await client.matrix(key, [], { limit: 15 });
  if (!matrix?.category?.key || !Array.isArray(matrix.rows) || !matrix.rows.length) {
    throw new ApiError(404, 'NOT_FOUND', '그 카테고리를 찾지 못했어요.');
  }
  return { mode: 'live', matrix };
}

/** /api/battle 과 SSR 페이지가 같이 쓰는 비교 데이터 조회 */
export async function getBattleData(env, { aRef, bRef, categoryKey } = {}) {
  if (isDemoMode(env)) return demoBattle(aRef, bRef, categoryKey);
  return liveBattle(getSharedClient(env), { aRef, bRef, categoryKey });
}

/** SSR 비교 페이지용: 라이브가 실패(한도·지연)하면 스냅샷에 있는 조합만 미리보기로 보여줍니다. */
export async function getBattleDataWithFallback(env, { aRef, bRef, categoryKey } = {}) {
  if (isDemoMode(env)) return demoBattle(aRef, bRef, categoryKey);
  try {
    return await liveBattle(getSharedClient(env), { aRef, bRef, categoryKey });
  } catch (err) {
    if (err instanceof UpstreamError && err.status !== 404) {
      try {
        const battle = demoBattle(aRef, bRef, categoryKey);
        battle.fallbackNotice = `GenRank.com API를 지금 바로 불러오지 못해(${err?.code || 'UPSTREAM'}) 미리보기 스냅샷으로 보여드립니다. 잠시 뒤 새로고침하면 라이브 값으로 바뀝니다.`;
        return battle;
      } catch {
        /* 스냅샷에도 없으면 원래 오류 그대로 */
      }
    }
    throw err;
  }
}

/** 브랜드 사각지대 데이터 (라이브 우선, 실패하면 스냅샷이 있는 브랜드만 미리보기로) */
export async function getBrandDataWithFallback(env, ref) {
  const demo = isDemoMode(env);
  if (demo) {
    const raw = demoBrandRaw(ref);
    return computeBrandGap({ ...raw });
  }
  try {
    const raw = await liveBrandRaw(getSharedClient(env), ref);
    return computeBrandGap({ ...raw });
  } catch (err) {
    if (err instanceof UpstreamError && err.status !== 404) {
      try {
        const raw = demoBrandRaw(ref);
        const data = computeBrandGap({ ...raw });
        return withFallback(data, err);
      } catch {
        /* 스냅샷에도 없으면 원래 오류를 그대로 던집니다 */
      }
    }
    throw err;
  }
}

/** 카테고리 진열장 순위 데이터 */
export async function getCategoryDataWithFallback(env, key) {
  const demo = isDemoMode(env);
  if (demo) {
    const raw = demoCategoryRaw(key);
    return computeCategoryGap({ ...raw });
  }
  try {
    const raw = await liveCategoryRaw(getSharedClient(env), key);
    return computeCategoryGap({ ...raw });
  } catch (err) {
    if (err instanceof UpstreamError && err.status !== 404) {
      try {
        const raw = demoCategoryRaw(key);
        const data = computeCategoryGap({ ...raw });
        return withFallback(data, err);
      } catch {
        /* 스냅샷에도 없으면 원래 오류 그대로 */
      }
    }
    throw err;
  }
}

function withFallback(data, err) {
  data.mode = 'demo';
  data.fallbackNotice = `GenRank.com API를 지금 바로 불러오지 못해(${err?.code || 'UPSTREAM'}) 미리보기 스냅샷으로 보여드립니다. 잠시 뒤 새로고침하면 라이브 값으로 바뀝니다.`;
  return data;
}

export async function handleApiRequest(request, env = {}) {
  try {
    if (request.method !== 'GET') {
      return json({ ok: false, error: 'GET 요청만 지원해요.', code: 'METHOD_NOT_ALLOWED' }, 405);
    }
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '');
    if (!pathname.startsWith('/api/')) return json({ ok: false, error: '찾을 수 없어요.', code: 'NOT_FOUND' }, 404);
    const route = pathname.slice('/api/'.length);
    const demo = isDemoMode(env);

    if (route === 'status') {
      if (demo) return json(demoStatus());
      return json(await liveStatus(getSharedClient(env)));
    }

    if (route === 'search') {
      const q = (url.searchParams.get('q') || '').trim();
      if (q.length < 2) return json({ ok: true, mode: demo ? 'demo' : 'live', entities: [], hint: '두 글자 이상 입력해 주세요.' });
      if (demo) return json(demoSearch(q.slice(0, 100)));
      return json(await liveSearch(getSharedClient(env), q.slice(0, 100)));
    }

    if (route === 'battle') {
      const a = (url.searchParams.get('a') || '').trim();
      const b = (url.searchParams.get('b') || '').trim();
      const category = (url.searchParams.get('category') || '').trim() || undefined;
      if (!a || !b) throw new ApiError(400, 'MISSING_PARAM', '비교할 브랜드를 두 개 골라 주세요.');
      if (a === b) throw new ApiError(400, 'SAME_BRAND', '서로 다른 브랜드를 골라 주세요.');
      return json(await getBattleData(env, { aRef: a, bRef: b, categoryKey: category }));
    }

    if (route === 'probe') {
      // 개발용 원본 응답 확인 라우트 (v3 작업 중에만 씁니다)
      const doc = url.searchParams.get('doc') || '';
      const client = getSharedClient(env);
      const key = url.searchParams.get('key') || 'products-beauty-skincare';
      const slug = url.searchParams.get('slug') || '';
      const week = url.searchParams.get('week') || null;
      const limit = Number(url.searchParams.get('limit') || 20);
      if (doc === 'citations') return json(await client.citations(key, { limit, urls: Number(url.searchParams.get('urls') || 2), week }));
      if (doc === 'rankings') return json(await client.rankings(key, { limit: Number(url.searchParams.get('limit') || 50), week }));
      if (doc === 'questions') return json(await client.categoryQuestions(key, { limit }));
      if (doc === 'question') return json(await client.questionResults(slug, { week }));
      if (doc === 'matrix') return json(await client.matrix(key, [], { limit }));
      if (doc === 'history') return json(await client.categoryHistory(key, { weeks: Number(url.searchParams.get('weeks') || 4), top: Number(url.searchParams.get('top') || 15) }));
      if (doc === 'overview') return json(await client.overview(slug));
      if (doc === 'categories') return json(await client.request('/categories', { limit: Number(url.searchParams.get('limit') || 60) }));
      return json({ ok: false, error: 'unknown doc' }, 400);
    }

    return json({ ok: false, error: '찾을 수 없어요.', code: 'NOT_FOUND' }, 404);
  } catch (err) {
    if (err instanceof ApiError || err instanceof UpstreamError) return errorToResponse(err);
    // 키가 섞여 나가지 않도록 오류 메시지만 기록합니다.
    console.error('[genrank-six-panel] unexpected error:', err?.message || err);
    return errorToResponse(err);
  }
}
