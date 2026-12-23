/**
 * AI 스무고개 — 공용 서버 라이브러리 (GenRank.com API v2 연결)
 *
 * Node 서버(server.mjs)와 Cloudflare Pages Functions(functions/api/[[path]].js)에서 같은 코드를 씁니다.
 * Node 전용 모듈을 쓰지 않고 Web API(fetch, URL, Response)만 사용합니다.
 *
 *  - GenRank.com API v2 호출은 모두 서버에서만 (API 키는 브라우저로 나가지 않습니다) + TTL 캐시 + ETag(304)
 *  - 이 서비스가 부르는 라우트는 두 개뿐입니다:
 *      GET /questions/{slug}/results?language=ko   (질문 1개 — AI 6곳의 답변 원문 response_text)
 *      GET /runs?language=ko&scope=national&weeks=1 (이번 주 측정 주 week_start 확인)
 *  - API 키가 없거나(DEMO) 라이브 호출이 실패하면 lib/snapshot.mjs(2026-12-20 주 스냅샷)로 같은 모양 결과를 보여 줍니다
 */

import { SNAPSHOT_WEEK, SNAPSHOT_QUESTIONS } from './snapshot.mjs';
import {
  GALLERY,
  CATEGORIES,
  HOME_DEFAULT_SLUG,
  analyzeQuestion,
  summarizeQuestions,
  genrankQuestionUrl,
  genrankCategoryUrl,
  weekLabel,
  nextEditionInfo,
} from './interview.mjs';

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
  constructor({ now = () => Date.now(), maxEntries = 200 } = {}) {
    this.map = new Map();
    this.now = now;
    this.maxEntries = maxEntries;
  }

  get(key) {
    return this.map.get(key) || null;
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
  if (path.startsWith('/questions/') && path.endsWith('/results')) return 12 * HOUR;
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
      search.set(key, String(value));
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
    /** GET /questions/{slug}/results — 질문 1개: AI 6곳의 답변 원문(response_text)·엔티티·인용. week를 주면 그 주차를 불러옴 */
    async questionResults(slug, { week } = {}) {
      return request(`/questions/${encodeURIComponent(slug)}/results`, week ? { week } : {});
    },
    /** GET /runs?scope=national&weeks=1 — 이번 주 측정 주(week_start)와 상태 */
    async latestRun() {
      const data = await request('/runs', { scope: 'national', weeks: 1 });
      return (data.runs || [])[0] || null;
    },
    /** GET /runs?scope=national&weeks=N — 최근 N주 측정 목록 (지난 판 비교용) */
    async recentRuns(weeks = 4) {
      const data = await request('/runs', { scope: 'national', weeks });
      return Array.isArray(data?.runs) ? data.runs : [];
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
/* 지난 판 비교 (이번 주 vs 지난 판) — 라이브에서만                        */
/* ------------------------------------------------------------------ */

/**
 * 직전 측정 주의 되묻기 요약.
 *  - `/runs?scope=national&weeks=4`에서 이번 주보다 앞선 완료된 측정 주를 찾고,
 *  - 그 주의 질문 8개를 `/questions/{slug}/results?week=<지난 주>`로 다시 불러 분석합니다.
 *  - 지난 주가 없거나 하나라도 실패하면 null → 화면은 '다음 판부터 비교' 문구로 대신합니다.
 *  - 주차가 바뀔 때만 계산되며 12시간 메모리 캐시 (질문 호출 8회).
 *  - 화면을 늦추지 않도록 최대 PREVIOUS_TIMEOUT_MS(2.5초)만 기다립니다. 늦게 끝나면 캐시에는 남겨 다음 요청에서 씁니다.
 */
export const PREVIOUS_TIMEOUT_MS = 2500;

export async function getPreviousSummary(env, currentWeek) {
  if (isDemoMode(env) || !currentWeek) return null;
  const client = getSharedClient(env);
  const cacheKey = `previous-summary:${currentWeek}`;
  const cached = client.cache.fresh(cacheKey);
  if (cached) return cached.data;

  const work = (async () => {
    let runs = [];
    try {
      runs = await client.recentRuns(4);
    } catch {
      return null;
    }
    const prevRun = runs
      .filter((r) => r && typeof r.week_start === 'string' && r.week_start < currentWeek)
      .filter((r) => !r.status || r.status === 'completed')
      .sort((a, b) => (a.week_start < b.week_start ? 1 : -1))[0];
    if (!prevRun) return null;

    try {
      const settled = await Promise.allSettled(GALLERY.map((g) => client.questionResults(g.slug, { week: prevRun.week_start })));
      const analyses = [];
      for (const r of settled) {
        if (r.status === 'fulfilled' && r.value?.question?.slug) analyses.push(analyzeQuestion(r.value));
        else {
          const failed = { week: prevRun.week_start, summary: null, failed: true };
          client.cache.set(cacheKey, failed, { ttlMs: 5 * 60 * 1000 });
          return failed;
        }
      }
      if (analyses.length !== GALLERY.length) return { week: prevRun.week_start, summary: null, failed: true };
      const out = { week: prevRun.week_start, summary: summarizeQuestions(analyses, prevRun.week_start) };
      client.cache.set(cacheKey, out, { ttlMs: 12 * HOUR });
      return out;
    } catch {
      return { week: prevRun.week_start, summary: null, failed: true };
    }
  })();

  let timer = null;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(null), PREVIOUS_TIMEOUT_MS);
    if (timer && typeof timer.unref === 'function') timer.unref();
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ */
/* 질문 분석 조회 (라이브 우선, 실패하면 스냅샷)                         */
/* ------------------------------------------------------------------ */

const DEMO_NOTICE = `지금은 미리보기 모드입니다 — 2026-12-20 주 GenRank.com 스냅샷으로 보여드립니다.`;
const FALLBACK_NOTICE = (code) => `GenRank.com API를 지금 바로 불러오지 못해(${code || 'UPSTREAM'}) 2026-12-20 주 스냅샷으로 보여드립니다. 잠시 뒤 새로고침하면 라이브 값으로 바뀝니다.`;

function snapshotAnalysis(slug) {
  const hit = SNAPSHOT_QUESTIONS.find((q) => q.slug === slug);
  return hit ? JSON.parse(JSON.stringify(hit)) : null;
}

function snapshotAll() {
  return SNAPSHOT_QUESTIONS.map((q) => JSON.parse(JSON.stringify(q)));
}

/** 질문 1개 분석 — 라이브 `/questions/{slug}/results` → 실패하면 스냅샷 */
export async function getQuestionAnalysis(env, slug) {
  const s = String(slug || '').trim();
  if (!s) throw new ApiError(400, 'MISSING_PARAM', '질문 주소(slug)가 비어 있어요.');
  if (!GALLERY.some((g) => g.slug === s)) throw new ApiError(404, 'NOT_FOUND', '이 서비스가 다루지 않는 질문이에요.');

  if (isDemoMode(env)) {
    const snap = snapshotAnalysis(s);
    if (!snap) throw new ApiError(404, 'NOT_FOUND', '미리보기 스냅샷에는 그 질문이 없어요.');
    return { ...snap, mode: 'demo', notice: DEMO_NOTICE };
  }

  try {
    const raw = await getSharedClient(env).questionResults(s);
    if (!raw?.question?.slug) throw new ApiError(404, 'NOT_FOUND', '그 질문을 찾지 못했어요.');
    const analysis = analyzeQuestion(raw);
    return { ...analysis, mode: 'live', notice: '' };
  } catch (err) {
    if (err instanceof UpstreamError && err.status !== 404) {
      const snap = snapshotAnalysis(s);
      if (snap) return { ...snap, mode: 'live', source: 'snapshot', notice: FALLBACK_NOTICE(err.code) };
    }
    if (err instanceof UpstreamError && err.status === 404) throw new ApiError(404, 'NOT_FOUND', 'GenRank.com에서 그 질문을 찾지 못했어요.');
    throw err;
  }
}

/**
 * 질문 8개 전체 분석 (홈 · /ai/ · /c/ 페이지용)
 *  - `/runs`로 이번 주 측정 주를 확인 → 스냅샷과 같은 주면 스냅샷을 그대로 (API 추가 호출 0회)
 *  - 새 주차면 질문 8개를 라이브로 불러 다시 계산 (12시간 메모리 캐시)
 *  - 실패하면 스냅샷 + 안내
 */
export async function getAllAnalyses(env) {
  if (isDemoMode(env)) {
    return { week: SNAPSHOT_WEEK, questions: snapshotAll(), mode: 'demo', source: 'snapshot', notice: DEMO_NOTICE, quota: null, previous: null };
  }
  const client = getSharedClient(env);
  let run = null;
  try {
    run = await client.latestRun();
  } catch {
    run = null;
  }
  const week = run?.week_start || null;

  if (week && week === SNAPSHOT_WEEK) {
    const previous = await getPreviousSummary(env, week);
    return { week, questions: snapshotAll(), mode: 'live', source: 'snapshot-current', notice: '', quota: client.lastQuota, runStatus: run?.status || null, previous };
  }

  // 새 주차 — 질문 8개를 라이브로 (한 번에, 실패분은 실패로 기록)
  const cacheKey = `all-analyses:${week || 'unknown'}`;
  const cached = client.cache.fresh(cacheKey);
  if (cached) return { ...cached.data, quota: client.lastQuota, previous: await getPreviousSummary(env, cached.data.week) };

  try {
    const settled = await Promise.allSettled(GALLERY.map((g) => client.questionResults(g.slug)));
    const analyses = [];
    let failed = 0;
    settled.forEach((r, i) => {
      if (r.status === 'fulfilled' && r.value?.question?.slug) analyses.push(analyzeQuestion(r.value));
      else failed += 1;
    });
    if (failed === 0 && analyses.length === GALLERY.length) {
      const out = { week: analyses[0].week || week, questions: analyses, mode: 'live', source: 'live', notice: '', runStatus: run?.status || null };
      client.cache.set(cacheKey, out, { ttlMs: 12 * HOUR });
      return { ...out, quota: client.lastQuota, previous: await getPreviousSummary(env, out.week) };
    }
    return { week: SNAPSHOT_WEEK, questions: snapshotAll(), mode: 'live', source: 'snapshot', notice: FALLBACK_NOTICE(`PARTIAL_${failed}`), quota: client.lastQuota, previous: null };
  } catch (err) {
    return { week: SNAPSHOT_WEEK, questions: snapshotAll(), mode: 'live', source: 'snapshot', notice: FALLBACK_NOTICE(err?.code || 'UPSTREAM'), quota: client.lastQuota, previous: null };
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
          error: 'GenRank.com API 호출 한도를 다 썼어요. 잠시 뒤(또는 내일) 다시 시도해 주세요.',
          code: err.code || 'RATE_LIMITED',
          retryAfter: err.retryAfter,
        },
        429,
      );
    }
    if (err.status === 404) return json({ ok: false, error: 'GenRank.com에서 그 질문을 찾지 못했어요.', code: 'NOT_FOUND' }, 404);
    if (err.status === 504) return json({ ok: false, error: 'GenRank.com 응답이 느려요. 잠시 후 다시 시도해 주세요.', code: 'UPSTREAM_TIMEOUT' }, 504);
    return json({ ok: false, error: 'GenRank.com API가 잠시 응답하지 않아요. 잠시 후 다시 시도해 주세요.', code: 'UPSTREAM_UNAVAILABLE' }, 503);
  }
  return json({ ok: false, error: '서버에서 문제가 생겼어요. 잠시 후 다시 시도해 주세요.', code: 'INTERNAL' }, 500);
}

