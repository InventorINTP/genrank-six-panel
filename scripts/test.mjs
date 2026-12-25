#!/usr/bin/env node
/**
 * AI 스무고개 — 자체 점검 (의존성 없음)
 *
 *   node scripts/test.mjs
 *
 *  - 되묻기 판별 · 주제 분류 · 집계 · 완성된 질문
 *  - GenRank.com API 클라이언트 (가짜 fetch: 캐시·304·오류·폴백·새 주차 갱신)
 *  - /api/* 와 SSR 페이지(/ · /q/ · /ai/ · /c/ · 404) 첫 HTML 내용
 *  - 검색 노출 자산(sitemap·robots·og 이미지), 흔한 AI 디자인 금지(그라데이션 없음)
 */

import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  analyzeQuestion,
  findAskBlock,
  classifyTopics,
  summarizeQuestions,
  buildPrompt,
  joinAnd,
  hasBatchim,
  modelSlug,
  modelSlugList,
  GALLERY,
  CATEGORIES,
  weekLabel,
  nextEditionInfo,
  genrankQuestionUrl,
  genrankCategoryUrl,
  headlineHook,
  topTopicGap,
  PRESETS,
  SHEET_FIELDS,
} from '../lib/interview.mjs';
import { encodeCardQuery, cardHref } from '../public/card.mjs';
import { SNAPSHOT_WEEK, SNAPSHOT_QUESTIONS } from '../lib/snapshot.mjs';
import {
  MemoryCache,
  UpstreamError,
  createGenRankClient,
  ttlForPath,
  resetSharedClient,
  getQuestionAnalysis,
  getAllAnalyses,
  handleApiRequest,
} from '../lib/genrank.mjs';
import { handlePageRequest, parseCardAnswers } from '../lib/pages.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

let pass = 0;
let fail = 0;
async function test(name, fn) {
  try {
    await fn();
    pass += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    fail += 1;
    console.log(`  ✗ ${name}\n      ${err?.message || err}`);
  }
}

const summary = summarizeQuestions(SNAPSHOT_QUESTIONS, SNAPSHOT_WEEK);
const demoEnv = {};
const liveEnv = { GENRANK_API_KEY: 'grk_test_key' };

function req(pathname, init) {
  return new Request(`https://example.test${pathname}`, init);
}

/* ------------------------------------------------------------------ */
console.log('\n[1] 되묻기 판별 · 주제 분류');
/* ------------------------------------------------------------------ */

await test('되묻기 문장과 뒤따르는 목록을 꺼낸다', () => {
  const block = findAskBlock('추천 목록입니다.\n\n피부 타입과 예산을 알려주시면 더 좁혀서 추천해 드릴게요.');
  assert.ok(block.includes('알려주시면'));
});

await test('목록(- …)이 빈 줄로 나뉘어 있어도 함께 꺼낸다', () => {
  const raw = '정리하면 좋습니다.\n\n더 잘 맞는 제품을 추리려면 아래 내용을 알려주세요:\n\n- 피부 타입과 고민\n\n- 선호 제형 및 예산대\n\n- 피해야 할 성분';
  const block = findAskBlock(raw);
  assert.ok(block.includes('피해야 할 성분'));
  assert.ok(classifyTopics(block).includes('avoid'));
});

await test('"참고해 주세요" 같은 당부는 되묻기로 세지 않는다', () => {
  assert.equal(findAskBlock('올리브영 순위는 매출 순위와 다르다는 점은 참고해 주세요.'), null);
});

await test('되묻기가 없는 답변은 null', () => {
  assert.equal(findAskBlock('에스트라, 토리든을 추천합니다. 표로 정리했습니다.'), null);
  assert.equal(findAskBlock(''), null);
});

await test('주제 8가지 분류', () => {
  assert.deepEqual(classifyTopics('피부 타입(건성·지성)과 예산을 알려주시면 추천해 드릴게요'), ['skin_type', 'budget']);
  assert.ok(classifyTopics('트러블 홍조가 고민인지 알려주세요').includes('concern'));
  assert.ok(classifyTopics('크림과 세럼 중 어떤 제형을 찾는지 알려주세요').includes('products'));
  assert.ok(classifyTopics('선물용인지 데일리용인지 알려주세요').includes('use'));
  assert.ok(classifyTopics('20대인지 30대인지 알려주세요').includes('age'));
  assert.ok(classifyTopics('한국에서 구하기 쉬운 브랜드를 원하시면 알려주세요').includes('origin'));
});

/* ------------------------------------------------------------------ */
console.log('\n[2] 질문 분석 · 전체 집계 (스냅샷 2026-12-20)');
/* ------------------------------------------------------------------ */

await test('질문 1개: 답변 6개 중 4개가 되물었다 (기초 화장품)', () => {
  const q = SNAPSHOT_QUESTIONS.find((x) => x.slug === 'beauty-skincare-best-general-4');
  assert.equal(q.total, 6);
  assert.equal(q.followUpCount, 4);
  assert.equal(q.followUpRate, 66.7);
  assert.deepEqual(q.topics.map((t) => t.key), ['skin_type', 'concern', 'budget', 'products']);
});

await test('스냅샷 질문 8개 · 답변 48개 · 되묻기 28개 (58.3%)', () => {
  assert.equal(summary.totals.questions, 8);
  assert.equal(summary.totals.answers, 48);
  assert.equal(summary.totals.followUps, 28);
  assert.equal(summary.totals.rate, 58.3);
});

await test('많이 묻는 순서: 피부 타입 26 · 피부 고민 19 · 예산 15 · 품목·제형 8 · 용도·상황 4', () => {
  assert.deepEqual(
    summary.topics.slice(0, 5).map((t) => [t.key, t.count]),
    [
      ['skin_type', 26],
      ['concern', 19],
      ['budget', 15],
      ['products', 8],
      ['use', 4],
    ],
  );
});

await test('AI 면접관별 되묻기: Claude 8/8 · GPT-6 6/8 · Google AI 개요 6/8 · 네이버 AI탭 6/8 · Gemini 2/8 · 네이버 AI 브리핑 0/8', () => {
  const byName = Object.fromEntries(summary.models.map((m) => [m.name, `${m.followUps}/${m.questions}`]));
  assert.equal(byName['Claude Haiku 5.5'], '8/8');
  assert.equal(byName['GPT-6 Luna'], '6/8');
  assert.equal(byName['Google AI Overviews'], '6/8');
  assert.equal(byName['Naver AI Tab'], '6/8');
  assert.equal(byName['Gemini 3.5 Flash-Lite'], '2/8');
  assert.equal(byName['Naver AI Briefing'], '0/8');
});

