/**
 * AI 편향 영수증 — 자체 점검 스크립트
 * 실행: node scripts/test.mjs
 *
 * 1) 영수증 계산(질문·카테고리·브랜드)이 GenRank.com API 응답에서 맞는 숫자·비율·순위 변동을 만드는지
 * 2) 스냅샷(DEMO) 모드에서 / · /q/… · /c/… · /b/… SSR 첫 HTML이 실제 데이터·GenRank 링크·고유 og:image를 담는지
 * 3) 라이브 경로(가짜 fetch)에서 GenRank.com API를 올바른 경로·헤더로 부르고, 실패하면 스냅샷 폴백/안내를 내는지
 * 4) /api/* 핸들러 · 캐시/ETag(304)·429 · 정적 SEO 자산 · README · 스크린샷
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  MemoryCache,
  UpstreamError,
  createGenRankClient,
  demoStatus,
  getBrandReceipt,
  getCategoryReceipt,
  getQuestionReceipt,
  handleApiRequest,
  isDemoMode,
  pickFlagshipCategory,
  resetSharedClient,
} from '../lib/genrank.mjs';
import {
  CATEGORIES,
  addDaysIso,
  computeBrandReceipt,
  computeCategoryReceipt,
  computeQuestionReceipt,
  nextEditionInfo,
  receiptNumber,
  weekLabel,
} from '../lib/receipt.mjs';
import { OG_PAGES, ogImageFor } from '../lib/og.mjs';
import { handlePageRequest } from '../lib/pages.mjs';
import { DEMO_DATA, DEMO_WEEK_START } from '../lib/demo-data.mjs';
import { questionFindings, shortModel } from '../public/render.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');

const read = (rel) => readFile(path.join(ROOT, rel), 'utf8');
const envDemo = {}; // 키 없음 → DEMO(스냅샷) 모드
const envLive = { GENRANK_API_KEY: 'grk_test_key' };

/* ------------------------------------------------------------------ */
/* 가짜 GenRank.com API 응답 (실제 스키마 형태)                         */
/* ------------------------------------------------------------------ */

function qRaw() {
  return {
    meta: { api_version: 'v2', language: 'ko', methodology_version: '7.2', week_start: '2026-12-20' },
    question: { slug: 'test-question', text: '테스트 질문 추천해 줘', status: 'active', intent: 'best', categories: ['products-beauty-skincare'] },
    week_start: '2026-12-20',
    methodology_version: '7.2',
    models: [
      { model_id: 'm/gpt', name: 'GPT-6 Luna', provider: 'openai', weight: 0.25, web_search: true, collection: 'api' },
      { model_id: 'm/naver', name: 'Naver AI Briefing', provider: 'naver', weight: 0.23, web_search: true, collection: 'serp' },
      { model_id: 'm/claude', name: 'Claude Haiku 5.5', provider: 'anthropic', weight: 0.19, web_search: true, collection: 'api' },
      { model_id: 'm/gemini', name: 'Gemini 3.5 Flash-Lite', provider: 'google', weight: 0.16, web_search: true, collection: 'api' },
      { model_id: 'm/google', name: 'Google AI Overviews', provider: 'google', weight: 0.09, web_search: true, collection: 'serp' },
      { model_id: 'm/tab', name: 'Naver AI Tab', provider: 'naver', weight: 0.08, web_search: true, collection: 'serp' },
    ],
    responses: [
      {
        model_id: 'm/gpt',
        status: 'ok',
        entities: [{ id: 'e1', slug: 'brand-a', name: '브랜드A', rank: 1 }, { id: 'e2', slug: 'brand-b', name: '브랜드B', rank: 2 }],
        citations: [{ url: 'https://a.com/1', domain: 'a.com' }, { url: 'https://a.com/2', domain: 'a.com' }, { url: 'https://shop.com/x', domain: 'shop.com' }],
      },
      {
        model_id: 'm/naver',
        status: 'ok',
        entities: [{ id: 'e1', slug: 'brand-a', name: '브랜드A', rank: 1 }],
        citations: [{ url: 'https://blog.naver.com/1', domain: 'blog.naver.com' }, { url: 'https://blog.naver.com/2', domain: 'blog.naver.com' }],
      },
      {
        model_id: 'm/claude',
        status: 'ok',
        entities: [{ id: 'e2', slug: 'brand-b', name: '브랜드B', rank: 1 }],
        citations: [{ url: 'https://wiki.org/b', domain: 'wiki.org' }],
      },
      {
        model_id: 'm/gemini',
        status: 'ok',
        entities: [{ id: 'e1', slug: 'brand-a', name: '브랜드A', rank: 1 }],
        citations: [{ url: 'https://blog.naver.com/3', domain: 'blog.naver.com' }, { url: 'https://hwahae.co.kr/r', domain: 'hwahae.co.kr' }],
      },
      { model_id: 'm/google', status: 'ok', entities: [], citations: [] },
      {
        model_id: 'm/tab',
        status: 'ok',
        entities: [{ id: 'e3', slug: 'brand-c', name: '브랜드C', rank: 1 }],
        citations: [{ url: 'https://p.shopping.naver.com/1', domain: 'product.shopping.naver.com' }, { url: 'https://p.shopping.naver.com/2', domain: 'product.shopping.naver.com' }, { url: 'https://p.shopping.naver.com/3', domain: 'product.shopping.naver.com' }],
      },
    ],
    cells_4w: {
      from_week: '2026-11-29',
      to_week: '2026-12-20',
      cells: [
        { entity_id: 'e1', model_id: 'm/gpt', trials: 4, mentions: 4 },
        { entity_id: 'e1', model_id: 'm/naver', trials: 4, mentions: 3 },
        { entity_id: 'e1', model_id: 'm/claude', trials: 4, mentions: 0 },
        { entity_id: 'e1', model_id: 'm/gemini', trials: 4, mentions: 2 },
        { entity_id: 'e1', model_id: 'm/google', trials: 4, mentions: 1 },
        { entity_id: 'e1', model_id: 'm/tab', trials: 4, mentions: 0 },
        // 패널에 없는 모델(관찰용)은 4주 합계에서 빼야 함
        { entity_id: 'e1', model_id: 'x/bing', trials: 4, mentions: 4 },
        { entity_id: 'e2', model_id: 'm/gpt', trials: 4, mentions: 2 },
        { entity_id: 'e2', model_id: 'm/claude', trials: 4, mentions: 4 },
        { entity_id: 'e2', model_id: 'm/gemini', trials: 4, mentions: 1 },
      ],
    },
    entities: [
      { id: 'e1', slug: 'brand-a', name: '브랜드A' },
      { id: 'e2', slug: 'brand-b', name: '브랜드B' },
      { id: 'e3', slug: 'brand-c', name: '브랜드C' },
    ],
  };
}

