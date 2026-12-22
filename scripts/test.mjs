/**
 * AI 6인 심사단 — 자체 점검 스크립트
 * 실행: node scripts/test.mjs
 *
 * 1) 스냅샷(미리보기) 데이터로 표심 계산이 맞는지
 * 2) /api/* 핸들러가 스냅샷 모드에서 올바르게 응답하는지
 * 3) GenRank.com API 클라이언트의 캐시·ETag(304)·오류 처리가 맞는지 (가짜 fetch)
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MemoryCache,
  UpstreamError,
  buildBattle,
  createGenRankClient,
  demoBattle,
  demoSearch,
  handleApiRequest,
  pickCategoryOptions,
  resetSharedClient,
  summarizeTrend,
} from '../lib/genrank.mjs';

const byName = (battle, name) => battle.surfaces.find((s) => s.name === name);

test('미리보기: Aestura vs 토리든 — 2:2, 동점 2곳', () => {
  const b = demoBattle('demo:aestura-2', 'demo:토리든');
  assert.equal(b.mode, 'demo');
  assert.equal(b.surfaces.length, 6);
  assert.deepEqual(b.tally, { a: 2, b: 2, tie: 2 });
  assert.equal(b.winner, 'tie');

  assert.equal(byName(b, 'ChatGPT').mentionsA, 10);
  assert.equal(byName(b, 'ChatGPT').mentionsB, 6);
  assert.equal(byName(b, 'ChatGPT').winner, 'a');

  assert.equal(byName(b, 'Claude').winner, 'a');
  assert.equal(byName(b, '네이버 AI 브리핑').winner, 'b');
  assert.equal(byName(b, '네이버 AI탭').winner, 'b');
  assert.equal(byName(b, 'Gemini').tieKind, 'equal');
  assert.equal(byName(b, '구글 AI 개요').tieKind, 'equal');
  assert.equal(byName(b, 'ChatGPT').trials, 20);

  assert.equal(b.a.rank, 1);
  assert.equal(b.b.rank, 2);
  assert.equal(b.a.score, 123.4);
  assert.equal(b.a.trend.change, 0);
  assert.equal(b.a.trend.points.length, 4);
  assert.equal(b.together, 35);
  assert.equal(b.a.sources[0].domain, 'blog.naver.com');
  assert.equal(b.meta.week_start, '2026-12-13');
  assert.equal(b.meta.attribution, '출처: GenRank.com');
  assert.equal(b.category.key, 'products-beauty-skincare');
  assert.equal(b.category.options.length, 1);
});

test('미리보기: 토리든 vs 라운드랩 — 3:1', () => {
  const b = demoBattle('토리든', '라운드랩');
  assert.deepEqual(b.tally, { a: 3, b: 1, tie: 2 });
  assert.equal(b.winner, 'a');
  assert.equal(byName(b, 'ChatGPT').winner, 'b'); // 라운드랩 7 > 토리든 6
  assert.equal(byName(b, 'Claude').winner, 'a'); // 토리든 5 > 라운드랩 3
  assert.equal(byName(b, '구글 AI 개요').winner, 'a'); // 7 > 6
  assert.equal(byName(b, '네이버 AI탭').winner, 'a'); // 2 > 1
});

test('미리보기: 라운드랩 vs 설화수 — 4:2, 설화수 vs 아누아 — 3:1', () => {
  const b1 = demoBattle('라운드랩', '설화수');
  assert.deepEqual(b1.tally, { a: 4, b: 2, tie: 0 });
  assert.equal(b1.winner, 'a');

  const b2 = demoBattle('설화수', '아누아');
  assert.deepEqual(b2.tally, { a: 3, b: 1, tie: 2 });
  assert.equal(b2.winner, 'a');
  assert.equal(byName(b2, 'ChatGPT').mentionsA, 3);
  assert.equal(byName(b2, 'ChatGPT').mentionsB, 0);
});

test('미리보기: 같은 브랜드·없는 브랜드는 오류', () => {
  assert.throws(() => demoBattle('aestura-2', 'aestura-2'), (err) => err.code === 'SAME_BRAND');
  assert.throws(() => demoBattle('aestura-2', '없는브랜드'), (err) => err.code === 'NOT_FOUND');
});

test('미리보기 검색', () => {
  const s = demoSearch('aestura');
  assert.equal(s.entities.length, 2); // Aestura, Aestura Atobarrier 365 Cream
  assert.equal(s.entities[0].name, 'Aestura');
  assert.equal(s.entities[0].id, 'demo:aestura-2');
  assert.equal(demoSearch('토리').entities[0].slug, '토리든');
  assert.equal(demoSearch('zzzz').entities.length, 0);
});

test('카테고리 고르기: 공통 카테고리 중 가장 구체적인 것(브랜드 수가 가장 작은 것)을 먼저', () => {
  const mkCat = (key, total, rank) => ({ key, name_ko: key, name_en: key, total, rank });
  const aOv = { categories: [mkCat('products', 51644, 5), mkCat('beauty', 7569, 3), mkCat('skincare', 284, 1)] };
  const bOv = { categories: [mkCat('products', 51644, 8), mkCat('beauty', 7569, 4), mkCat('skincare', 284, 2)] };
  const { options, common } = pickCategoryOptions(aOv, bOv);
  assert.equal(common, true);
  assert.deepEqual(options.map((o) => o.key), ['skincare', 'beauty', 'products']);
  assert.equal(options[0].rankA, 1);
  assert.equal(options[0].rankB, 2);
});

test('카테고리 고르기: 공통이 없으면 A의 카테고리만', () => {
  const mkCat = (key, total, rank) => ({ key, name_ko: key, name_en: key, total, rank });
  const aOv = { categories: [mkCat('a-root', 1000, 5), mkCat('a-leaf', 20, 1)] };
  const bOv = { categories: [mkCat('b-leaf', 30, 1)] };
  const { options, common } = pickCategoryOptions(aOv, bOv);
  assert.equal(common, false);
  assert.deepEqual(options.map((o) => o.key), ['a-leaf', 'a-root']);
  assert.equal(options[0].common, false);
});

test('buildBattle: 행이 없는 브랜드는 0표로 계산하고, 둘 다 0인 동점과 같은 값 동점을 구분', () => {
  const aOverview = {
    entity: { id: 'id-a', slug: 'a', name: 'Brand A' },
    categories: [{ key: 'cat', name_ko: '카테고리', total: 10, rank: 3, score: 5.5, mentions_4w: 4, questions: 2 }],
    trend: [{ category: { key: 'cat' }, points: [{ week_start: '2026-12-06', rank: 5 }, { week_start: '2026-12-13', rank: 3 }] }],
    co_mentions: [{ id: 'id-b', slug: 'b', name: 'Brand B', answers: 2 }],
    sources: [],
    regions: [],
  };
  const bOverview = { entity: { id: 'id-b', slug: 'b', name: 'Brand B' }, categories: [{ key: 'cat', name_ko: '카테고리', total: 10, rank: null, score: null, mentions_4w: 0, questions: 0 }], trend: [], co_mentions: [], sources: [], regions: [] };
  const matrix = {
    meta: { week_start: '2026-12-13', methodology_version: '7.1' },
    category: { key: 'cat', name_ko: '카테고리', name_en: 'Category' },
    window: { from_week: '2026-11-22', to_week: '2026-12-13' },
    surfaces: [
      { model_id: 'm1', name: 'AI 1', role: 'scored', weight: 0.4 },
      { model_id: 'm2', name: 'AI 2', role: 'scored', weight: 0.3 },
      { model_id: 'm3', name: 'AI 3', role: 'scored', weight: 0.3 },
    ],
    rows: [
      { id: 'id-a', slug: 'a', name: 'Brand A', rank: 3, cells: [{ model_id: 'm1', trials: 12, mentions: 4 }, { model_id: 'm2', trials: 12, mentions: 0 }, { model_id: 'm3', trials: 12, mentions: 2 }], total: { trials: 36, mentions: 6 } },
      // B는 m2 셀이 아예 없다 → 0으로 계산
      { id: 'id-b', slug: 'b', name: 'Brand B', rank: null, pinned: true, cells: [{ model_id: 'm1', trials: 12, mentions: 0 }, { model_id: 'm3', trials: 12, mentions: 2 }], total: { trials: 36, mentions: 2 } },
    ],
  };
  const battle = buildBattle({ aOverview, bOverview, categoryKey: 'cat', matrix });
  assert.equal(byName(battle, 'AI 2').mentionsA, 0);
  assert.equal(byName(battle, 'AI 2').mentionsB, 0);
  assert.deepEqual(battle.tally, { a: 1, b: 0, tie: 2 });
  assert.equal(battle.winner, 'a');
  assert.equal(battle.a.trend.change, 2); // 5위 → 3위 = +2
  assert.equal(battle.together, 2);
  assert.equal(byName(battle, 'AI 1').mentionsB, 0);
  assert.equal(byName(battle, 'AI 1').winner, 'a');
  assert.equal(byName(battle, 'AI 2').tieKind, 'none');
  assert.equal(byName(battle, 'AI 3').tieKind, 'equal');
});

test('summarizeTrend: 점이 하나뿐이면 change는 null', () => {
  const t = summarizeTrend({ trend: [{ category: { key: 'cat' }, points: [{ week_start: '2026-12-13', rank: 4 }] }] }, 'cat');
  assert.equal(t.change, null);
  assert.equal(t.points.length, 1);
  assert.equal(summarizeTrend({ trend: [] }, 'cat'), null);
});

test('/api 핸들러 (스냅샷 모드)', async () => {
  resetSharedClient();
  const env = { DEMO_MODE: '1' };

  const statusRes = await handleApiRequest(new Request('http://localhost/api/status'), env);
  const status = await statusRes.json();
  assert.equal(statusRes.status, 200);
  assert.equal(status.mode, 'demo');
  assert.equal(status.week_start, '2026-12-13');
  assert.equal(status.examples.length, 4);

  const searchRes = await handleApiRequest(new Request('http://localhost/api/search?q=라운드'), env);
  const search = await searchRes.json();
  assert.equal(search.entities[0].name, '라운드랩');

  const shortRes = await handleApiRequest(new Request('http://localhost/api/search?q=A'), env);
  const short = await shortRes.json();
  assert.equal(short.entities.length, 0);
  assert.ok(short.hint);

  const battleRes = await handleApiRequest(new Request('http://localhost/api/battle?a=demo:aestura-2&b=demo:토리든'), env);
  const battle = await battleRes.json();
  assert.equal(battleRes.status, 200);
  assert.equal(battle.ok, true);
  assert.deepEqual(battle.tally, { a: 2, b: 2, tie: 2 });

  const badRes = await handleApiRequest(new Request('http://localhost/api/battle?a=demo:aestura-2'), env);
  assert.equal(badRes.status, 400);
  assert.equal((await badRes.json()).code, 'MISSING_PARAM');

  const sameRes = await handleApiRequest(new Request('http://localhost/api/battle?a=demo:aestura-2&b=demo:aestura-2'), env);
  assert.equal(sameRes.status, 400);
  assert.equal((await sameRes.json()).code, 'SAME_BRAND');

  const notFound = await handleApiRequest(new Request('http://localhost/api/nope'), env);
  assert.equal(notFound.status, 404);
});

test('GenRank 클라이언트: 캐시 적중 시 두 번째 호출은 fetch하지 않음', async () => {
  let calls = 0;
  const fakeFetch = async () => {
    calls += 1;
    return new Response(JSON.stringify({ entities: [{ id: 'x', name: 'X' }] }), {
      status: 200,
      headers: { 'content-type': 'application/json', etag: '"e1"', 'x-quota-limit': '1000', 'x-quota-remaining': '999' },
    });
  };
  const client = createGenRankClient({ apiKey: 'grk_test', fetchImpl: fakeFetch });
  await client.search('abc');
  await client.search('abc');
  assert.equal(calls, 1);
  assert.equal(client.lastQuota.dayLimit, 1000);
  assert.equal(client.lastQuota.dayRemaining, 999);
});

test('GenRank 클라이언트: TTL이 지나면 If-None-Match를 보내고 304면 저장해 둔 데이터를 재사용', async () => {
  let now = 0;
  let calls = 0;
  const seen = [];
  const cache = new MemoryCache({ now: () => now });
  const fakeFetch = async (url, opts) => {
    calls += 1;
    seen.push({ url, ifNoneMatch: opts.headers['If-None-Match'] });
    if (calls === 1) {
      return new Response(JSON.stringify({ entity: { id: 'e1', name: 'E' } }), { status: 200, headers: { etag: '"abc"' } });
    }
    return new Response(null, { status: 304, headers: { etag: '"abc"' } });
  };
  const client = createGenRankClient({ apiKey: 'grk_test', fetchImpl: fakeFetch, cache });
  const first = await client.overview('e1');
  assert.equal(first.entity.name, 'E');
  now += 13 * 60 * 60 * 1000; // overview TTL(12시간) 초과
  const second = await client.overview('e1');
  assert.equal(second.entity.name, 'E');
  assert.equal(calls, 2);
  assert.equal(seen[1].ifNoneMatch, '"abc"');
  assert.match(seen[0].url, /^https:\/\/www\.genrank\.com\/api\/v2\/entities\/e1\/overview\?language=ko$/);
});

test('GenRank 클라이언트: 429 한도 초과는 UpstreamError로 던진다', async () => {
  const fakeFetch = async () =>
    new Response(JSON.stringify({ error: 'quota exceeded', code: 'QUOTA_EXCEEDED' }), {
      status: 429,
      headers: { 'content-type': 'application/json', 'retry-after': '3600' },
    });
  const client = createGenRankClient({ apiKey: 'grk_test', fetchImpl: fakeFetch });
  await assert.rejects(
    () => client.overview('x'),
    (err) => err instanceof UpstreamError && err.status === 429 && err.code === 'QUOTA_EXCEEDED' && err.retryAfter === 3600,
  );
});

test('GenRank 클라이언트: matrix는 pin을 반복 파라미터로 보낸다', async () => {
  let calledUrl = '';
  const fakeFetch = async (url) => {
    calledUrl = url;
    return new Response(JSON.stringify({ rows: [], surfaces: [] }), { status: 200 });
  };
  const client = createGenRankClient({ apiKey: 'grk_test', fetchImpl: fakeFetch });
  await client.matrix('products-beauty-skincare', ['id-a', 'id-b']);
  assert.match(calledUrl, /categories\/products-beauty-skincare\/matrix\?/);
  assert.match(calledUrl, /pin=id-a/);
  assert.match(calledUrl, /pin=id-b/);
  assert.match(calledUrl, /language=ko/);
});

test('라이브 경로 전체: 가짜 fetch로 /api/battle·/api/status 응답 끝까지 (OpenAPI 스키마 형태)', async () => {
  const surfaces = [
    { model_id: 'openai/gpt-5.6-luna', name: 'ChatGPT', role: 'scored', weight: 0.2 },
    { model_id: 'anthropic/claude-5', name: 'Claude', role: 'scored', weight: 0.18 },
  ];
  const meta = {
    api_version: 'v2', language: 'ko', scope: 'national', region_id: null,
    methodology_version: '7.1', week_start: '2026-12-13', measured_at: '2026-12-14T03:00:00Z', generated_at: '2026-12-18T12:00:00Z',
  };
  const overviewA = {
    meta, entity: { id: 'uuid-a', slug: 'aestura-2', name: 'Aestura', type: 'brand', aliases: [], website: 'aestura.com', region_id: null, parent_entity_id: null, categories: [], description: null, region: null, parent: null, score_summary: { inclusion_rate_4w: 0.35, trials_4w: 120, mentions_4w: 42, questions: 12 } },
    categories: [
      { key: 'products', name_ko: '제품', name_en: 'Products', level: 1, geo_mode: null, rank: 12, total: 51644, score: 1000, mentions_4w: 200, questions: 900 },
      { key: 'products-beauty-skincare', name_ko: '스킨케어', name_en: 'Skincare', level: 3, geo_mode: null, rank: 1, total: 284, score: 123.4, mentions_4w: 42, questions: 5 },
    ],
    questions: [], co_mentions: [{ id: 'uuid-b', slug: 'torriden', name: '토리든', answers: 35, questions: 3, surfaces: 5 }],
    sources: [{ domain: 'blog.naver.com', type: 'portal', answers: 32, questions: 4, surfaces: 6 }],
    regions: [], runs: [], partial: [],
    trend: [{ category: { key: 'products-beauty-skincare', name_ko: '스킨케어', name_en: 'Skincare', level: 3, geo_mode: null }, points: [{ week_start: '2026-12-06', methodology_version: '7.1', rank: 2, total: 284 }, { week_start: '2026-12-13', methodology_version: '7.1', rank: 1, total: 284 }] }],
  };
  const overviewB = {
    meta, entity: { id: 'uuid-b', slug: 'torriden', name: '토리든', type: 'brand', aliases: [], website: null, region_id: null, parent_entity_id: null, categories: [], description: null, region: null, parent: null, score_summary: { inclusion_rate_4w: 0.34, trials_4w: 120, mentions_4w: 41, questions: 12 } },
    categories: [
      { key: 'products', name_ko: '제품', name_en: 'Products', level: 1, geo_mode: null, rank: 20, total: 51644, score: 900, mentions_4w: 180, questions: 900 },
      { key: 'products-beauty-skincare', name_ko: '스킨케어', name_en: 'Skincare', level: 3, geo_mode: null, rank: 2, total: 284, score: 123.0, mentions_4w: 41, questions: 5 },
      { key: 'products-beauty-cleansing', name_ko: '클렌징', name_en: 'Cleansing', level: 3, geo_mode: null, rank: 9, total: 240, score: 12, mentions_4w: 9, questions: 6 },
    ],
    questions: [], co_mentions: [{ id: 'uuid-a', slug: 'aestura-2', name: 'Aestura', answers: 35, questions: 3, surfaces: 5 }],
    sources: [], regions: [], runs: [], partial: [], trend: [],
  };
  const matrix = {
    meta, category: { key: 'products-beauty-skincare', name_ko: '스킨케어', name_en: 'Skincare', level: 3, geo_mode: null },
    window: { from_week: '2026-11-22', to_week: '2026-12-13' }, surfaces,
    rows: [
      { id: 'uuid-a', slug: 'aestura-2', name: 'Aestura', rank: 1, pinned: true, cells: [{ model_id: surfaces[0].model_id, trials: 20, mentions: 10 }, { model_id: surfaces[1].model_id, trials: 20, mentions: 3 }], total: { trials: 40, mentions: 13 } },
      { id: 'uuid-b', slug: 'torriden', name: '토리든', rank: 2, pinned: true, cells: [{ model_id: surfaces[0].model_id, trials: 20, mentions: 6 }, { model_id: surfaces[1].model_id, trials: 20, mentions: 4 }], total: { trials: 40, mentions: 10 } },
    ],
  };
  const runs = { meta, runs: [{ id: 'run-1', week_start: '2026-12-13', scope: 'national', language: 'ko', trigger_type: 'scheduled', status: 'completed', questions_total: 6530, questions_completed: 6530, started_at: '2026-12-14T00:00:00Z', completed_at: '2026-12-14T03:00:00Z', routes: { batch: 1, direct: 0, openrouter: 0 } }] };
  const search = { meta, entities: [
    { id: 'uuid-a', slug: 'aestura-2', name: 'Aestura', type: 'brand', aliases: ['에스트라'], website: 'aestura.com', region_id: null, parent_entity_id: null, categories: [{ key: 'products-beauty-skincare', name_ko: '스킨케어', name_en: 'Skincare', level: 3, geo_mode: null }], score_summary: { inclusion_rate_4w: 0.35, trials_4w: 120, mentions_4w: 42, questions: 12 }, match: { kind: 'exact', score: 1 } },
  ] };

  const calls = [];
  const fakeFetch = async (url, opts) => {
    const u = new URL(url);
    calls.push({ url: u, auth: opts.headers.Authorization });
    let body;
    if (u.pathname.endsWith('/runs')) body = runs;
    else if (u.pathname.includes('/entities/search')) body = search;
    else if (u.pathname.endsWith('/overview')) body = u.pathname.includes('uuid-a') ? overviewA : overviewB;
    else if (u.pathname.endsWith('/matrix')) body = matrix;
    else return new Response(JSON.stringify({ error: 'not found', code: 'NOT_FOUND' }), { status: 404, headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json', etag: '"e-' + calls.length + '"', 'x-quota-limit': '1000', 'x-quota-remaining': '990' } });
  };

  const originalFetch = globalThis.fetch;
  globalThis.fetch = fakeFetch;
  resetSharedClient();
  const env = { GENRANK_API_KEY: 'grk_test_key' };

  try {
    const statusRes = await handleApiRequest(new Request('http://localhost/api/status'), env);
    const status = await statusRes.json();
    assert.equal(status.mode, 'live');
    assert.equal(status.week_start, '2026-12-13');
    assert.equal(status.runStatus, 'completed');
    assert.equal(status.quota.dayLimit, 1000);

    const searchRes = await handleApiRequest(new Request('http://localhost/api/search?q=aestura'), env);
    const searchBody = await searchRes.json();
    assert.equal(searchBody.mode, 'live');
    assert.equal(searchBody.entities[0].name, 'Aestura');

    const res = await handleApiRequest(new Request('http://localhost/api/battle?a=uuid-a&b=uuid-b'), env);
    const battle = await res.json();
    assert.equal(res.status, 200);
    assert.equal(battle.mode, 'live');
    assert.equal(battle.category.key, 'products-beauty-skincare'); // 284가 51,644보다 구체적
    assert.deepEqual(battle.category.options.map((o) => o.key), ['products-beauty-skincare', 'products']);
    assert.deepEqual(battle.tally, { a: 1, b: 1, tie: 0 });
    assert.equal(battle.winner, 'tie');
    assert.equal(battle.a.trend.change, 1);
    assert.equal(battle.together, 35);
    assert.equal(battle.a.sources[0].domain, 'blog.naver.com');
    assert.equal(battle.meta.week_start, '2026-12-13');
    assert.equal(battle.meta.attribution, '출처: GenRank.com');

    const matrixCall = calls.find((c) => c.url.pathname.endsWith('/matrix'));
    assert.equal(matrixCall.auth, 'Bearer grk_test_key');
    assert.equal(matrixCall.url.searchParams.get('language'), 'ko');
    assert.deepEqual(matrixCall.url.searchParams.getAll('pin'), ['uuid-a', 'uuid-b']);
    assert.ok(calls.every((c) => c.auth === 'Bearer grk_test_key'));

    // 같은 요청을 다시 보내면 캐시를 써서 위쪽(외부) 호출이 늘어나지 않는다
    const callsBefore = calls.length;
    const res2 = await handleApiRequest(new Request('http://localhost/api/battle?a=uuid-a&b=uuid-b'), env);
    assert.equal(res2.status, 200);
    assert.equal(calls.length, callsBefore);
  } finally {
    globalThis.fetch = originalFetch;
    resetSharedClient();
  }
});