await test('AI 면접관 주소 slug 6개', () => {
  const slugs = modelSlugList();
  assert.equal(slugs.length, 6);
  assert.ok(slugs.includes('claude-haiku-5-5'));
  assert.ok(slugs.includes('naver-ai-briefing'));
  assert.equal(modelSlug('anthropic/claude-haiku-5.5'), 'claude-haiku-5-5');
});

await test('카테고리 집계 4개', () => {
  assert.equal(summary.categories.length, 4);
  const skincare = summary.categories.find((c) => c.key === 'products-beauty-skincare');
  assert.equal(skincare.questions.length, 5);
  assert.equal(skincare.answers, 30);
  assert.equal(skincare.followUps, 19);
});

await test('analyzeQuestion: 모델 이름·가중치·인용 없이 답변만 본다', () => {
  const q = SNAPSHOT_QUESTIONS[0];
  const r = q.responses.find((x) => x.followUp);
  assert.ok(r.name);
  assert.ok(typeof r.weight === 'number');
  assert.ok(r.askText.length > 10);
  assert.equal(q.responses.filter((x) => x.followUp).every((x) => x.topics.length > 0), true);
});

/* ------------------------------------------------------------------ */
console.log('\n[3] 스무고개 → 완성된 질문');
/* ------------------------------------------------------------------ */

await test('완성된 질문 (모두 채움)', () => {
  const p = buildPrompt({
    questionText: '기초 화장품 브랜드 추천해 줘',
    skinType: '지성',
    concerns: ['트러블·여드름', '속건조'],
    budget: '3~5만 원대',
    products: ['토너', '세럼·앰플', '크림'],
    uses: ['데일리용', '선물용'],
  });
  assert.equal(
    p,
    '저는 지성 피부이고, 트러블·여드름과 속건조가 고민이에요. 예산은 3~5만 원대면 좋겠어요. 찾는 제품은 토너, 세럼·앰플과 크림이에요. 주로 데일리용과 선물용 찾고 있어요.\n\n기초 화장품 브랜드 추천해 줘\n\n위 조건에 맞는 브랜드와 제품을 추천해 주세요.',
  );
});

await test('일부만 채워도 자연스러운 문장', () => {
  const p = buildPrompt({ questionText: '민감성 피부에 좋은 스킨케어 제품은?', skinType: '민감성', budget: '상관없어요' });
  assert.equal(p, '저는 민감성 피부예요. 예산은 상관없어요.\n\n민감성 피부에 좋은 스킨케어 제품은?\n\n위 조건에 맞는 브랜드와 제품을 추천해 주세요.');
  const onlyConcern = buildPrompt({ concerns: ['홍조'] });
  assert.ok(onlyConcern.startsWith('홍조가 고민이에요.\n\n'));
});

await test('아무것도 고르지 않으면 빈 문자열', () => {
  assert.equal(buildPrompt({}), '');
  assert.equal(buildPrompt({ questionText: '기초 화장품 브랜드 추천해 줘' }), '');
});

await test('피부 타입을 모르겠어요', () => {
  const p = buildPrompt({ skinType: '잘 모르겠어요', concerns: ['홍조'] });
  assert.ok(p.startsWith('제 피부 타입은 아직 잘 모르겠고, 홍조가 고민이에요.'));
});

await test('조사 · 목록 연결', () => {
  assert.equal(hasBatchim('크림'), true);
  assert.equal(hasBatchim('토너'), false);
  assert.equal(joinAnd(['토너', '크림']), '토너와 크림');
  assert.equal(joinAnd(['크림', '로션']), '크림과 로션');
  assert.equal(joinAnd(['토너', '세럼', '크림']), '토너, 세럼과 크림');
});

await test('입력이 다르면 완성된 질문도 달라진다', () => {
  const a = buildPrompt({ skinType: '건성', budget: '1만 원대' });
  const b = buildPrompt({ skinType: '지성', budget: '10만 원 이상' });
  assert.notEqual(a, b);
});

/* ------------------------------------------------------------------ */
console.log('\n[4] 날짜 · GenRank.com 링크');
/* ------------------------------------------------------------------ */

await test('측정 주와 다음 에디션', () => {
  assert.equal(weekLabel('2026-12-20'), '2026-12-20(일)');
  const ne = nextEditionInfo('2026-12-20', new Date('2026-12-24T00:00:00+09:00'));
  assert.equal(ne.iso, '2026-12-27');
  assert.equal(ne.daysLeft, 3);
});

await test('GenRank.com 질문 원본 주소', () => {
  assert.equal(genrankQuestionUrl('beauty-mens-best-general'), 'https://www.genrank.com/ko-kr/q/beauty-mens-best-general');
});

/* ------------------------------------------------------------------ */
console.log('\n[5] GenRank.com API 클라이언트 (가짜 fetch)');
/* ------------------------------------------------------------------ */

function rawQuestion(slug = 'beauty-skincare-best-general-4', { ask = true } = {}) {
  return {
    meta: { week_start: '2026-12-20', methodology_version: '7.2' },
    week_start: '2026-12-20',
    methodology_version: '7.2',
    question: { slug, text: '기초 화장품 브랜드 추천해 줘', categories: ['products-beauty-skincare'], intent: 'best' },
    models: [{ model_id: 'anthropic/claude-haiku-5.5', name: 'Claude Haiku 5.5', provider: 'Anthropic', weight: 0.19 }],
    responses: [
      {
        model_id: 'anthropic/claude-haiku-5.5',
        response_text: ask ? '추천합니다.\n\n피부 타입과 예산을 알려주시면 더 좁혀서 추천해 드릴게요.' : '표로 정리했습니다. 참고해 주세요.',
      },
    ],
  };
}

await test('요청 URL: /questions/{slug}/results?language=ko · Authorization 헤더', async () => {
  const calls = [];
  const client = createGenRankClient({
    apiKey: 'grk_x',
    fetchImpl: async (url, opts) => {
      calls.push({ url, auth: opts.headers.Authorization });
      return new Response(JSON.stringify(rawQuestion()), { status: 200, headers: { etag: '"e1"' } });
    },
  });
  const data = await client.questionResults('beauty-skincare-best-general-4');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://www.genrank.com/api/v2/questions/beauty-skincare-best-general-4/results?language=ko');
  assert.equal(calls[0].auth, 'Bearer grk_x');
  assert.equal(data.question.slug, 'beauty-skincare-best-general-4');
});