function matrixRaw() {
  const s = [
    { model_id: 'm/gpt', name: 'GPT-6 Luna', role: 'scored', weight: 25 },
    { model_id: 'm/naver', name: 'Naver AI Briefing', role: 'scored', weight: 23 },
    { model_id: 'm/claude', name: 'Claude Haiku 5.5', role: 'scored', weight: 19 },
    { model_id: 'm/gemini', name: 'Gemini 3.5 Flash-Lite', role: 'scored', weight: 16 },
    { model_id: 'm/google', name: 'Google AI Overviews', role: 'scored', weight: 9 },
    { model_id: 'm/tab', name: 'Naver AI Tab', role: 'scored', weight: 8 },
  ];
  const row = (rank, slug, name, cells) => ({
    id: `id-${slug}`,
    slug,
    name,
    rank,
    pinned: false,
    cells: cells.map((m, i) => ({ model_id: s[i].model_id, trials: 20, mentions: m })),
    total: { trials: 120, mentions: cells.reduce((a, b) => a + b, 0) },
  });
  return {
    meta: { api_version: 'v2', language: 'ko', methodology_version: '7.2', week_start: '2026-12-20' },
    category: { key: 'products-beauty-skincare', name_ko: '스킨케어', name_en: 'Skincare', level: 3 },
    window: { from_week: '2026-11-29', to_week: '2026-12-20' },
    surfaces: s,
    rows: [
      row(1, 'brand-a', '브랜드A', [10, 6, 5, 8, 7, 2]),
      row(2, 'brand-b', '브랜드B', [6, 7, 1, 8, 7, 1]),
      row(3, 'brand-c', '브랜드C', [8, 7, 4, 8, 6, 1]),
      row(4, 'brand-d', '브랜드D', [4, 4, 6, 6, 2, 6]),
      row(5, 'brand-e', '브랜드E', [3, 3, 6, 5, 2, 6]),
      row(6, 'brand-f', '브랜드F', [4, 3, 1, 6, 2, 7]),
      row(9, 'brand-lrp', 'La Roche-Posay', [0, 3, 9, 0, 2, 5]),
      row(14, 'brand-m', 'Mediheal', [0, 0, 7, 4, 0, 0]),
    ],
  };
}

function citationsRaw() {
  return {
    week_start: '2026-12-20',
    answers: [
      { model_id: 'm/gpt', asked: 5, answers: 5, cited_answers: 5 },
      { model_id: 'm/tab', asked: 5, answers: 5, cited_answers: 5 },
    ],
    types: [
      { type: 'shopping', by_model: [{ model_id: 'm/gpt', responses: 1, answers: 5 }, { model_id: 'm/tab', responses: 5, answers: 5 }] },
      { type: 'portal', by_model: [{ model_id: 'm/gpt', responses: 0, answers: 5 }, { model_id: 'm/tab', responses: 0, answers: 5 }] },
      { type: 'public', by_model: [{ model_id: 'm/gpt', responses: 0, answers: 5 }, { model_id: 'm/tab', responses: 0, answers: 5 }] },
      { type: 'media', by_model: [{ model_id: 'm/gpt', responses: 2, answers: 5 }, { model_id: 'm/tab', responses: 0, answers: 5 }] },
    ],
    domains: [
      { domain: 'product.shopping.naver.com', type: 'shopping', responses: 5, questions: 5, models: 1, by_model: [{ model_id: 'm/gpt', responses: 0 }, { model_id: 'm/tab', responses: 5 }], urls: [{ url: 'https://p.shopping.naver.com/1', title: 't', responses: 2 }] },
      { domain: 'blog.naver.com', type: 'portal', responses: 3, questions: 2, models: 1, by_model: [{ model_id: 'm/gpt', responses: 0 }, { model_id: 'm/tab', responses: 3 }], urls: [] },
    ],
  };
}

function rankingsRaw({ weekStart, prevWeek, rows }) {
  return {
    category: { key: 'products-beauty-skincare', name_ko: '스킨케어' },
    week_start: weekStart,
    previous_week: prevWeek,
    total: 285,
    rankings: rows.map(([rank, slug, name, previous_rank]) => ({ id: `id-${slug}`, slug, name, rank, score: 1, previous_rank })),
  };
}

function overviewRaw() {
  return {
    meta: { week_start: '2026-12-20', methodology_version: '7.2' },
    entity: { id: 'e1', slug: 'brand-a', name: '브랜드A', website: 'brand-a.com' },
    categories: [{ key: 'products-beauty-skincare', name_ko: '스킨케어', rank: 1, total: 285, score: 100, mentions_4w: 38, questions: 5 }],
    sources: [{ domain: 'hwahae.co.kr', type: 'directory', answers: 29, questions: 5 }, { domain: 'blog.naver.com', type: 'portal', answers: 22, questions: 5 }],
    questions: [
      {
        slug: 'q-1',
        text: '테스트 질문 1',
        inclusion_rate_4w: 0.9,
        mean_rank: 1.2,
        models: [
          { model_id: 'm/gpt', trials: 4, mentions: 4 },
          { model_id: 'm/claude', trials: 4, mentions: 0 },
          { model_id: 'x/other', trials: 4, mentions: 4 },
        ],
      },
    ],
    co_mentions: [{ id: 'e2', slug: 'brand-b', name: '브랜드B', answers: 50 }],
    trend: [{ category: { key: 'products-beauty-skincare' }, points: [{ week_start: '2026-12-13', rank: 2 }, { week_start: '2026-12-20', rank: 1 }] }],
  };
}

/* ------------------------------------------------------------------ */
/* 1. 영수증 계산                                                       */
/* ------------------------------------------------------------------ */