export const CATEGORY_LINKS = CATEGORIES.map((c) => ({ key: c.key, name: c.name, href: `/c/${encodeURIComponent(c.key)}`, genrankUrl: genrankCategoryUrl(c.key) }));

export function questionLinks() {
  return GALLERY.map((g) => ({ ...g, href: `/q/${encodeURIComponent(g.slug)}`, genrankUrl: genrankQuestionUrl(g.slug) }));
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

    if (route === 'status') {
      if (isDemoMode(env)) {
        return json({
          ok: true,
          mode: 'demo',
          week_start: SNAPSHOT_WEEK,
          runStatus: 'completed',
          questionCount: SNAPSHOT_QUESTIONS.length,
          questions: questionLinks(),
          categories: CATEGORY_LINKS,
          quota: null,
        });
      }
      const client = getSharedClient(env);
      let run = null;
      try {
        run = await client.latestRun();
      } catch {
        /* 아래에서 null로 표시 */
      }
      return json({
        ok: true,
        mode: 'live',
        week_start: run?.week_start ?? SNAPSHOT_WEEK,
        runStatus: run?.status ?? null,
        questionCount: SNAPSHOT_QUESTIONS.length,
        questions: questionLinks(),
        categories: CATEGORY_LINKS,
        quota: client.lastQuota,
      });
    }

    if (route === 'question') {
      const slug = (url.searchParams.get('slug') || '').trim();
      if (!slug) throw new ApiError(400, 'MISSING_PARAM', 'slug 파라미터가 필요해요.');
      const analysis = await getQuestionAnalysis(env, slug);
      return json({ ok: true, mode: analysis.mode, week_start: analysis.week || SNAPSHOT_WEEK, question: analysis });
    }

    return json({ ok: false, error: '찾을 수 없어요.', code: 'NOT_FOUND' }, 404);
  } catch (err) {
    if (err instanceof ApiError || err instanceof UpstreamError) return errorToResponse(err);
    console.error('[ai-interview] unexpected error:', err?.message || err);
    return errorToResponse(err);
  }
}

export { HOME_DEFAULT_SLUG, GALLERY, CATEGORIES, SNAPSHOT_WEEK, weekLabel, nextEditionInfo };