await test('TTL 캐시 — 두 번째 호출은 fetch 0회', async () => {
  let n = 0;
  const client = createGenRankClient({
    apiKey: 'grk_x',
    fetchImpl: async () => {
      n += 1;
      return new Response(JSON.stringify(rawQuestion()), { status: 200 });
    },
  });
  await client.questionResults('beauty-skincare-best-general-4');
  await client.questionResults('beauty-skincare-best-general-4');
  assert.equal(n, 1);
  assert.equal(ttlForPath('/questions/a/results'), 12 * 60 * 60 * 1000);
  assert.equal(ttlForPath('/runs'), 5 * 60 * 1000);
});

await test('304 Not Modified — 저장한 응답을 다시 쓴다 (fetch 2회째)', async () => {
  let n = 0;
  const cache = new MemoryCache({ now: (() => { let t = 0; return () => t; })() });
  const client = createGenRankClient({
    apiKey: 'grk_x',
    cache,
    fetchImpl: async (url, opts) => {
      n += 1;
      if (n === 1) return new Response(JSON.stringify(rawQuestion()), { status: 200, headers: { etag: '"e1"' } });
      assert.equal(opts.headers['If-None-Match'], '"e1"');
      return new Response(null, { status: 304 });
    },
  });
  await client.questionResults('beauty-skincare-best-general-4');
  cache.clear(); // 강제로 만료된 것처럼 (stale은 남기지 않으므로 get이 null) — 대신 touch로 만료
  cache.set('cache-test', 1);
  // TTL을 0으로 만든 새 캐시로 304 경로를 다시 확인
  const cache2 = new MemoryCache({ now: (() => { let t = 0; return () => t; })() });
  let n2 = 0;
  const client2 = createGenRankClient({
    apiKey: 'grk_x',
    cache: cache2,
    fetchImpl: async () => {
      n2 += 1;
      return new Response(JSON.stringify(rawQuestion()), { status: 200, headers: { etag: '"e2"' } });
    },
  });
  await client2.questionResults('beauty-skincare-best-general-4');
  // 만료시키기: expiresAt을 과거로
  const key = '/api/v2/questions/beauty-skincare-best-general-4/results?language=ko';
  cache2.map.get(key).expiresAt = -1;
  const client3 = createGenRankClient({
    apiKey: 'grk_x',
    cache: cache2,
    fetchImpl: async (url, opts) => {
      assert.equal(opts.headers['If-None-Match'], '"e2"');
      return new Response(null, { status: 304 });
    },
  });
  const again = await client3.questionResults('beauty-skincare-best-general-4');
  assert.equal(again.question.slug, 'beauty-skincare-best-general-4');
});

await test('401 → UpstreamError(UPSTREAM_AUTH)', async () => {
  const client = createGenRankClient({
    apiKey: 'grk_bad',
    fetchImpl: async () => new Response(JSON.stringify({ error: 'nope', code: 'UNAUTHORIZED' }), { status: 401 }),
  });
  await assert.rejects(() => client.questionResults('x'), (err) => err instanceof UpstreamError && err.status === 401);
});

await test('타임아웃 → UpstreamError(504)', async () => {
  const client = createGenRankClient({
    apiKey: 'grk_x',
    fetchImpl: async () => {
      const err = new Error('timeout');
      err.name = 'TimeoutError';
      throw err;
    },
  });
  await assert.rejects(() => client.questionResults('x'), (err) => err instanceof UpstreamError && err.code === 'UPSTREAM_TIMEOUT');
});

/* ------------------------------------------------------------------ */
console.log('\n[6] 라이브/스냅샷 폴백 · 새 주차 갱신 · /api/*');
/* ------------------------------------------------------------------ */

const realFetch = globalThis.fetch;
function setFetch(fn) {
  globalThis.fetch = fn;
  resetSharedClient();
}
function restoreFetch() {
  globalThis.fetch = realFetch;
  resetSharedClient();
}

await test('DEMO(키 없음): 스냅샷으로 응답하고 안내 문구를 단다', async () => {
  const a = await getQuestionAnalysis(demoEnv, 'beauty-skincare-best-general-4');
  assert.equal(a.mode, 'demo');
  assert.equal(a.followUpCount, 4);
  assert.ok(a.notice.includes('스냅샷'));
});

await test('다루지 않는 질문은 404 ApiError', async () => {
  await assert.rejects(() => getQuestionAnalysis(demoEnv, 'not-a-question'), (err) => err.status === 404);
});

await test('LIVE 정상: /questions/{slug}/results 응답을 분석한다', async () => {
  const urls = [];
  setFetch(async (url) => {
    urls.push(url);
    return new Response(JSON.stringify(rawQuestion()), { status: 200 });
  });
  try {
    const a = await getQuestionAnalysis(liveEnv, 'beauty-skincare-best-general-4');
    assert.equal(a.mode, 'live');
    assert.equal(a.total, 1);
    assert.equal(a.followUpCount, 1);
    assert.equal(a.notice, '');
    assert.ok(urls[0].includes('/questions/beauty-skincare-best-general-4/results?language=ko'));
  } finally {
    restoreFetch();
  }
});

await test('LIVE 실패(503) → 스냅샷 + 폴백 안내', async () => {
  setFetch(async () => new Response(JSON.stringify({ error: 'down', code: 'UNAVAILABLE' }), { status: 503 }));
  try {
    const a = await getQuestionAnalysis(liveEnv, 'beauty-skincare-best-general-4');
    assert.equal(a.source, 'snapshot');
    assert.equal(a.followUpCount, 4);
    assert.ok(a.notice.includes('스냅샷'));
  } finally {
    restoreFetch();
  }
});

await test('LIVE 404는 폴백하지 않고 404', async () => {
  setFetch(async () => new Response(JSON.stringify({ error: 'nf', code: 'NOT_FOUND' }), { status: 404 }));
  try {
    await assert.rejects(() => getQuestionAnalysis(liveEnv, 'beauty-skincare-best-general-4'), (err) => err.status === 404);
  } finally {
    restoreFetch();
  }
});