test('질문 영수증: AI별 1등·인용 쏠림·도메인 겹침·4주 합계(패널 6곳만)를 계산한다', () => {
  const rec = computeQuestionReceipt(qRaw());
  assert.equal(rec.type, 'question');
  assert.equal(rec.week, '2026-12-20');
  assert.equal(rec.answers.length, 6);
  // AI 6곳이 1등으로 꼽은 곳: 브랜드A 3곳(GPT·네이버 브리핑·Gemini), 브랜드B 1곳(Claude), 브랜드C 1곳(네이버 AI탭). Google AI 개요는 지목 없음
  assert.equal(rec.distinctFirst, 3);
  assert.equal(rec.firstVotes[0].name, '브랜드A');
  assert.equal(rec.firstVotes[0].count, 3);
  assert.deepEqual(rec.firstVotes.map((v) => v.count).sort(), [1, 1, 3]);
  // 인용: 총 3+2+1+2+0+3 = 11건, 도메인 a.com·shop.com·blog.naver.com·wiki.org·hwahae.co.kr·product.shopping.naver.com = 6곳
  assert.equal(rec.citations.total, 11);
  assert.equal(rec.citations.distinctDomains, 6);
  // 두 곳 이상 함께 인용: blog.naver.com (네이버 브리핑·Gemini)
  assert.equal(rec.citations.sharedCount, 1);
  assert.equal(rec.citations.shared[0].domain, 'blog.naver.com');
  // 쏠림: 네이버 AI탭 3/3(100%), GPT 2/3(66.7%), 네이버 브리핑 2/2(100%)
  assert.equal(rec.citations.sinks[0].share, 100);
  assert.ok(rec.citations.sinks.some((s) => s.modelName === 'GPT-6 Luna' && s.domain === 'a.com' && s.count === 2));
  // 4주: 패널에 없는 x/bing 4회는 빼고 브랜드A = 4+3+0+2+1+0 = 10회
  const a4 = rec.fourWeek.entities.find((e) => e.name === '브랜드A');
  assert.equal(a4.total, 10);
  assert.equal(rec.fourWeek.maxPerModel, 4);
  assert.equal(rec.fourWeek.entityCount, 2);
  // 영수증 번호 형식: GR-<월일>-<코드>-<해시>
  assert.match(rec.receiptNo, /^GR-1220-[0-9A-F]{4}-[0-9A-F]{4}$/);
  // 같은 입력이면 같은 번호, 숫자가 바뀌면 번호도 바뀐다
  assert.equal(computeQuestionReceipt(qRaw()).receiptNo, rec.receiptNo);
  const changed = qRaw();
  changed.cells_4w.cells[0].mentions = 1;
  assert.notEqual(computeQuestionReceipt(changed).receiptNo, rec.receiptNo);
});

test('질문 영수증: 만장일치(6곳 모두 같은 1등)일 때 unanimous=true, distinctFirst=1', () => {
  const raw = qRaw();
  for (const r of raw.responses) r.entities = [{ id: 'e1', slug: 'brand-a', name: '브랜드A', rank: 1 }];
  const rec = computeQuestionReceipt(raw);
  assert.equal(rec.distinctFirst, 1);
  assert.equal(rec.unanimous, true);
  assert.equal(rec.firstVotes[0].count, 6);
  const f = questionFindings(rec);
  assert.match(f[0].title, /6곳 모두/);
});

test('카테고리 영수증: AI별 1등 반전·한 AI 쏠림·인용 유형·순위 변동·Top 50 입출을 계산한다', () => {
  const w51 = rankingsRaw({
    weekStart: '2026-12-13',
    prevWeek: '2026-12-06',
    rows: [
      [1, 'brand-a', '브랜드A', 1],
      [2, 'brand-b', '브랜드B', 2],
      [3, 'brand-c', '브랜드C', 3],
      [4, 'brand-d', '브랜드D', 4],
      [5, 'brand-gone', '떠난브랜드', 6],
    ],
  });
  const w52 = rankingsRaw({
    weekStart: '2026-12-20',
    prevWeek: '2026-12-13',
    rows: [
      [1, 'brand-a', '브랜드A', 1],
      [2, 'brand-b', '브랜드B', 4],
      [3, 'brand-c', '브랜드C', 3],
      [4, 'brand-d', '브랜드D', 2],
      [5, 'brand-new', '새브랜드', null],
    ],
  });
  const rec = computeCategoryReceipt({ matrix: matrixRaw(), citations: citationsRaw(), rankings: w52, prevRankings: w51 });
  assert.equal(rec.type, 'category');
  assert.equal(rec.totalTrials, 120);
  // 표: 브랜드A 10+6+5+8+7+2=38, 브랜드B 30, 브랜드C 34
  assert.equal(rec.leaders[0].name, '브랜드A');
  assert.equal(rec.leaders[0].mentions, 38);
  assert.equal(rec.leaders[0].share, 31.7);
  // AI별 1등: Claude=La Roche-Posay(9, 전체 9위 → 반전), 네이버 AI탭=브랜드F(7, 6위 → 반전), 나머지 브랜드A
  const claude = rec.surfaceChampions.find((c) => c.modelName === 'Claude Haiku 5.5');
  assert.equal(claude.brandName, 'La Roche-Posay');
  assert.equal(claude.upset, true);
  const gpt = rec.surfaceChampions.find((c) => c.modelName === 'GPT-6 Luna');
  assert.equal(gpt.brandName, '브랜드A');
  assert.equal(gpt.upset, false);
  // 편식: Mediheal 7/11(63.6%) Claude, La Roche-Posay 9/19(47.4%) Claude — 45% 이상 & 8표 이상만
  assert.ok(rec.monoBrands.some((b) => b.name === 'Mediheal' && b.favoriteModel === 'Claude Haiku 5.5' && b.share === 63.6));
  assert.ok(rec.monoBrands.every((b) => b.share >= 45 && b.total >= 8));
  // 인용: 답변 10개, 인용 있는 답변 10개, 유형 응답 합 8건 (shopping 6, media 2)
  assert.equal(rec.citations.citedTotal, 10);
  const shopping = rec.citations.types.find((t) => t.type === 'shopping');
  assert.equal(shopping.responses, 6);
  assert.equal(shopping.share, 75);
  assert.equal(rec.citations.types.find((t) => t.type === 'public').responses, 0);
  // 인용 도메인 비율: product.shopping.naver.com 5/10 = 50%
  assert.equal(rec.citations.domains[0].domain, 'product.shopping.naver.com');
  assert.equal(rec.citations.domains[0].share, 50);
  // AI별 인용: 네이버 AI탭은 5개 답변 중 5개에서 product.shopping.naver.com
  const tab = rec.citations.byModel.find((b) => b.name === 'Naver AI Tab');
  assert.equal(tab.topDomain.domain, 'product.shopping.naver.com');
  assert.equal(tab.topDomain.responses, 5);
  // 순위 변동: 상승 브랜드B ▲2 (4→2), 하락 브랜드D ▼2 (2→4) / 새로 들어온 곳: 새브랜드, 나간 곳: 떠난브랜드
  assert.equal(rec.movers.gainers[0].name, '브랜드B');
  assert.equal(rec.movers.gainers[0].delta, 2);
  assert.equal(rec.movers.losers[0].name, '브랜드D');
  assert.equal(rec.movers.losers[0].delta, -2);
  assert.deepEqual(rec.movers.entrants.map((e) => e.name), ['새브랜드']);
  assert.deepEqual(rec.movers.dropouts.map((d) => [d.name, d.previousRank]), [['떠난브랜드', 5]]);
});

test('카테고리 영수증: 인용·순위 데이터가 없으면 그 부분만 비우고 나머지를 계산한다', () => {
  const rec = computeCategoryReceipt({ matrix: matrixRaw(), citations: null, rankings: null, prevRankings: null });
  assert.equal(rec.citations, null);
  assert.equal(rec.movers, null);
  assert.equal(rec.rows.length, 8);
  assert.match(rec.receiptNo, /^GR-1220-/);
});

test('카테고리 영수증: matrix가 비어 있으면 던지지 않고 빈 결과를 돌려준다(페이지에서는 404로 처리)', () => {
  const rec = computeCategoryReceipt({ matrix: { category: { key: 'x' }, surfaces: [], rows: [] }, citations: null, rankings: null });
  assert.equal(rec.rows.length, 0);
  assert.equal(rec.leaders.length, 0);
});

test('브랜드 영수증: 등장 횟수·0표 AI·질문별 편차·추이를 계산한다', () => {
  const rec = computeBrandReceipt({ overview: overviewRaw(), matrix: matrixRaw(), categoryKey: 'products-beauty-skincare' });
  assert.equal(rec.type, 'brand');
  assert.equal(rec.rank, 1);
  assert.equal(rec.mentions, 38);
  assert.equal(rec.share, 31.7);
  assert.deepEqual(rec.zeroOn, []);
  // 질문별 편차: GPT 4/4 vs Claude 0/4 → 100%p, 패널 밖 x/other는 빼고 센다
  assert.equal(rec.questions[0].models.length, 2);
  assert.equal(rec.questions[0].spreadPct, 100);
  assert.equal(rec.questions[0].bestModel.name, 'GPT-6 Luna');
  // 4주 추이: 2위 → 1위 = +1
  assert.equal(rec.trend.change, 1);
  assert.equal(rec.sources[0].domain, 'hwahae.co.kr');
});

test('날짜 도우미: 주간 라벨·다음 에디션(D-day)·날짜 더하기', () => {
  assert.equal(weekLabel('2026-12-20'), '2026-12-20(일)');
  assert.equal(addDaysIso('2026-12-20', 7), '2026-12-27');
  const ne = nextEditionInfo('2026-12-20', new Date('2026-12-23T05:00:00Z')); // 2026-12-23 14:00 KST
  assert.equal(ne.iso, '2026-12-27');
  assert.equal(ne.daysLeft, 4);
  assert.equal(receiptNumber({ weekStart: '2026-12-20', identity: 'q:x', seed: '1' }), receiptNumber({ weekStart: '2026-12-20', identity: 'q:x', seed: '1' }));
});

test('짧은 AI 이름: 화면 표기용 짧은 이름이 모든 패널 모델에 있다', () => {
  assert.equal(shortModel('GPT-6 Luna'), 'GPT-6');
  assert.equal(shortModel('Naver AI Briefing'), '네이버 AI 브리핑');
  assert.equal(shortModel('Claude Haiku 5.5'), 'Claude');
  assert.equal(shortModel('Gemini 3.5 Flash-Lite'), 'Gemini');
  assert.equal(shortModel('Google AI Overviews'), 'Google AI 개요');
  assert.equal(shortModel('Naver AI Tab'), '네이버 AI탭');
});

/* ------------------------------------------------------------------ */
/* 2. DEMO 스냅샷 + SSR 첫 HTML                                         */
/* ------------------------------------------------------------------ */

test('스냅샷(DEMO): 질문 8 · 카테고리 3 · 브랜드 8개가 2026-12-20 주 데이터로 들어 있다', () => {
  assert.equal(DEMO_WEEK_START, '2026-12-20');
  assert.equal(Object.keys(DEMO_DATA.questions).length, 8);
  assert.equal(Object.keys(DEMO_DATA.categories).length, 3);
  assert.equal(Object.keys(DEMO_DATA.brands).length, 8);
  for (const rec of Object.values(DEMO_DATA.questions)) {
    assert.equal(rec.week, '2026-12-20');
    assert.ok(rec.receiptNo.startsWith('GR-1220-'));
    assert.equal(rec.answers.length, 6);
  }
  // 남자 화장품 질문: 6곳이 6곳 모두 다른 1등
  assert.equal(DEMO_DATA.questions['beauty-mens-best-general'].distinctFirst, 6);
  // 스킨케어: Claude 1등은 전체 9위 La Roche-Posay(반전)
  const sk = DEMO_DATA.categories['products-beauty-skincare'];
  const cl = sk.surfaceChampions.find((c) => c.modelName === 'Claude Haiku 5.5');
  assert.equal(cl.brandName, 'La Roche-Posay');
  assert.equal(cl.upset, true);
});

test('SSR 홈(/): 첫 HTML에 이번 주 실제 영수증(질문·발견·1등·인용·GenRank 링크·og:image)이 들어간다', async () => {
  const res = await handlePageRequest(new Request('http://localhost/'), envDemo);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /<title>AI 편향 영수증/);
  assert.match(html, /rel="canonical" href="http:\/\/localhost\/"/);
  assert.match(html, /property="og:image" content="http:\/\/localhost\/og\/home\.png"/);
  assert.match(html, /AI가 쓴/); // h1
  assert.match(html, /기초 화장품 브랜드 추천해 줘/);
  assert.match(html, /영수증 번호/);
  assert.match(html, /GR-1220-09CA-F298/);
  assert.match(html, /이 영수증에서만 보이는 것/);
  assert.match(html, /6곳이 1등으로 꼽은 곳/);
  assert.match(html, /Aestura/);
  assert.match(html, /한 줄 반박 질문/);
  assert.match(html, /https:\/\/www\.genrank\.com\/ko-kr\/q\/beauty-skincare-best-general-4/);
  assert.match(html, /https:\/\/www\.genrank\.com\/ko-kr\/c\/products-beauty-skincare/);
  assert.match(html, /https:\/\/www\.genrank\.com\/ko-kr\/e\/aestura-2/);
  assert.match(html, /출처: GenRank\.com/);
  assert.match(html, /측정 주/);
  // 링크된 질문 8개 칩 + 카테고리 3개
  for (const slug of Object.keys(DEMO_DATA.questions)) assert.ok(html.includes(`/q/${slug}`), slug);
  for (const c of CATEGORIES) assert.ok(html.includes(`/c/${c.key}`), c.key);
  // 숨겨 둔 자리표시 문구(로딩·계산중·실패) 없음 — 스냅샷 모드 안내만 표시
  assert.doesNotMatch(html, /불러오는 중|계산 중|계산중|불러오지 못/);
  assert.match(html, /미리보기 스냅샷/);
});