await test('전체: 이번 주가 스냅샷 주와 같으면 질문 호출 없이 스냅샷 (runs 1회만)', async () => {
  const urls = [];
  setFetch(async (url) => {
    urls.push(url);
    if (url.includes('/runs')) return new Response(JSON.stringify({ runs: [{ week_start: '2026-12-20', status: 'completed' }] }), { status: 200 });
    throw new Error('should not fetch questions');
  });
  try {
    const all = await getAllAnalyses(liveEnv);
    assert.equal(all.source, 'snapshot-current');
    assert.equal(all.week, '2026-12-20');
    assert.equal(all.questions.length, 8);
    assert.equal(urls.filter((u) => u.includes('/questions/')).length, 0);
  } finally {
    restoreFetch();
  }
});

await test('전체: 새 주차면 질문 8개를 라이브로 불러 다시 계산', async () => {
  let qCalls = 0;
  setFetch(async (url) => {
    if (url.includes('/runs')) return new Response(JSON.stringify({ runs: [{ week_start: '2026-12-27', status: 'completed' }] }), { status: 200 });
    qCalls += 1;
    const slug = decodeURIComponent(url.match(/questions\/([^/]+)\/results/)[1]);
    const raw = rawQuestion(slug);
    raw.week_start = '2026-12-27';
    raw.meta.week_start = '2026-12-27';
    return new Response(JSON.stringify(raw), { status: 200 });
  });
  try {
    const all = await getAllAnalyses(liveEnv);
    assert.equal(all.source, 'live');
    assert.equal(all.week, '2026-12-27');
    assert.equal(qCalls, 8);
    assert.equal(all.questions.length, 8);
    assert.equal(all.questions.every((q) => q.followUpCount === 1), true);
  } finally {
    restoreFetch();
  }
});

await test('/api/status — 데모 모드', async () => {
  const res = await handleApiRequest(req('/api/status'), demoEnv);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.mode, 'demo');
  assert.equal(body.week_start, '2026-12-20');
  assert.equal(body.questions.length, 8);
  assert.equal(body.categories.length, 4);
});

await test('/api/question — slug 없으면 400, 있으면 분석 JSON', async () => {
  const bad = await handleApiRequest(req('/api/question'), demoEnv);
  assert.equal(bad.status, 400);
  const ok = await handleApiRequest(req('/api/question?slug=beauty-mens-best-general'), demoEnv);
  assert.equal(ok.status, 200);
  const body = await ok.json();
  assert.equal(body.ok, true);
  assert.equal(body.question.followUpCount, 2);
  assert.equal(body.question.total, 6);
});

await test('/api/unknown → 404, POST → 405', async () => {
  const nf = await handleApiRequest(req('/api/nope'), demoEnv);
  assert.equal(nf.status, 404);
  const post = await handleApiRequest(req('/api/status', { method: 'POST' }), demoEnv);
  assert.equal(post.status, 405);
});

/* ------------------------------------------------------------------ */
console.log('\n[7] SSR 페이지 첫 HTML');
/* ------------------------------------------------------------------ */

const origin = 'https://example.test';

await test('홈: 200 · AI 스무고개 첫 화면 · 훅 · 수치 · 질문 8개 · AI 6곳 · GenRank.com 출처', async () => {
  const res = await handlePageRequest(req('/'), demoEnv);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/html; charset=utf-8');
  const html = await res.text();
  assert.ok(html.includes('<h1 class="hero-title">AI <mark>스무고개</mark></h1>'));
  assert.ok(html.includes('화장품 추천 전, AI가 먼저 묻는 질문부터 답해 둡니다'));
  assert.ok(html.includes('Claude는 8번 다 되물었고, 네이버 AI 브리핑은 0번 되물었습니다'));
  assert.ok(html.includes('올리브영 가기 전'));
  assert.ok(html.includes('10초 전'));
  assert.ok(html.includes('48개'));
  assert.ok(html.includes('28개'));
  assert.ok(html.includes('58.3%'));
  assert.ok(html.includes('피부 타입 26회'));
  assert.ok(html.includes('id="sheetForm"'));
  assert.ok(html.includes('name="skinType"'));
  assert.ok(html.includes('name="concerns"'));
  assert.ok(html.includes('name="budget"'));
  assert.ok(html.includes('name="products"'));
  assert.ok(html.includes('name="uses"'));
  assert.ok(html.includes('AI 스무고개 카드'));
  assert.ok(html.includes('https://www.genrank.com/ko-kr/q/beauty-skincare-best-general-4'));
  assert.ok(html.includes('출처: GenRank.com'));
  assert.ok(html.includes('측정 주 <strong>2026-12-20(일)</strong>'));
  assert.ok(html.includes('<link rel="canonical" href="https://example.test/"'));
  assert.ok(html.includes('og:image" content="https://example.test/og/home.png'));
  assert.ok(html.includes('application/json" id="interviewData"'));
  assert.ok(html.includes('<title>AI 스무고개 — 화장품 추천 전, AI가 먼저 묻는 질문부터 답해 둡니다</title>'));
});

await test('홈: 질문 8개의 /q/ 링크와 AI 6곳의 /ai/ 링크, 카테고리 4개 링크', async () => {
  const html = await (await handlePageRequest(req('/'), demoEnv)).text();
  for (const g of GALLERY) assert.ok(html.includes(`/q/${g.slug}`), `missing /q/${g.slug}`);
  for (const s of modelSlugList()) assert.ok(html.includes(`/ai/${s}`), `missing /ai/${s}`);
  for (const c of CATEGORIES) assert.ok(html.includes(`/c/${c.key}`), `missing /c/${c.key}`);
});

await test('홈: 라이브 모드(안내 없음)에는 숨김 로딩·미리보기 문구가 없다', async () => {
  setFetch(async (url) => {
    if (url.includes('/runs')) return new Response(JSON.stringify({ runs: [{ week_start: '2026-12-20', status: 'completed' }] }), { status: 200 });
    throw new Error('unexpected');
  });
  try {
    const html = await (await handlePageRequest(req('/'), liveEnv)).text();
    assert.equal(html.includes('미리보기'), false);
    assert.equal(html.includes('계산 중'), false);
    assert.equal(html.includes('불러오는 중'), false);
    assert.equal(html.includes('불러오지 못'), false);
    assert.ok(html.includes('48개'));
  } finally {
    restoreFetch();
  }
});