test('SSR 질문(/q/<slug>): 8개 질문 페이지 모두 200 · 고유 제목·설명·canonical·og:image · 첫 HTML에 수치', async () => {
  const ogSet = new Set();
  for (const slug of Object.keys(DEMO_DATA.questions)) {
    const res = await handlePageRequest(new Request(`http://localhost/q/${slug}`), envDemo);
    assert.equal(res.status, 200, slug);
    const html = await res.text();
    const rec = DEMO_DATA.questions[slug];
    assert.match(html, /<title>[^<]*AI 편향 영수증/);
    assert.match(html, new RegExp(`rel="canonical" href="http://localhost/q/${slug}"`));
    assert.match(html, new RegExp(`property="og:image" content="http://localhost${ogImageFor('q', slug).replace(/\//g, '\\/')}"`));
    ogSet.add(ogImageFor('q', slug));
    assert.ok(html.includes(rec.question.text), slug);
    assert.ok(html.includes(rec.receiptNo), slug);
    assert.ok(html.includes('https://www.genrank.com/ko-kr/q/'), slug);
    assert.ok(html.includes('https://www.genrank.com/ko-kr/c/'), slug);
    assert.ok(html.includes('한 줄 반박 질문'));
    assert.doesNotMatch(html, /불러오는 중|계산 중|불러오지 못/);
  }
  assert.equal(ogSet.size, 8, '질문 8개 og:image가 서로 달라야 함');
});

test('SSR 카테고리(/c/<key>): 3개 카테고리 모두 200 · 발견·순위·인용·순위변동·GenRank 링크', async () => {
  for (const c of CATEGORIES) {
    const res = await handlePageRequest(new Request(`http://localhost/c/${c.key}`), envDemo);
    assert.equal(res.status, 200, c.key);
    const html = await res.text();
    assert.match(html, new RegExp(`og:image" content="http://localhost/og/c-${c.key}\\.png"`));
    assert.ok(html.includes('카테고리 영수증'));
    assert.ok(html.includes(c.name));
    assert.ok(html.includes('이 영수증에서만 보이는 것'));
    assert.ok(html.includes('https://www.genrank.com/ko-kr/c/' + c.key));
    assert.ok(html.includes('https://www.genrank.com/ko-kr/e/'));
    assert.ok(html.includes('한 줄 반박 질문'));
    assert.ok(html.includes('지난주 → 이번 주 순위 변동'));
    assert.ok(html.includes('이번 주 인용 출처'));
    assert.doesNotMatch(html, /불러오는 중|계산 중|불러오지 못/);
  }
});

test('SSR 브랜드(/b/<slug>): 대표 브랜드 8개 모두 200 · 고유 og:image · 등장 횟수·질문·출처', async () => {
  const ogSet = new Set();
  for (const slug of Object.keys(DEMO_DATA.brands)) {
    const res = await handlePageRequest(new Request(`http://localhost/b/${encodeURIComponent(slug)}`), envDemo);
    assert.equal(res.status, 200, slug);
    const html = await res.text();
    const rec = DEMO_DATA.brands[slug];
    assert.ok(html.includes(rec.entity.name));
    assert.ok(html.includes(rec.receiptNo));
    assert.ok(html.includes('브랜드 영수증'));
    assert.ok(html.includes('https://www.genrank.com/ko-kr/e/'));
    assert.ok(html.includes('AI 서비스별 등장 횟수'));
    ogSet.add(ogImageFor('b', slug));
    assert.ok(html.includes(`content="http://localhost${ogImageFor('b', slug)}"`));
  }
  assert.equal(ogSet.size, 8);
});

test('SSR 404: 없는 질문·카테고리·브랜드는 404 안내(noindex) 페이지', async () => {
  for (const p of ['/q/does-not-exist', '/c/nope', '/b/nope']) {
    const res = await handlePageRequest(new Request('http://localhost' + p), envDemo);
    assert.equal(res.status, 404, p);
    const html = await res.text();
    assert.match(html, /noindex/);
    assert.match(html, /찾지 못했어요/);
    assert.match(html, /영수증 발급기로 가기/);
  }
});

test('SSR 페이지별 og:image 파일: OG_PAGES의 모든 이미지(20장)가 1200×630 PNG로 존재하고 서로 다르다', async () => {
  const values = Object.values(OG_PAGES);
  assert.equal(new Set(values).size, values.length);
  assert.equal(values.length, 1 + 3 + 8 + 8);
  for (const rel of values) {
    const file = path.join(ROOT, 'public', rel.replace(/^\//, ''));
    const st = await stat(file);
    const buf = await readFile(file);
    assert.ok(st.size > 5000, rel);
    // PNG IHDR: width/height (big-endian) at bytes 16..24
    assert.equal(buf.subarray(1, 4).toString('ascii'), 'PNG');
    assert.equal(buf.readUInt32BE(16), 1200, rel);
    assert.equal(buf.readUInt32BE(20), 630, rel);
  }
  assert.equal(ogImageFor('q', 'unknown-question'), '/og.png');
  assert.equal(ogImageFor('home'), '/og/home.png');
});

/* ------------------------------------------------------------------ */
/* 3. 라이브 경로 (가짜 fetch)                                          */
/* ------------------------------------------------------------------ */

function installFetch(routes) {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    calls.push({ url: u, headers: init.headers || {} });
    const pathname = u.pathname.replace('/api/v2', '');
    for (const [matcher, reply] of routes) {
      if (typeof matcher === 'string' ? pathname === matcher : matcher.test(pathname)) {
        const body = typeof reply === 'function' ? reply(u, init) : reply;
        if (body instanceof Response) return body;
        return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json', etag: 'W/"t"' } });
      }
    }
    return new Response(JSON.stringify({ error: 'not found', code: 'NOT_FOUND' }), { status: 404, headers: { 'content-type': 'application/json' } });
  };
  return calls;
}

test('라이브 /q/<slug>: /questions/{slug}/results?language=ko 를 Bearer 키로 부르고 첫 HTML에 실제 수치를 넣는다', async () => {
  resetSharedClient();
  const calls = installFetch([['/questions/test-question/results', qRaw()]]);
  const res = await handlePageRequest(new Request('https://genrank-six-panel.pages.dev/q/test-question'), envLive);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url.pathname, '/api/v2/questions/test-question/results');
  assert.equal(calls[0].url.searchParams.get('language'), 'ko');
  assert.equal(calls[0].headers.Authorization, 'Bearer grk_test_key');
  assert.ok(html.includes('브랜드A'));
  assert.ok(html.includes('GR-1220-'));
  assert.ok(html.includes('네이버 AI탭'));
  assert.ok(html.includes('https://www.genrank.com/ko-kr/q/test-question'));
  // 라이브 모드에서는 스냅샷·폴백 안내가 없다
  assert.doesNotMatch(html, /스냅샷|미리보기|불러오는 중|계산 중/);
  resetSharedClient();
});