await test('/q/<slug>: 200 · 되묻은 수 · 실제 문장 · GenRank.com 원본 링크 · canonical · og', async () => {
  const res = await handlePageRequest(req('/q/beauty-mens-best-general'), demoEnv);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.ok(html.includes('“남자 화장품 브랜드 순위 알려줘”'));
  assert.ok(html.includes('6개'));
  assert.ok(html.includes('2개'));
  assert.ok(html.includes('알려주시면'));
  assert.ok(html.includes('https://www.genrank.com/ko-kr/q/beauty-mens-best-general'));
  assert.ok(html.includes('canonical" href="https://example.test/q/beauty-mens-best-general"'));
  assert.ok(html.includes('/og/q-beauty-mens-best-general.png'));
  assert.ok(html.includes('이 질문으로 스무고개 만들기'));
  assert.ok(html.includes('측정 주'));
  assert.ok(html.includes('출처: GenRank.com'));
});

await test('/q/<slug>: 스킨케어 질문은 카테고리 링크도 단다', async () => {
  const html = await (await handlePageRequest(req('/q/skincare-products-sensitive-skin-ko'), demoEnv)).text();
  assert.ok(html.includes('/c/products-beauty-skincare'));
  assert.ok(html.includes('https://www.genrank.com/ko-kr/c/products-beauty-skincare'));
});

await test('/ai/<slug>: 200 · 8번 중 8번 · 0/8 안내 · canonical · og', async () => {
  const a = await handlePageRequest(req('/ai/claude-haiku-5-5'), demoEnv);
  assert.equal(a.status, 200);
  const htmlA = await a.text();
  assert.ok(htmlA.includes('Claude Haiku 5.5'));
  assert.ok(htmlA.includes('8번 중 8번'));
  assert.ok(htmlA.includes('/og/ai-claude-haiku-5-5.png'));
  assert.ok(htmlA.includes('출처: GenRank.com'));

  const b = await handlePageRequest(req('/ai/naver-ai-briefing'), demoEnv);
  assert.equal(b.status, 200);
  const htmlB = await b.text();
  assert.ok(htmlB.includes('8번 중 0번'));
  assert.ok(htmlB.includes('되묻지 않고'));
});

await test('/c/<key>: 200 · 질문 목록 · GenRank.com 카테고리 링크 · og', async () => {
  const res = await handlePageRequest(req('/c/products-beauty-skincare'), demoEnv);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.ok(html.includes('스킨케어'));
  assert.ok(html.includes('질문 5개'));
  assert.ok(html.includes('19개(63.3%)'));
  assert.ok(html.includes('https://www.genrank.com/ko-kr/c/products-beauty-skincare'));
  assert.ok(html.includes('/og/c-products-beauty-skincare.png'));
});

await test('없는 질문 · AI · 카테고리 · 경로 → 404 + noindex', async () => {
  for (const p of ['/q/nope', '/ai/nope', '/c/nope', '/nope']) {
    const res = await handlePageRequest(req(p), demoEnv);
    assert.equal(res.status, 404, p);
    const html = await res.text();
    assert.ok(html.includes('noindex,follow'), p);
  }
});

await test('POST는 405', async () => {
  const res = await handlePageRequest(req('/', { method: 'POST' }), demoEnv);
  assert.equal(res.status, 405);
});

/* ------------------------------------------------------------------ */
console.log('\n[8] 검색 노출 자산 · 디자인 규칙 · 코드 위생');
/* ------------------------------------------------------------------ */