test('라이브 /c/<key>: matrix·citations·rankings(+지난주 rankings) 4회 호출 후 카테고리 영수증 SSR', async () => {
  resetSharedClient();
  const calls = installFetch([
    ['/categories/products-beauty-skincare/matrix', matrixRaw()],
    ['/categories/products-beauty-skincare/citations', citationsRaw()],
    [/^\/categories\/products-beauty-skincare\/rankings$/, (u) => (u.searchParams.get('week') === '2026-12-13' ? rankingsRaw({ weekStart: '2026-12-13', prevWeek: '2026-12-06', rows: [[1, 'brand-a', '브랜드A', 1], [2, 'brand-b', '브랜드B', 2], [3, 'brand-c', '브랜드C', 3], [4, 'brand-d', '브랜드D', 4], [5, 'brand-gone', '떠난브랜드', 5]] }) : rankingsRaw({ weekStart: '2026-12-20', prevWeek: '2026-12-13', rows: [[1, 'brand-a', '브랜드A', 1], [2, 'brand-b', '브랜드B', 4], [3, 'brand-c', '브랜드C', 3], [4, 'brand-d', '브랜드D', 2], [5, 'brand-new', '새브랜드', 3]] }))],
  ]);
  const res = await handlePageRequest(new Request('https://genrank-six-panel.pages.dev/c/products-beauty-skincare'), envLive);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.equal(calls.length, 4);
  assert.ok(calls.every((c) => c.url.searchParams.get('language') === 'ko'));
  assert.ok(calls.some((c) => c.url.pathname.endsWith('/matrix') && c.url.searchParams.get('limit') === '15'));
  assert.ok(calls.some((c) => c.url.pathname.endsWith('/citations')));
  assert.ok(calls.some((c) => c.url.pathname.endsWith('/rankings') && c.url.searchParams.get('week') === '2026-12-13'));
  assert.ok(html.includes('La Roche-Posay'));
  assert.ok(html.includes('▲2'));
  assert.ok(html.includes('새브랜드'));
  assert.doesNotMatch(html, /스냅샷|미리보기/);
  resetSharedClient();
});

test('라이브 /b/<slug>: overview → matrix(pin) 2회 호출 후 브랜드 영수증 SSR', async () => {
  resetSharedClient();
  const calls = installFetch([
    ['/entities/brand-a/overview', overviewRaw()],
    ['/categories/products-beauty-skincare/matrix', matrixRaw()],
  ]);
  const res = await handlePageRequest(new Request('https://genrank-six-panel.pages.dev/b/brand-a'), envLive);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url.pathname, '/api/v2/entities/brand-a/overview');
  assert.ok(calls[1].url.pathname.endsWith('/matrix'));
  assert.equal(calls[1].url.searchParams.get('pin'), 'e1');
  assert.ok(html.includes('브랜드A'));
  assert.ok(html.includes('38'));
  assert.doesNotMatch(html, /스냅샷|미리보기/);
  resetSharedClient();
});

test('라이브 업스트림 429: 스냅샷이 있는 페이지는 폴백 안내 띠와 함께 미리보기로, 없는 페이지는 503 안내', async () => {
  resetSharedClient();
  installFetch([
    ['/questions/beauty-skincare-best-general-4/results', () => new Response(JSON.stringify({ error: 'rate', code: 'RATE_LIMITED' }), { status: 429, headers: { 'content-type': 'application/json' } })],
  ]);
  const res = await handlePageRequest(new Request('https://genrank-six-panel.pages.dev/q/beauty-skincare-best-general-4'), envLive);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /지금 바로 불러오지 못해/);
  assert.match(html, /스냅샷으로 보여드립니다/);
  assert.match(html, /GR-1220-09CA-F298/);

  resetSharedClient();
  installFetch([['/questions/not-in-snapshot/results', () => new Response(JSON.stringify({ error: 'rate', code: 'RATE_LIMITED' }), { status: 429, headers: { 'content-type': 'application/json' } })]]);
  const res2 = await handlePageRequest(new Request('https://genrank-six-panel.pages.dev/q/not-in-snapshot'), envLive);
  assert.equal(res2.status, 503);
  const html2 = await res2.text();
  assert.match(html2, /데이터를 불러오지 못했어요/);
  assert.match(html2, /한도를 다 썼습니다/);
  resetSharedClient();
});

test('라이브 업스트림 404: 없는 질문이면 404 안내', async () => {
  resetSharedClient();
  installFetch([]);
  const res = await handlePageRequest(new Request('https://genrank-six-panel.pages.dev/q/no-such-question'), envLive);
  assert.equal(res.status, 404);
  const html = await res.text();
  assert.match(html, /찾지 못했어요/);
  resetSharedClient();
});

/* ------------------------------------------------------------------ */
/* 4. /api 핸들러 + 클라이언트                                        */
/* ------------------------------------------------------------------ */

test('/api 핸들러(스냅샷 모드): status · question · category · brand · 잘못된 파라미터', async () => {
  const st = await handleApiRequest(new Request('http://localhost/api/status'), envDemo);
  assert.equal(st.status, 200);
  const status = await st.json();
  assert.equal(status.mode, 'demo');
  assert.equal(status.week_start, '2026-12-20');
  assert.equal(status.questions.length, 8);
  assert.equal(status.categories.length, 3);

  const q = await handleApiRequest(new Request('http://localhost/api/question?slug=beauty-skincare-best-general-4'), envDemo);
  assert.equal(q.status, 200);
  const qj = await q.json();
  assert.equal(qj.type, 'question');
  assert.equal(qj.receiptNo, 'GR-1220-09CA-F298');

  const c = await handleApiRequest(new Request('http://localhost/api/category?key=products-beauty-skincare'), envDemo);
  assert.equal(c.status, 200);
  assert.equal((await c.json()).type, 'category');

  const b = await handleApiRequest(new Request('http://localhost/api/brand?slug=aestura-2'), envDemo);
  assert.equal(b.status, 200);
  assert.equal((await b.json()).type, 'brand');

  const missing = await handleApiRequest(new Request('http://localhost/api/question'), envDemo);
  assert.equal(missing.status, 400);
  const unknown = await handleApiRequest(new Request('http://localhost/api/question?slug=nope'), envDemo);
  assert.equal(unknown.status, 404);
  const post = await handleApiRequest(new Request('http://localhost/api/status', { method: 'POST' }), envDemo);
  assert.equal(post.status, 405);
});