await test('robots.txt — 전체 허용 + sitemap', () => {
  const txt = readFileSync(path.join(root, 'public/robots.txt'), 'utf8');
  assert.ok(txt.includes('Allow: /'));
  assert.equal(/Disallow:\s*\//.test(txt), false);
  assert.ok(txt.includes('sitemap.xml'));
});

await test('sitemap.xml — 홈 + 질문 8 + AI 6 + 카테고리 4 = 19개', () => {
  const xml = readFileSync(path.join(root, 'public/sitemap.xml'), 'utf8');
  assert.equal((xml.match(/<url>/g) || []).length, 19);
  assert.ok(xml.includes('/q/beauty-mens-best-general'));
  assert.ok(xml.includes('/ai/naive') === false);
  assert.ok(xml.includes('/ai/naver-ai-briefing'));
  assert.ok(xml.includes('/c/products-beauty-derma'));
});

await test('페이지별 og 이미지 19장이 있고 1200×630 PNG다', () => {
  const dir = path.join(root, 'public/og');
  const files = readdirSync(dir).filter((f) => f.endsWith('.png'));
  assert.equal(files.length, 19);
  const buf = readFileSync(path.join(dir, 'home.png'));
  assert.equal(buf.slice(1, 4).toString(), 'PNG');
  assert.equal(buf.readUInt32BE(16), 1200);
  assert.equal(buf.readUInt32BE(20), 630);
  for (const g of GALLERY) assert.ok(existsSync(path.join(dir, `q-${g.slug}.png`)), `missing q-${g.slug}.png`);
  for (const s of modelSlugList()) assert.ok(existsSync(path.join(dir, `ai-${s}.png`)), `missing ai-${s}.png`);
  for (const c of CATEGORIES) assert.ok(existsSync(path.join(dir, `c-${c.key}.png`)), `missing c-${c.key}.png`);
});

await test('styles.css — 그라데이션 없음', () => {
  const css = readFileSync(path.join(root, 'public/styles.css'), 'utf8');
  assert.equal(css.includes('gradient('), false);
});

await test('저장소에 API 키·비밀값이 없다', () => {
  const files = ['lib/genrank.mjs', 'lib/interview.mjs', 'lib/pages.mjs', 'lib/snapshot.mjs', 'public/render.mjs', 'public/app.js', 'public/prompt.mjs', 'server.mjs', 'README.md'];
  for (const f of files) {
    const text = readFileSync(path.join(root, f), 'utf8');
    assert.equal(/grk_[A-Za-z0-9]{20,}/.test(text), false, f);
  }
});

await test('스냅샷에는 브랜드 순위·언급 수가 없다 (되묻기 분석만)', () => {
  const text = readFileSync(path.join(root, 'lib/snapshot.mjs'), 'utf8');
  assert.ok(text.includes('followUp'));
  assert.equal(text.includes('mentions'), false);
  assert.equal(text.includes('citations'), false);
});


/* ------------------------------------------------------------------ */
console.log('\n[9] v4.1~v4.2 「AI 스무고개」 — 훅 · 프리셋 · 원본 링크 · 카드 · 주간 변화 · 첫 화면 예시');
/* ------------------------------------------------------------------ */

await test('한 줄 훅: Claude는 8번 다 되물었고, 네이버 AI 브리핑은 0번 되물었습니다', () => {
  assert.equal(headlineHook(summary), 'Claude는 8번 다 되물었고, 네이버 AI 브리핑은 0번 되물었습니다');
  assert.equal(headlineHook({ models: [] }), '');
});

await test('이번 주 1위와 2위 차이: 피부 타입 26회 — 피부 고민 19회와 7회 차', () => {
  const gap = topTopicGap(summary);
  assert.equal(gap.first.key, 'skin_type');
  assert.equal(gap.first.count, 26);
  assert.equal(gap.second.key, 'concern');
  assert.equal(gap.gap, 7);
});

await test('프리셋 3가지 — 선택지·질문이 모두 실제 값이고 완성된 질문이 나온다', () => {
  assert.equal(PRESETS.length, 3);
  const fieldOf = (key) => SHEET_FIELDS.find((f) => f.key === key);
  for (const p of PRESETS) {
    const a = p.answers;
    assert.ok(GALLERY.some((g) => g.slug === a.questionSlug), `${p.key}: questionSlug`);
    assert.ok(fieldOf('skinType').options.some((o) => o.value === a.skinType), `${p.key}: skinType`);
    assert.ok(fieldOf('budget').options.some((o) => o.value === a.budget), `${p.key}: budget`);
    for (const key of ['concerns', 'products', 'uses']) {
      const f = fieldOf(key);
      assert.ok(a[key].length > 0 && a[key].length <= f.max, `${p.key}: ${key} length`);
      for (const v of a[key]) assert.ok(f.options.some((o) => o.value === v), `${p.key}: ${key} ${v}`);
    }
    const q = GALLERY.find((g) => g.slug === a.questionSlug);
    assert.ok(buildPrompt({ ...a, questionText: q.text }).includes(q.text), `${p.key}: prompt`);
  }
  assert.deepEqual(PRESETS.map((p) => p.key), ['sensitive', 'oily', 'gift']);
});

await test('홈: 프리셋 버튼 3개 · 진행 체크칸 6개 · 카드 링크 버튼 · 내 카드 열기', async () => {
  const html = await (await handlePageRequest(req('/'), demoEnv)).text();
  for (let i = 0; i < 3; i += 1) assert.ok(html.includes(`data-preset="${i}"`), `preset ${i}`);
  assert.ok(html.includes('id="sheetProgress"'));
  assert.equal((html.match(/data-tick="/g) || []).length, 6);
  assert.ok(html.includes('class="tick is-on"'), 'default question tick should be on');
  assert.ok(html.includes('id="shareCard"'));
  assert.ok(html.includes('내 스무고개 카드 링크 복사'));
  assert.ok(html.includes('id="viewCard"'));
  assert.ok(html.includes('class="sheet-stamp"'));
  assert.ok(html.includes('field-check'));
});

await test('홈 v4.2: 첫 화면부터 예시 스무고개가 6 / 6칸 · 완성 질문으로 열린다', async () => {
  const html = await (await handlePageRequest(req('/'), demoEnv)).text();
  assert.ok(html.includes('id="sheetExampleNote"'));
  assert.ok(html.includes('예시 카드'));
  assert.ok(html.includes('class="sheet is-complete" id="sheet"'));
  assert.ok(html.includes('>6 / 6칸</span>'));
  assert.ok(html.includes('value="민감성" data-field="skinType" checked'));
  assert.ok(html.includes('value="홍조" data-field="concerns" checked'));
  assert.ok(html.includes('value="세럼·앰플" data-field="products" checked'));
  assert.ok(html.includes('<pre class="prompt-out" id="promptOut" data-empty-text='));
  assert.ok(html.includes('저는 민감성 피부이고, 홍조와 속건조가 고민이에요.'));
  assert.ok(html.includes('예산은 3~5만 원대면 좋겠어요.'));
  assert.ok(html.includes('찾는 제품은 세럼·앰플과 크림이에요.'));
  assert.ok(html.includes('민감성 피부에 좋은 스킨케어 제품은?'));
  assert.equal(html.includes('<pre class="prompt-out is-empty"'), false);
  assert.ok(html.includes('id="promptNoteLink" href="/q/skincare-products-sensitive-skin-ko"'));
});

await test('홈: 이번 주 스무고개 판 — 1위 · 지난 판 대비 · 다음 판 · GenRank.com 원본 카테고리', async () => {
  const html = await (await handlePageRequest(req('/'), demoEnv)).text();
  assert.ok(html.includes('id="weekly"'));
  assert.ok(html.includes('이번 주 스무고개 판'));
  assert.ok(html.includes('이번 주 1위'));
  assert.ok(html.includes('지난 판 대비'));
  assert.ok(html.includes('지난 판 기록이 없어 이번 판부터 비교를 시작합니다'));
  assert.ok(html.includes('다음 판'));
  assert.ok(html.includes('2026-12-27(일) 00:00 KST'));
  assert.ok(html.includes('새 질문이 측정되면 다음 판에 자동으로 더해집니다'));
  for (const c of CATEGORIES) assert.ok(html.includes(genrankCategoryUrl(c.key)), `missing genrank category ${c.key}`);
});

function genrankAnchors(html) {
  return [...html.matchAll(/<a[^>]*data-genrank="1"[^>]*>/g)].map((m) => m[0]);
}

await test('GenRank.com 원본 링크: 모든 페이지에서 target=_blank rel=noopener 인 <a> 로 붙는다', async () => {
  const pages = ['/', '/q/beauty-skincare-best-general-4', '/ai/claude-haiku-5-5', '/c/products-beauty-skincare'];
  for (const p of pages) {
    const html = await (await handlePageRequest(req(p), demoEnv)).text();
    const anchors = genrankAnchors(html);
    assert.ok(anchors.length >= 2, `${p}: ${anchors.length}`);
    for (const a of anchors) {
      assert.ok(a.includes('target="_blank"'), `${p} target`);
      assert.ok(a.includes('rel="noopener"'), `${p} rel`);
      assert.ok(a.includes('href="https://www.genrank.com/'), `${p} href`);
    }
  }
});

await test('홈: 질문 8개 행마다 GenRank.com 원본 질문 링크 · AI 6곳 행마다 GenRank.com 원본 답변 링크', async () => {
  const html = await (await handlePageRequest(req('/'), demoEnv)).text();
  for (const g of GALLERY) {
    assert.ok(html.includes(`href="https://www.genrank.com/ko-kr/q/${g.slug}"`), `missing genrank q ${g.slug}`);
  }
  assert.equal((html.match(/>GenRank\.com 원본 질문 <span/g) || []).length >= 8, true);
  assert.equal((html.match(/>GenRank\.com 원본 답변 <span/g) || []).length >= 6, true);
});

await test('/q/<slug>: 페이지 머리 바로 아래에 큼직한 GenRank.com 원본 버튼 + 표 옆 원문 링크', async () => {
  const html = await (await handlePageRequest(req('/q/beauty-skincare-best-general-4'), demoEnv)).text();
  assert.ok(html.includes('src-btn src-btn-big'));
  assert.ok(html.includes('GenRank.com 원본 질문·AI 답변 보기'));
  assert.ok(html.includes('GenRank.com 스킨케어 카테고리'));
  const ctaAt = html.indexOf('class="src-cta"');
  const topicsAt = html.indexOf('id="topicsTitle"');
  assert.ok(ctaAt > 0 && ctaAt < topicsAt, 'src-cta must sit above the topics block');
  assert.ok(html.includes('이 표의 원문:'));
  assert.ok(html.includes('이 문장의 원문:'));
  assert.ok(genrankAnchors(html).length >= 4);
});

await test('/ai/<slug>: 큼직한 GenRank.com 원본 답변 버튼 + 집계 옆 원문 링크', async () => {
  const a = await (await handlePageRequest(req('/ai/claude-haiku-5-5'), demoEnv)).text();
  assert.ok(a.includes('GenRank.com 원본 답변 보기'));
  assert.ok(a.includes('src-btn-big'));
  assert.ok(a.includes('이 집계의 원문:'));
  assert.ok(genrankAnchors(a).length >= 5);
  const b = await (await handlePageRequest(req('/ai/naver-ai-briefing'), demoEnv)).text();
  assert.ok(b.includes('GenRank.com 원본 답변 보기'), 'zero-follow-up AI still links to its original answers');
});

await test('/c/<key>: 큼직한 GenRank.com 카테고리 원본 버튼 + 질문마다 원본 링크', async () => {
  const html = await (await handlePageRequest(req('/c/products-beauty-skincare'), demoEnv)).text();
  assert.ok(html.includes('GenRank.com 카테고리 원본 보기'));
  assert.ok(html.includes('src-btn-big'));
  assert.ok(html.includes('href="https://www.genrank.com/ko-kr/c/products-beauty-skincare"'));
  assert.ok((html.match(/>GenRank\.com 원본 질문 <span/g) || []).length >= 5);
});

await test('내 스무고개 카드: 주소 인코딩 → 다시 읽으면 같은 답, 완성된 질문이 나온다', () => {
  const answers = {
    questionSlug: 'beauty-skincare-best-general-4',
    skinType: '지성',
    concerns: ['트러블·여드름', '모공·피지'],
    budget: '3~5만 원대',
    products: ['토너', '크림'],
    uses: ['데일리용'],
  };
  const query = encodeCardQuery(answers);
  assert.ok(query.includes('q=beauty-skincare-best-general-4'));
  assert.equal(cardHref(answers), `/card?${query}`);
  const parsed = parseCardAnswers(new URLSearchParams(query));
  assert.equal(parsed.questionSlug, answers.questionSlug);
  assert.equal(parsed.skinType, '지성');
  assert.deepEqual(parsed.concerns, answers.concerns);
  assert.equal(parsed.budget, answers.budget);
  assert.deepEqual(parsed.products, answers.products);
  assert.deepEqual(parsed.uses, answers.uses);
  assert.ok(buildPrompt(parsed).startsWith('저는 지성 피부이고, 트러블·여드름과 모공·피지가 고민이에요.'));
  assert.equal(cardHref({}), '/card');
});

await test('내 스무고개 카드: 모르는 값·스크립트는 버린다 (선택지 화이트리스트)', () => {
  const params = new URLSearchParams();
  params.set('q', '<script>alert(1)</script>');
  params.set('skin', '<b>지성</b>');
  params.set('concern', '홍조,없는고민,홍조');
  params.set('budget', '100억');
  params.set('product', '토너,우주선');
  params.set('use', '선물용,없음');
  const parsed = parseCardAnswers(params);
  assert.equal(parsed.questionSlug, '');
  assert.equal(parsed.skinType, '');
  assert.deepEqual(parsed.concerns, ['홍조']);
  assert.equal(parsed.budget, '');
  assert.deepEqual(parsed.products, ['토너']);
  assert.deepEqual(parsed.uses, ['선물용']);
});

await test('/card?…: 200 · 내 스무고개 카드 SSR · 완성된 질문 · ChatGPT/Claude 링크 · noindex', async () => {
  const q = encodeCardQuery({
    questionSlug: 'skincare-products-sensitive-skin-ko',
    skinType: '민감성',
    concerns: ['홍조'],
    budget: '3~5만 원대',
    products: ['세럼·앰플'],
    uses: ['데일리용'],
  });
  const res = await handlePageRequest(req(`/card?${q}`), demoEnv);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.ok(html.includes('<title>나의 스무고개 카드 | AI 스무고개</title>'));
  assert.ok(html.includes('noindex,follow'));
  assert.ok(html.includes('나의 스무고개 카드'));
  assert.ok(html.includes('민감성'));
  assert.ok(html.includes('홍조'));
  assert.ok(html.includes('“민감성 피부에 좋은 스킨케어 제품은?”'));
  assert.ok(html.includes('id="promptOut"'));
  assert.ok(html.includes('저는 민감성 피부이고, 홍조가 고민이에요.'));
  assert.ok(html.includes('https://chatgpt.com/?q='));
  assert.ok(html.includes('https://claude.ai/new?q='));
  assert.ok(html.includes('id="copyCardLink"'));
  assert.ok(html.includes('href="/q/skincare-products-sensitive-skin-ko"'));
  assert.ok(html.includes('https://www.genrank.com/ko-kr/q/skincare-products-sensitive-skin-ko'));
  assert.ok(html.includes('/card.js'));
  assert.ok(html.includes('6 / 6칸'));
});

await test('/card: 빈 카드도 200 안내 · 스크립트 주입은 HTML 에 남지 않는다', async () => {
  const empty = await handlePageRequest(req('/card'), demoEnv);
  assert.equal(empty.status, 200);
  const emptyHtml = await empty.text();
  assert.ok(emptyHtml.includes('아직 고른 칸이 없어요'));
  assert.equal(emptyHtml.includes('id="promptOut"'), false);

  const evil = await handlePageRequest(req(`/card?q=${encodeURIComponent('<script>alert(1)</script>')}&skin=${encodeURIComponent('"><script>x</script>')}`), demoEnv);
  assert.equal(evil.status, 200);
  const html = await evil.text();
  assert.equal(html.includes('<script>alert(1)</script>'), false);
  assert.equal(html.includes('"><script>x</script>'), false);
});

await test('라이브: 지난 판 비교 — /runs?weeks=4 로 직전 주를 찾고 week= 파라미터로 질문 8개를 다시 부른다', async () => {
  const urls = [];
  setFetch(async (url) => {
    urls.push(url);
    if (url.includes('/runs')) {
      return new Response(JSON.stringify({ runs: [{ week_start: '2026-12-20', status: 'completed' }, { week_start: '2026-12-13', status: 'completed' }] }), { status: 200 });
    }
    if (url.includes('week=2026-12-13')) {
      const slug = decodeURIComponent(url.match(/questions\/([^/]+)\/results/)[1]);
      const raw = rawQuestion(slug);
      raw.week_start = '2026-12-13';
      raw.meta.week_start = '2026-12-13';
      raw.models[0].name = 'Claude Haiku 5.5';
      raw.responses = [
        { model_id: 'anthropic/claude-haiku-5.5', response_text: '추천합니다.\n\n피부 타입과 예산을 알려주시면 더 좁혀서 추천해 드릴게요.' },
        { model_id: 'anthropic/claude-haiku-5.5', response_text: '피부 타입과 예산을 알려주시면 더 좁혀서 추천해 드릴게요.' },
      ];
      return new Response(JSON.stringify(raw), { status: 200 });
    }
    throw new Error(`unexpected ${url}`);
  });
  try {
    const all = await getAllAnalyses(liveEnv);
    assert.equal(all.source, 'snapshot-current');
    assert.ok(all.previous);
    assert.equal(all.previous.week, '2026-12-13');
    assert.equal(all.previous.summary.totals.answers, 16);
    assert.equal(all.previous.summary.totals.followUps, 16);
    assert.equal(all.previous.summary.topics[0].key, 'skin_type');
    assert.equal(urls.filter((u) => u.includes('/runs') && u.includes('weeks=4')).length >= 1, true);
    assert.equal(urls.filter((u) => u.includes('week=2026-12-13')).length, 8);

    const html = await (await handlePageRequest(req('/'), liveEnv)).text();
    assert.ok(html.includes('지난 판(2026-12-13(일)) 1위'));
    assert.ok(html.includes('이번 판도 1위'));
    assert.ok(html.includes('전체 되묻기 100% → 58.3%'));
    assert.equal(html.includes('지난 판 기록이 없어'), false);

    const qHtml = await (await handlePageRequest(req('/q/beauty-skincare-best-general-4'), liveEnv)).text();
    assert.ok(qHtml.includes('지난 판(2026-12-13(일))에는 6곳 중'));
  } finally {
    restoreFetch();
  }
});

await test('라이브: 지난 주가 없으면(새 주차 첫 판) previous 는 null 이고 화면은 첫 기록 문구', async () => {
  setFetch(async (url) => {
    if (url.includes('/runs')) return new Response(JSON.stringify({ runs: [{ week_start: '2026-12-20', status: 'completed' }] }), { status: 200 });
    throw new Error('no question calls expected');
  });
  try {
    const all = await getAllAnalyses(liveEnv);
    assert.equal(all.previous, null);
  } finally {
    restoreFetch();
  }
});

await test('디자인: 스무고개 카드 체크칸 스타일 · 그라데이션 없음 · 이모지 없음', async () => {
  const css = readFileSync(path.join(root, 'public/styles.css'), 'utf8');
  assert.ok(css.includes('.field-check'));
  assert.ok(css.includes('.tick'));
  assert.ok(css.includes('.sheet-stamp'));
  assert.ok(css.includes('.preset'));
  assert.ok(css.includes('.weekly'));
  assert.equal(css.includes('gradient('), false);
  for (const p of ['/', '/q/beauty-mens-best-general', '/ai/naver-ai-briefing', '/c/products-beauty-derma']) {
    const html = await (await handlePageRequest(req(p), demoEnv)).text();
    assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(html), false, `emoji in ${p}`);
  }
});

await test('README v4.2: 8KB 이하 · 최상단 30줄에 요약·라이브·실행·API·테스트·UI 구조', () => {
  const readme = readFileSync(path.join(root, 'README.md'), 'utf8');
  const bytes = Buffer.byteLength(readme, 'utf8');
  assert.ok(bytes <= 8 * 1024, `README ${bytes} bytes > 8KB`);
  assert.ok(readme.includes('AI 스무고개'));
  assert.ok(readme.includes('docs/screenshots/'));
  assert.ok(readme.includes('/card'));
  assert.ok(readme.includes('GenRank.com 원본'));
  const top = readme.split('\n').slice(0, 30).join('\n');
  for (const needle of ['https://genrank-six-panel.pages.dev', 'node server.mjs', 'node scripts/test.mjs', '/api/status', '/questions/{slug}/results', 'UI 구조', '첫 화면 기본값']) {
    assert.ok(top.includes(needle), `README top 30 lines missing: ${needle}`);
  }
});

await test('docs/screenshots: 모바일(390)·데스크톱(1280) 실제 스크린샷이 커밋되어 있다', () => {
  const dir = path.join(root, 'docs/screenshots');
  assert.ok(existsSync(dir), 'docs/screenshots missing');
  const files = readdirSync(dir).filter((f) => f.endsWith('.png'));
  assert.ok(files.length >= 6, `only ${files.length} screenshots`);
  for (const name of ['home-desktop-top.png', 'home-mobile-top.png', 'home-mobile-sheet.png', 'q-desktop-top.png', 'ai-mobile-top.png', 'card-mobile-top.png', 'weekly-desktop.png']) {
    assert.ok(files.includes(name), `missing ${name}`);
  }
  for (const f of files) {
    const buf = readFileSync(path.join(dir, f));
    assert.equal(buf.slice(1, 4).toString(), 'PNG', f);
  }
});

console.log(`\n결과: ${pass}개 통과 · ${fail}개 실패`);
process.exit(fail ? 1 : 0);