test('GenRank 클라이언트: 캐시 적중 시 두 번째 호출은 fetch하지 않음', async () => {
  let n = 0;
  const client = createGenRankClient({
    apiKey: 'grk_test_key',
    fetchImpl: async () => {
      n += 1;
      return new Response(JSON.stringify({ ok: 1 }), { status: 200, headers: { etag: 'W/"a"' } });
    },
  });
  await client.questionResults('q-1');
  await client.questionResults('q-1');
  assert.equal(n, 1);
});

test('GenRank 클라이언트: TTL이 지나면 If-None-Match를 보내고 304면 저장해 둔 데이터를 재사용', async () => {
  let now = 1_000_000;
  const cache = new MemoryCache({ now: () => now });
  const seen = [];
  let n = 0;
  const client = createGenRankClient({
    apiKey: 'grk_test_key',
    cache,
    fetchImpl: async (url, init) => {
      n += 1;
      seen.push(init.headers['If-None-Match'] || null);
      if (n === 1) return new Response(JSON.stringify({ v: 1 }), { status: 200, headers: { etag: 'W/"e1"' } });
      return new Response(null, { status: 304, headers: { etag: 'W/"e1"' } });
    },
  });
  const first = await client.questionResults('q-1');
  assert.equal(first.v, 1);
  now += 13 * 60 * 60 * 1000; // 12시간 TTL 지남
  const second = await client.questionResults('q-1');
  assert.equal(second.v, 1);
  assert.equal(n, 2);
  assert.equal(seen[1], 'W/"e1"');
});

test('GenRank 클라이언트: 429·429 QUOTA·타임아웃은 UpstreamError로 던진다', async () => {
  const mk = (status, body) => createGenRankClient({ apiKey: 'grk_test_key', fetchImpl: async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }) });
  await assert.rejects(() => mk(429, { error: 'slow down', code: 'RATE_LIMITED' }).questionResults('q'), (e) => e instanceof UpstreamError && e.status === 429 && e.code === 'RATE_LIMITED');
  await assert.rejects(() => mk(429, { error: 'quota', code: 'QUOTA_EXCEEDED' }).questionResults('q'), (e) => e.code === 'QUOTA_EXCEEDED');
  const timeoutClient = createGenRankClient({
    apiKey: 'grk_test_key',
    fetchImpl: async () => {
      const err = new Error('timeout');
      err.name = 'TimeoutError';
      throw err;
    },
  });
  await assert.rejects(() => timeoutClient.questionResults('q'), (e) => e instanceof UpstreamError && e.status === 504 && e.code === 'UPSTREAM_TIMEOUT');
});

test('GenRank 클라이언트: 실제 요청 경로 — 질문 결과 · matrix(pin 반복) · citations · rankings · overview', async () => {
  const calls = installFetch([
    ['/questions/q-1/results', { question: { slug: 'q-1' } }],
    ['/categories/k/matrix', { rows: [] }],
    ['/categories/k/citations', { domains: [] }],
    ['/categories/k/rankings', { rankings: [] }],
    ['/entities/e1/overview', { entity: {} }],
  ]);
  const client = createGenRankClient({ apiKey: 'grk_test_key' });
  await client.questionResults('q-1');
  await client.matrix('k', ['pin-a', 'pin-b'], { limit: 15 });
  await client.citations('k', { limit: 20, urls: 2 });
  await client.rankings('k', { limit: 50, week: '2026-12-13' });
  await client.overview('e1');
  assert.equal(calls[0].url.pathname, '/api/v2/questions/q-1/results');
  assert.equal(calls[1].url.pathname, '/api/v2/categories/k/matrix');
  assert.deepEqual(calls[1].url.searchParams.getAll('pin'), ['pin-a', 'pin-b']);
  assert.equal(calls[1].url.searchParams.get('limit'), '15');
  assert.equal(calls[2].url.pathname, '/api/v2/categories/k/citations');
  assert.equal(calls[2].url.searchParams.get('urls'), '2');
  assert.equal(calls[3].url.searchParams.get('week'), '2026-12-13');
  assert.equal(calls[4].url.pathname, '/api/v2/entities/e1/overview');
  for (const c of calls) {
    assert.equal(c.url.searchParams.get('language'), 'ko');
    assert.equal(c.headers.Authorization, 'Bearer grk_test_key');
  }
});

test('GenRank 모드 판단: 키가 없거나 DEMO_MODE면 스냅샷 모드', () => {
  assert.equal(isDemoMode({}), true);
  assert.equal(isDemoMode({ GENRANK_API_KEY: 'grk_x' }), false);
  assert.equal(isDemoMode({ GENRANK_API_KEY: 'grk_x', DEMO_MODE: '1' }), true);
  assert.equal(isDemoMode({ GENRANK_API_KEY: 'grk_x', DEMO_MODE: 'true' }), true);
  assert.equal(demoStatus().mode, 'demo');
});

test('pickFlagshipCategory: 업종과 무관한 상위 분류(브랜드·조직·제품)를 빼고 가장 높은 순위를 고른다', () => {
  const cat = pickFlagshipCategory([
    { key: 'products', name_ko: '제품', rank: 15, level: 1, total: 50000 },
    { key: 'products-beauty-cleansing', name_ko: '클렌징', rank: 59, level: 3, total: 243 },
    { key: 'products-beauty-skincare', name_ko: '스킨케어', rank: 1, level: 3, total: 285 },
  ]);
  assert.equal(cat.key, 'products-beauty-skincare');
});

/* ------------------------------------------------------------------ */
/* 5. 정적 자산 · 문서 · 스크린샷                                        */
/* ------------------------------------------------------------------ */

test('정적 SEO 자산: robots(차단 없음) · sitemap(질문·카테고리·브랜드·홈) · favicon · 404 · index', async () => {
  const robots = await read('public/robots.txt');
  assert.match(robots, /Allow: \//);
  assert.doesNotMatch(robots, /Disallow: \//);
  const sitemap = await read('public/sitemap.xml');
  assert.ok(sitemap.includes('<loc>https://genrank-six-panel.pages.dev/</loc>'));
  for (const slug of Object.keys(DEMO_DATA.questions)) assert.ok(sitemap.includes(`/q/${slug}`), slug);
  for (const c of CATEGORIES) assert.ok(sitemap.includes(`/c/${c.key}`), c.key);
  assert.ok(sitemap.includes('/b/aestura-2'));
  assert.ok(sitemap.includes('%ED%86%A0%EB%A6%AC%EB%93%A0')); // 토리든 (퍼센트 인코딩)
  assert.ok((await read('public/favicon.svg')).includes('<svg'));
  assert.ok((await read('public/404.html')).includes('찾을 수 없어요'));
  const index = await read('public/index.html');
  assert.ok(index.includes('AI 편향 영수증'));
  assert.ok(index.includes('/q/beauty-skincare-best-general-4'));
  assert.doesNotMatch(index, /진열장 플레이북|vs\//);
});

test('스타일: 감열지 영수증 요소(톱니·점선·도장·바코드·모노)와 인쇄 스타일이 있고, 보라/파랑 그라데이션·이모지는 없다', async () => {
  const css = await read('public/styles.css');
  for (const needle of ['.receipt-edge', '.rcpt-rule', '.rcpt-stamp', '.rcpt-barcode', 'tabular-nums', '@media print', '@media (max-width: 520px)', '--mono']) {
    assert.ok(css.includes(needle), needle);
  }
  assert.doesNotMatch(css, /radial-gradient/i);
  assert.doesNotMatch(css, /#(7c3aed|8b5cf6|6366f1|3b82f6)/i);
  assert.doesNotMatch(css, /box-shadow:.*inset [^;]*gradient/i);
  // 이모지 아이콘을 쓰지 않는다 (이모지 범위 문자 없음)
  assert.doesNotMatch(css, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}]/u);
});

test('상호작용 스크립트: 복사 · PNG 저장 · 인쇄 · .ics 일정 · 저장/비교가 들어 있다', async () => {
  const js = await read('public/ux.js');
  for (const needle of ['js-copy', 'js-save-png', 'js-print', 'js-ics', 'js-save-receipt', 'BEGIN:VCALENDAR', 'RRULE:FREQ=WEEKLY', 'localStorage', 'toBlob', 'navigator.share']) {
    assert.ok(js.includes(needle), needle);
  }
  assert.doesNotMatch(js, /fetch\(|XMLHttpRequest/); // 브라우저에서 서버로 아무것도 보내지 않는다
});

test('SSR HTML의 모든 영수증에 canvas용 JSON(#receiptJson)과 반박 질문 복사 버튼이 있다', async () => {
  const res = await handlePageRequest(new Request('http://localhost/q/beauty-skincare-best-general-4'), envDemo);
  const html = await res.text();
  const m = /<script type="application\/json" id="receiptJson">([\s\S]*?)<\/script>/.exec(html);
  assert.ok(m, 'receiptJson');
  const data = JSON.parse(m[1]);
  assert.equal(data.no, 'GR-1220-09CA-F298');
  assert.ok(Array.isArray(data.findings) && data.findings.length >= 3);
  assert.ok(data.prompt.length > 20);
  assert.ok(html.includes('data-copy-target="counterPrompt"'));
  assert.ok(html.includes('data-next-week="2026-12-27"'));
  // ChatGPT · Claude에 질문을 미리 채워 여는 링크
  assert.ok(html.includes('https://chatgpt.com/?q='));
  assert.ok(html.includes('https://claude.ai/new?q='));
});

test('HTML 이스케이프: 데이터에 들어 있는 꺾쇠·따옴표를 그대로 출력하지 않는다', async () => {
  resetSharedClient();
  const raw = qRaw();
  raw.question.text = '<script>alert(1)</script> 질문';
  raw.responses[0].entities[0].name = '<b>브랜드</b>';
  installFetch([['/questions/test-question/results', raw]]);
  const res = await handlePageRequest(new Request('https://genrank-six-panel.pages.dev/q/test-question'), envLive);
  const html = await res.text();
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!html.includes('<b>브랜드</b>'));
  resetSharedClient();
});

test('README: 무엇인지·실행 방법·실제 GenRank.com API 경로·빈 결과/오류 처리·v3 화면 스크린샷 4장이 적혀 있다', async () => {
  const md = await read('README.md');
  for (const needle of [
    'GET /questions/{slug}/results',
    'GET /categories/{key}/matrix',
    'GET /categories/{key}/citations',
    'GET /categories/{key}/rankings',
    'GET /entities/{id}/overview',
    'Authorization: Bearer',
    'language=ko',
    'node server.mjs',
    '빈 결과',
    '429',
    'AI 편향 영수증',
    '영수증 번호',
    '한 줄 반박 질문',
    '.ics',
    'docs/screenshots/01-home-desktop.png',
    'docs/screenshots/02-home-mobile.png',
    'docs/screenshots/03-question-receipt-desktop.png',
    'docs/screenshots/04-category-receipt-mobile.png',
  ]) {
    assert.ok(md.includes(needle), `README에 없음: ${needle}`);
  }
  // 화면 스크린샷 파일이 실제로 있다
  for (const f of ['01-home-desktop.png', '02-home-mobile.png', '03-question-receipt-desktop.png', '04-category-receipt-mobile.png']) {
    const st = await stat(path.join(ROOT, 'docs', 'screenshots', f));
    assert.ok(st.size > 10000, f);
  }
});

test('README의 API 경로와 코드의 클라이언트 경로가 맞는다', async () => {
  const md = await read('README.md');
  const src = await read('lib/genrank.mjs');
  assert.ok(src.includes('`/questions/${encodeURIComponent(slug)}/results`'));
  assert.ok(src.includes('`/categories/${encodeURIComponent(categoryKey)}/matrix`'));
  assert.ok(src.includes('`/categories/${encodeURIComponent(categoryKey)}/citations`'));
  assert.ok(src.includes('`/categories/${encodeURIComponent(categoryKey)}/rankings`'));
  assert.ok(src.includes('`/entities/${encodeURIComponent(ref)}/overview`'));
  assert.ok(md.includes('/api/v2'));
  // 키는 서버에서만 — 브라우저 스크립트에 키·Authorization이 나오지 않는다
  for (const f of ['public/ux.js', 'public/render.mjs', 'public/index.html']) {
    const text = await read(f);
    assert.doesNotMatch(text, /GENRANK_API_KEY|grk_|Authorization/);
  }
});
