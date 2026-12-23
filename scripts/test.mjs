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
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  MemoryCache,
  UpstreamError,
  buildBattle,
  createGenRankClient,
  demoBattle,
  demoSearch,
  getBrandDataWithFallback,
  getCategoryDataWithFallback,
  handleApiRequest,
  pickCategoryOptions,
  resetSharedClient,
  summarizeTrend,
} from '../lib/genrank.mjs';
import {
  computeBrandGap,
  computeCategoryGap,
  computePlaybook,
  pickDefaultFocus,
  pickFlagshipCategory,
} from '../lib/playbook.mjs';
import { handlePageRequest, parseVsPair } from '../lib/pages.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');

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

test('카테고리 고르기: 두 브랜드가 모두 상위권인 업종 카테고리를 먼저 (브랜드 수가 적은 것보다 순위)', () => {
  // 실제 Aestura vs 토리든 라이브 응답의 공통 카테고리 형태 — 클렌징(243개, 59·39위)보다 스킨케어(285개, 1·2위)를 먼저.
  const mk = (key, name, total, level, rankA, rankB) => ({ key, name_ko: name, name_en: name, level, total, rankA, rankB });
  const aOv = { categories: [
    { ...mk('products-beauty-cleansing', '클렌징', 243, 3, 59, 0), rank: 59 },
    { ...mk('products-beauty-skincare', '스킨케어', 285, 3, 1, 0), rank: 1 },
    { ...mk('products-beauty', '뷰티 및 퍼스널케어', 7425, 2, 1, 0), rank: 1 },
    { ...mk('products', '제품', 51570, 1, 15, 0), rank: 15 },
  ] };
  const bOv = { categories: [
    { ...mk('products-beauty-cleansing', '클렌징', 243, 3, 0, 39), rank: 39 },
    { ...mk('products-beauty-skincare', '스킨케어', 285, 3, 0, 2), rank: 2 },
    { ...mk('products-beauty', '뷰티 및 퍼스널케어', 7425, 2, 0, 6), rank: 6 },
    { ...mk('products', '제품', 51570, 1, 0, 61), rank: 61 },
  ] };
  const { options } = pickCategoryOptions(aOv, bOv);
  assert.equal(options[0].key, 'products-beauty-skincare');
  assert.equal(options[0].rankA, 1);
  assert.equal(options[0].rankB, 2);
  assert.equal(options[0].level, 3);
  // '제품' 같은 상위 분류는 뒤로
  assert.equal(options[options.length - 1].key, 'products');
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

test('playbook: 두 브랜드 비교에서 사각지대·역전 우선순위를 계산한다', () => {
  const aOverview = {
    entity: { id: 'id-a', slug: 'a', name: 'Brand A' },
    categories: [{ key: 'cat', name_ko: '카테고리', total: 10, rank: 2, score: 5.5, mentions_4w: 4, questions: 2 }],
    trend: [{ category: { key: 'cat' }, points: [{ week_start: '2026-12-06', rank: 5 }, { week_start: '2026-12-13', rank: 2 }] }],
    co_mentions: [{ id: 'id-b', slug: 'b', name: 'Brand B', answers: 2 }],
    sources: [{ domain: 'a.example', answers: 5 }],
    questions: [{ slug: 'q1', text: '질문 하나?', inclusion_rate_4w: 0.5, mean_rank: 2, models: [{ model_id: 'm1', trials: 10, mentions: 1 }, { model_id: 'm2', trials: 10, mentions: 0 }] }],
    regions: [],
  };
  const bOverview = {
    entity: { id: 'id-b', slug: 'b', name: 'Brand B', website: 'b.example' }, // 스킴 없는 호스트도 자사 사이트로 recognize
    categories: [{ key: 'cat', name_ko: '카테고리', total: 10, rank: 1, score: 6.5, mentions_4w: 5, questions: 2 }],
    trend: [],
    co_mentions: [],
    sources: [{ domain: 'b.example', answers: 7 }],
    questions: [{ slug: 'q1', text: '질문 하나?', inclusion_rate_4w: 0.6, mean_rank: 1, models: [{ model_id: 'm1', trials: 10, mentions: 4 }, { model_id: 'm2', trials: 10, mentions: 0 }] }],
    regions: [],
  };
  const matrix = {
    meta: { week_start: '2026-12-20', methodology_version: '7.2' },
    category: { key: 'cat', name_ko: '카테고리', name_en: 'Category' },
    window: { from_week: '2026-11-29', to_week: '2026-12-20' },
    surfaces: [
      { model_id: 'm1', name: 'AI 1', role: 'scored', weight: 60 },
      { model_id: 'm2', name: 'AI 2', role: 'scored', weight: 30 },
      { model_id: 'm3', name: 'AI 3', role: 'scored', weight: 10 },
    ],
    rows: [
      { id: 'id-a', slug: 'a', name: 'Brand A', rank: 2, pinned: true, cells: [{ model_id: 'm1', trials: 10, mentions: 4 }, { model_id: 'm2', trials: 10, mentions: 0 }, { model_id: 'm3', trials: 10, mentions: 2 }], total: { trials: 30, mentions: 6 } },
      { id: 'id-b', slug: 'b', name: 'Brand B', rank: 1, pinned: true, cells: [{ model_id: 'm1', trials: 10, mentions: 1 }, { model_id: 'm2', trials: 10, mentions: 1 }, { model_id: 'm3', trials: 10, mentions: 2 }], total: { trials: 30, mentions: 4 } },
    ],
  };
  const battle = buildBattle({ aOverview, bOverview, categoryKey: 'cat', matrix });
  assert.equal(battle.defaultFocus, 'a'); // 표심 동률 → 종합 순위가 낮은(2위) A가 도전자
  assert.ok(battle.playbook);
  assert.ok(battle.playbooks.a && battle.playbooks.b);
  const pb = battle.playbook;
  assert.equal(pb.focusSide, 'a');
  assert.equal(pb.counts.blind, 1); // A는 AI 2에서 0개, B는 1개 → 완전 사각지대
  assert.equal(pb.blindSpots[0].name, 'AI 2');
  assert.equal(pb.blindSpots[0].rivalMentions, 1);
  assert.equal(pb.flipPriority[0].name, 'AI 3'); // 동점(2:2) → +1개 (필요 수가 먼저)
  assert.equal(pb.flipPriority[0].needed, 1);
  assert.equal(pb.flipPriority[0].weightShare, 0.1); // 가중치 10 / 합 100
  assert.equal(pb.flipPriority[1].name, 'AI 2'); // 0 vs 1 → +2개
  assert.equal(pb.flipPriority[1].needed, 2);
  assert.deepEqual(pb.citationGap.rivalOnly.map((s) => s.domain), ['b.example']);
  assert.equal(pb.citationGap.rivalOnly[0].answers, 7);
  assert.equal(pb.citationGap.rivalOnly[0].ownSite, true); // b.example = 경쟁사 자사 사이트
  // 동반 언급: B 기준에서 경쟁사 A의 상위 목록에 든 'Brand B'(기준 브랜드 자신)는 제외
  assert.deepEqual(battle.playbooks.b.coMentionGap.rivalOnly, []);
  // 질문 격차: 같은 질문 q1에서 AI 1(1 vs 4)이 뒤짐
  assert.equal(pb.questionFlips.length, 1);
  assert.equal(pb.questionFlips[0].slug, 'q1');
  assert.equal(pb.questionFlips[0].behind[0].name, 'AI 1');
  assert.equal(pb.questionFlips[0].behind[0].needed, 4); // 4-1+1
});

test('playbook: 완전 사각지대·역전 우선순위·출처 격차·질문 격차를 계산한다', () => {
  const battle = demoBattle('demo:aestura-2', 'demo:토리든');
  const pbA = battle.playbooks.a;
  assert.equal(pbA.focusSide, 'a');
  assert.equal(pbA.focusName, 'Aestura');
  assert.equal(pbA.counts.blind, 0);
  // Aestura 기준: ChatGPT 10:6 우세, Claude 6:5 우세, Gemini·구글 AI 개요 8:8·7:7 동점 → +1개가 먼저
  assert.ok(pbA.flipPriority.length > 0);
  const firstA = pbA.flipPriority[0];
  assert.equal(firstA.needed, 1);
  assert.equal(firstA.status, 'level');
  assert.ok(['Gemini', '구글 AI 개요'].includes(firstA.name));
  assert.ok(pbA.flipPriority.some((s) => s.name === '네이버 AI탭' && s.needed === 2));
  // B 기준: Aestura에만 인용된 출처 oliveyoung.co.kr
  const pbB = battle.playbooks.b;
  assert.deepEqual(pbB.citationGap.rivalOnly.map((s) => s.domain), ['oliveyoung.co.kr']);
  assert.equal(pbB.citationGap.rivalOnly[0].answers, 21);
  assert.deepEqual(pbB.citationGap.focusOnly.map((s) => s.domain), []);
  // 동반 언급: Aestura의 상위 3개(토리든·라운드랩·Dr.G)는 토리든 상위 3개(라운드랩·Aestura·Dr.G)와 겹치고 기준 브랜드 자신(토리든)은 제외 → 없음
  assert.deepEqual(pbB.coMentionGap.rivalOnly, []);
  // 가중치 합이 1이 되도록 비중 계산 (데모: 6곳 합 1.0)
  const shareSum = pbA.surfaces.reduce((acc, s) => acc + s.weightShare, 0);
  assert.ok(Math.abs(shareSum - 1) < 0.01);
  // 카테고리 options가 붙은 뒤 카테고리 격차까지 계산된다
  assert.equal(pbA.categoryRows.length, 1);
  assert.equal(pbA.categoryRows[0].key, 'products-beauty-skincare');
});

test('pickDefaultFocus·pickFlagshipCategory', () => {
  const b = demoBattle('demo:aestura-2', 'demo:토리든');
  assert.equal(b.winner, 'tie');
  assert.equal(pickDefaultFocus(b), 'b'); // 표심 동률 → 종합 순위가 낮은(2위) 토리든이 도전자
  const flagship = pickFlagshipCategory([
    { key: 'products', name_ko: '제품', level: 1, total: 51570, rank: 15 },
    { key: 'products-beauty', name_ko: '뷰티 및 퍼스널케어', level: 2, total: 7425, rank: 1 },
    { key: 'products-beauty-skincare', name_ko: '스킨케어', level: 3, total: 284, rank: 1 },
  ]);
  assert.equal(flagship.key, 'products-beauty-skincare');
});

test('computeBrandGap: 한 브랜드의 사각지대와 역전 순위 (데모 스냅샷)', async () => {
  const gap = await getBrandDataWithFallback({ DEMO_MODE: '1' }, 'aestura-2');
  assert.equal(gap.entity.name, 'Aestura');
  assert.equal(gap.category.key, 'products-beauty-skincare');
  assert.equal(gap.counts.total, 6);
  assert.equal(gap.counts.blind, 0);
  assert.equal(gap.flipPriority[0].name, '구글 AI 개요'); // 7 vs 토리든 7 → 동점, +1개
  assert.equal(gap.flipPriority[0].needed, 1);
  assert.equal(gap.flipPriority[0].status, 'level');
  assert.ok(gap.categories.length >= 1);
  assert.ok(gap.leaderboard.length > 0);
});

test('computeCategoryGap: 카테고리 표면 포화도와 브랜드별 사각지대 (데모 스냅샷)', async () => {
  const cat = await getCategoryDataWithFallback({ DEMO_MODE: '1' }, 'products-beauty-skincare');
  assert.equal(cat.rows.length, 15);
  assert.equal(cat.rows[0].name, 'Aestura');
  assert.equal(cat.surfaceStats[0].name, '네이버 AI탭'); // 15개 중 10개만 언급 → 가장 비어 있음
  assert.equal(cat.surfaceStats[0].presentBrands, 10);
  assert.ok(cat.rows.some((r) => r.absent.length > 0));
});

test('SSR /vs · /b · /c 페이지: 첫 HTML에 제목·설명·og:image·표·원본 링크가 들어간다 (데모)', async () => {
  const env = { DEMO_MODE: '1' };
  const vs = await handlePageRequest(new Request('http://localhost/vs/aestura-2-vs-%ED%86%A0%EB%A6%AC%EB%93%A0'), env);
  assert.equal(vs.status, 200);
  assert.match(vs.headers.get('content-type'), /text\/html/);
  const html = await vs.text();
  assert.match(html, /<title>Aestura vs 토리든 — AI 진열장 사각지대와 역전 순서 \(스킨케어\) \| AI 진열장 플레이북<\/title>/);
  assert.match(html, /<meta name="description" content="[^"]+"/);
  assert.match(html, /<link rel="canonical" href="http:\/\/localhost\/vs\/aestura-2-vs-%ED%86%A0%EB%A6%AC%EB%93%A0"/);
  assert.match(html, /<meta property="og:image" content="http:\/\/localhost\/og\/vs-aestura-2-vs-toriden\.png"/);
  assert.match(html, /<meta property="og:title" content="[^"]+"/);
  assert.match(html, /<h1 class="pb-title">/);
  assert.match(html, /역전 우선순위/);
  assert.match(html, /AI 표면별 사각지대/);
  assert.match(html, /https:\/\/www\.genrank\.com\/ko-kr\/c\/products-beauty-skincare/);
  assert.match(html, /https:\/\/www\.genrank\.com\/ko-kr\/e\/aestura-2/);
  assert.match(html, /출처: GenRank\.com/);
  assert.match(html, /<table class="data-table">/);

  // 기준 브랜드 바꾸기
  const vsMeA = await handlePageRequest(new Request('http://localhost/vs/aestura-2-vs-%ED%86%A0%EB%A6%AC%EB%93%A0?me=a'), env);
  const htmlA = await vsMeA.text();
  assert.match(htmlA, /<h1 class="pb-title">Aestura (역전|수성) 플레이북/);

  const brand = await handlePageRequest(new Request('http://localhost/b/aestura-2'), env);
  assert.equal(brand.status, 200);
  const brandHtml = await brand.text();
  assert.match(brandHtml, /<title>Aestura AI 진열장 사각지대 — 스킨케어 역전 순서 \| AI 진열장 플레이북<\/title>/);
  assert.match(brandHtml, /<h1 class="pb-title">Aestura — AI 진열장 사각지대<\/h1>/);
  assert.match(brandHtml, /질문별 사각지대/);
  assert.match(brandHtml, /<link rel="canonical" href="http:\/\/localhost\/b\/aestura-2"/);
  assert.match(brandHtml, /<meta property="og:image" content="http:\/\/localhost\/og\/b-aestura-2\.png"/);

  const category = await handlePageRequest(new Request('http://localhost/c/products-beauty-skincare'), env);
  assert.equal(category.status, 200);
  const catHtml = await category.text();
  assert.match(catHtml, /<title>스킨케어 AI 진열장 사각지대 순위 — GenRank\.com 상위 15개 브랜드 \| AI 진열장 플레이북<\/title>/);
  assert.match(catHtml, /표면별 포화도/);
  assert.match(catHtml, /브랜드별 사각지대/);
  assert.match(catHtml, /<link rel="canonical" href="http:\/\/localhost\/c\/products-beauty-skincare"/);
  assert.match(catHtml, /<meta property="og:image" content="http:\/\/localhost\/og\/c-products-beauty-skincare\.png"/);

  const nf = await handlePageRequest(new Request('http://localhost/c/no-such-category'), env);
  assert.equal(nf.status, 404);
  assert.match(await nf.text(), /noindex/);

  assert.deepEqual(parseVsPair('aestura-2-vs-토리든'), [{ a: 'aestura-2', b: '토리든' }]);
  assert.deepEqual(parseVsPair('my-vs-brand-vs-b'), [{ a: 'my', b: 'brand-vs-b' }, { a: 'my-vs-brand', b: 'b' }]);
});

test('SSR 라이브 경로: 가짜 fetch로 /vs · /b · /c 첫 HTML을 만든다', async () => {
  const meta = { api_version: 'v2', language: 'ko', scope: 'national', week_start: '2026-12-20', methodology_version: '7.2' };
  const surfaces = [
    { model_id: 'm1', name: 'AI One', role: 'scored', weight: 60 },
    { model_id: 'm2', name: 'AI Two', role: 'scored', weight: 40 },
  ];
  const ovA = {
    meta,
    entity: { id: 'uuid-a', slug: 'aestura-2', name: 'Aestura', type: 'brand' },
    categories: [
      { key: 'products-beauty-cleansing', name_ko: '클렌징', name_en: 'Cleansers', level: 3, total: 243, rank: 59, score: 7.7, mentions_4w: 4, questions: 1 },
      { key: 'products-beauty-skincare', name_ko: '스킨케어', name_en: 'Skincare', level: 3, total: 285, rank: 1, score: 123.4, mentions_4w: 42, questions: 5 },
    ],
    trend: [{ category: { key: 'products-beauty-skincare' }, points: [{ week_start: '2026-12-13', rank: 1 }, { week_start: '2026-12-20', rank: 1 }] }],
    co_mentions: [{ id: 'uuid-b', slug: '토리든', name: '토리든', answers: 50 }],
    sources: [{ domain: 'hwahae.co.kr', type: 'directory', answers: 29, questions: 7 }],
    questions: [{ slug: 'q1', text: '스킨케어 추천?', inclusion_rate_4w: 0.5, mean_rank: 1, models: [{ model_id: 'm1', trials: 20, mentions: 10 }, { model_id: 'm2', trials: 20, mentions: 0 }] }],
    regions: [],
  };
  const ovB = {
    meta,
    entity: { id: 'uuid-b', slug: '토리든', name: '토리든', type: 'brand' },
    categories: [
      { key: 'products-beauty-cleansing', name_ko: '클렌징', name_en: 'Cleansers', level: 3, total: 243, rank: 39, score: 13.8, mentions_4w: 7, questions: 1 },
      { key: 'products-beauty-skincare', name_ko: '스킨케어', name_en: 'Skincare', level: 3, total: 285, rank: 2, score: 123.0, mentions_4w: 41, questions: 5 },
    ],
    trend: [],
    co_mentions: [{ id: 'uuid-a', slug: 'aestura-2', name: 'Aestura', answers: 50 }],
    sources: [{ domain: 'youtube.com', type: 'social', answers: 18, questions: 6 }],
    questions: [{ slug: 'q1', text: '스킨케어 추천?', inclusion_rate_4w: 0.6, mean_rank: 2, models: [{ model_id: 'm1', trials: 20, mentions: 4 }, { model_id: 'm2', trials: 20, mentions: 2 }] }],
    regions: [],
  };
  const matrix = {
    meta,
    category: { key: 'products-beauty-skincare', name_ko: '스킨케어', name_en: 'Skincare', level: 3 },
    window: { from_week: '2026-11-29', to_week: '2026-12-20' },
    surfaces,
    rows: [
      { id: 'uuid-a', slug: 'aestura-2', name: 'Aestura', rank: 1, pinned: true, cells: [{ model_id: 'm1', trials: 20, mentions: 10 }, { model_id: 'm2', trials: 20, mentions: 6 }], total: { trials: 40, mentions: 16 } },
      { id: 'uuid-b', slug: '토리든', name: '토리든', rank: 2, pinned: true, cells: [{ model_id: 'm1', trials: 20, mentions: 10 }, { model_id: 'm2', trials: 20, mentions: 0 }], total: { trials: 40, mentions: 10 } },
      { id: 'uuid-c', slug: 'other-brand', name: 'Other', rank: 3, cells: [{ model_id: 'm1', trials: 20, mentions: 8 }, { model_id: 'm2', trials: 20, mentions: 7 }], total: { trials: 40, mentions: 15 } },
    ],
  };
  const fakeFetch = async (url) => {
    const u = new URL(url);
    let body;
    if (u.pathname.endsWith('/overview')) body = u.pathname.includes('uuid-a') || u.pathname.includes('aestura-2') ? ovA : ovB;
    else if (u.pathname.endsWith('/matrix')) body = matrix;
    else return new Response(JSON.stringify({ error: 'not found', code: 'NOT_FOUND' }), { status: 404 });
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json', etag: '"x"' } });
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fakeFetch;
  resetSharedClient();
  const env = { GENRANK_API_KEY: 'grk_test_key' };
  try {
    const vs = await handlePageRequest(new Request('https://genrank-six-panel.pages.dev/vs/%ED%86%A0%EB%A6%AC%EB%93%A0-vs-aestura-2'), env);
    assert.equal(vs.status, 200);
    const html = await vs.text();
    assert.match(html, /<title>토리든 vs Aestura — AI 진열장 사각지대와 역전 순서 \(스킨케어\)/);
    assert.match(html, /<meta property="og:image" content="https:\/\/genrank-six-panel\.pages\.dev\/og\.png"/);
    assert.match(html, /<link rel="canonical" href="https:\/\/genrank-six-panel\.pages\.dev\/vs\/%ED%86%A0%EB%A6%AC%EB%93%A0-vs-aestura-2"/);
    assert.match(html, /토리든 역전 플레이북/);
    assert.match(html, /완전 사각지대/);
    assert.match(html, /https:\/\/www\.genrank\.com\/ko-kr\/e\/aestura-2/);
    assert.match(html, /0 vs 6/);
    assert.match(html, /질문별 사각지대/);
    assert.match(html, /카테고리 역전 우선순위/); // 공통 카테고리(스킨케어·클렌징) 격차
    assert.match(html, /클렌징/);
    assert.doesNotMatch(html, /Aestura은/);

    const brand = await handlePageRequest(new Request('https://genrank-six-panel.pages.dev/b/aestura-2'), env);
    assert.equal(brand.status, 200);
    const brandHtml = await brand.text();
    assert.match(brandHtml, /<h1 class="pb-title">Aestura — AI 진열장 사각지대<\/h1>/);
    assert.match(brandHtml, /<meta name="description" content="[^"]*1위[^"]*"/);
    assert.match(brandHtml, /스킨케어/); // flagship category chosen over 클렌징
    assert.match(brandHtml, /AI One/);
    assert.match(brandHtml, /스킨케어 추천\?/);
    assert.doesNotMatch(brandHtml, /Aestura은/);

    const category = await handlePageRequest(new Request('https://genrank-six-panel.pages.dev/c/products-beauty-skincare'), env);
    assert.equal(category.status, 200);
    const catHtml = await category.text();
    assert.match(catHtml, /표면별 포화도/);
    assert.match(catHtml, /<a href="\/b\/aestura-2">Aestura<\/a>/);
    assert.match(catHtml, /AI Two/);
  } finally {
    globalThis.fetch = originalFetch;
    resetSharedClient();
  }
});

test('SSR 홈(/): 첫 HTML에 이번 주 실제 비교·액션 플랜·GenRank 원본 링크가 보인다 (데모)', async () => {
  const res = await handlePageRequest(new Request('http://localhost/'), { DEMO_MODE: '1' });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  const html = await res.text();
  assert.match(html, /<title>AI 진열장 플레이북 — Aestura vs 토리든 스킨케어 사각지대와 역전 순서 \| GenRank\.com<\/title>/);
  assert.match(html, /<meta property="og:image" content="http:\/\/localhost\/og\/home\.png"/);
  assert.match(html, /<h1 id="hero-title"/);
  assert.match(html, /<section id="result" class="result" aria-live="polite">/);
  assert.doesNotMatch(html, /id="result"[^>]*hidden/);
  assert.match(html, /역전 우선순위/);
  assert.match(html, /AI 표면별 사각지대 요약/);
  assert.match(html, /이번 주 액션 플랜/);
  assert.match(html, /이번 주 체크리스트/);
  assert.match(html, /data-copy-target="brief-1-/);
  assert.match(html, /<table class="data-table">/);
  assert.match(html, /Aestura/);
  assert.match(html, /https:\/\/www\.genrank\.com\/ko-kr\/c\/products-beauty-skincare/);
  assert.match(html, /https:\/\/www\.genrank\.com\/ko-kr\/e\/aestura-2/);
  assert.match(html, /출처: GenRank\.com/);
  // 첫 HTML에 숨김 상태를 뜻하는 자리표시 문구가 없어야 합니다
  assert.doesNotMatch(html, /hidden>미리보기/);
  assert.doesNotMatch(html, /계산하지 못했어요/);
  assert.doesNotMatch(html, /계산 중/);
  assert.doesNotMatch(html, /확인 중/);
  assert.doesNotMatch(html, /result-loading/);
  assert.doesNotMatch(html, /result-error/);
  assert.match(html, /<script type="module" src="\/ux\.js"><\/script>/);
  assert.match(html, /<script type="module" src="\/app\.js"><\/script>/);
});

test('SSR 홈(/) 라이브 경로: 가짜 fetch로 실제 수치·질문 GenRank 링크·액션 플랜을 첫 HTML에 넣는다', async () => {
  const meta = { api_version: 'v2', language: 'ko', scope: 'national', week_start: '2026-12-20', methodology_version: '7.2' };
  const surfaces = [
    { model_id: 'm1', name: 'AI One', role: 'scored', weight: 60 },
    { model_id: 'm2', name: 'AI Two', role: 'scored', weight: 40 },
  ];
  const ovA = {
    meta,
    entity: { id: 'uuid-a', slug: 'aestura-2', name: 'Aestura', type: 'brand' },
    categories: [{ key: 'products-beauty-skincare', name_ko: '스킨케어', name_en: 'Skincare', level: 3, total: 285, rank: 1, score: 123.4, mentions_4w: 42, questions: 5 }],
    trend: [{ category: { key: 'products-beauty-skincare' }, points: [{ week_start: '2026-12-13', rank: 1 }, { week_start: '2026-12-20', rank: 1 }] }],
    co_mentions: [{ id: 'uuid-b', slug: '토리든', name: '토리든', answers: 50 }],
    sources: [{ domain: 'hwahae.co.kr', type: 'directory', answers: 29, questions: 7 }],
    questions: [{ slug: 'q1', text: '스킨케어 추천?', inclusion_rate_4w: 0.5, mean_rank: 1, models: [{ model_id: 'm1', trials: 20, mentions: 10 }, { model_id: 'm2', trials: 20, mentions: 0 }] }],
    regions: [],
  };
  const ovB = {
    meta,
    entity: { id: 'uuid-b', slug: '토리든', name: '토리든', type: 'brand' },
    categories: [{ key: 'products-beauty-skincare', name_ko: '스킨케어', name_en: 'Skincare', level: 3, total: 285, rank: 2, score: 120.0, mentions_4w: 41, questions: 5 }],
    trend: [],
    co_mentions: [{ id: 'uuid-a', slug: 'aestura-2', name: 'Aestura', answers: 50 }],
    sources: [{ domain: 'youtube.com', type: 'social', answers: 18, questions: 6 }],
    questions: [{ slug: 'q1', text: '스킨케어 추천?', inclusion_rate_4w: 0.6, mean_rank: 2, models: [{ model_id: 'm1', trials: 20, mentions: 4 }, { model_id: 'm2', trials: 20, mentions: 2 }] }],
    regions: [],
  };
  const matrix = {
    meta,
    category: { key: 'products-beauty-skincare', name_ko: '스킨케어', name_en: 'Skincare', level: 3 },
    window: { from_week: '2026-11-29', to_week: '2026-12-20' },
    surfaces,
    rows: [
      { id: 'uuid-a', slug: 'aestura-2', name: 'Aestura', rank: 1, pinned: true, cells: [{ model_id: 'm1', trials: 20, mentions: 10 }, { model_id: 'm2', trials: 20, mentions: 6 }], total: { trials: 40, mentions: 16 } },
      { id: 'uuid-b', slug: '토리든', name: '토리든', rank: 2, pinned: true, cells: [{ model_id: 'm1', trials: 20, mentions: 10 }, { model_id: 'm2', trials: 20, mentions: 0 }], total: { trials: 40, mentions: 10 } },
      { id: 'uuid-c', slug: 'other-brand', name: 'Other', rank: 3, cells: [{ model_id: 'm1', trials: 20, mentions: 8 }, { model_id: 'm2', trials: 20, mentions: 7 }], total: { trials: 40, mentions: 15 } },
    ],
  };
  const fakeFetch = async (url) => {
    const u = new URL(url);
    let body;
    if (u.pathname.endsWith('/overview')) body = u.pathname.includes('uuid-a') || u.pathname.includes('aestura-2') ? ovA : ovB;
    else if (u.pathname.endsWith('/matrix')) body = matrix;
    else return new Response(JSON.stringify({ error: 'not found', code: 'NOT_FOUND' }), { status: 404 });
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json', etag: '"x"' } });
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fakeFetch;
  resetSharedClient();
  const env = { GENRANK_API_KEY: 'grk_test_key' };
  try {
    const res = await handlePageRequest(new Request('https://genrank-six-panel.pages.dev/'), env);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /<title>AI 진열장 플레이북 — Aestura vs 토리든 스킨케어 사각지대와 역전 순서 \| GenRank\.com<\/title>/);
    assert.match(html, /<meta property="og:image" content="https:\/\/genrank-six-panel\.pages\.dev\/og\/home\.png"/);
    assert.match(html, /측정 주 <strong>2026-12-20\(일\)<\/strong>/);
    assert.match(html, /10 vs 10|0 vs 6/);
    assert.match(html, /https:\/\/www\.genrank\.com\/ko-kr\/q\/q1/);
    assert.match(html, /이번 주 액션 플랜/);
    assert.match(html, /스킨케어 추천\?/);
    assert.match(html, /완전 사각지대/);
    assert.match(html, /data-save-key="aestura-2-vs-토리든:/);
    assert.doesNotMatch(html, /계산하지 못했어요/);
    assert.doesNotMatch(html, /hidden>미리보기/);
    assert.doesNotMatch(html, /미리보기 스냅샷으로 보여드립니다/);
  } finally {
    globalThis.fetch = originalFetch;
    resetSharedClient();
  }
});

test('페이지별 og:image 파일: OG_PAGES의 모든 이미지가 1200x630 PNG로 존재', async () => {
  const { OG_PAGES } = await import('../lib/og.mjs');
  const keys = Object.keys(OG_PAGES);
  assert.ok(keys.length >= 10);
  for (const [key, url] of Object.entries(OG_PAGES)) {
    const file = path.join(ROOT, 'public', url.replace(/^\//, ''));
    const png = await readFile(file);
    assert.equal(png.slice(0, 8).toString('hex'), '89504e470d0a1a0a', key);
    assert.equal(png.readUInt32BE(16), 1200, key);
    assert.equal(png.readUInt32BE(20), 630, key);
  }
});

test('README: 실제 API 요청 경로·예시 응답·빈 결과/오류 안내·개편 기능이 적혀 있다', async () => {
  const readme = await readFile(path.join(ROOT, 'README.md'), 'utf8');
  assert.match(readme, /GET \/entities\/search\?language=ko&q=Aestura&limit=8/);
  assert.match(readme, /GET \/entities\/aestura-2\/overview\?language=ko/);
  assert.match(readme, /GET \/categories\/products-beauty-skincare\/matrix\?language=ko&limit=15&pin=aestura-2&pin=%ED%86%A0%EB%A6%AC%EB%93%A0/);
  assert.match(readme, /GET \/runs\?language=ko&scope=national&weeks=1/);
  assert.match(readme, /Authorization: Bearer \$GENRANK_API_KEY/);
  assert.match(readme, /빈 결과 · 느린 응답 · API 오류 안내/);
  assert.match(readme, /이번 주 액션 플랜/);
  assert.match(readme, /다시 올 이유/);
  assert.match(readme, /og\/\*\.png/);
  assert.match(readme, /scripts\/test\.mjs#?.*29개|자체 점검 29개/);
});

test('SSR 폴백: API가 429면 스냅샷에 있는 페이지는 미리보기로, 없으면 404·503 안내', async () => {
  const fakeFetch = async (url) => {
    if (String(url).includes('no-such')) {
      return new Response(JSON.stringify({ error: 'not found', code: 'NOT_FOUND' }), { status: 404, headers: { 'content-type': 'application/json' } });
    }
    return new Response(JSON.stringify({ error: 'quota exceeded', code: 'QUOTA_EXCEEDED' }), { status: 429, headers: { 'content-type': 'application/json' } });
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fakeFetch;
  resetSharedClient();
  const env = { GENRANK_API_KEY: 'grk_test_key' };
  try {
    const brand = await handlePageRequest(new Request('http://localhost/b/aestura-2'), env);
    assert.equal(brand.status, 200);
    const html = await brand.text();
    assert.match(html, /미리보기 스냅샷으로 보여드립니다/);
    assert.match(html, /Aestura — AI 진열장 사각지대/);

    const vs = await handlePageRequest(new Request('http://localhost/vs/aestura-2-vs-%ED%86%A0%EB%A6%AC%EB%93%A0'), env);
    assert.equal(vs.status, 200);
    assert.match(await vs.text(), /미리보기 스냅샷으로 보여드립니다/);

    const unknown = await handlePageRequest(new Request('http://localhost/b/no-such-brand'), env);
    assert.equal(unknown.status, 404);
    assert.match(await unknown.text(), /찾지 못했어요/);

    const unavailable = await handlePageRequest(new Request('http://localhost/b/aestura-2?category=nope'), env);
    assert.equal(unavailable.status, 200);

    globalThis.fetch = async () => new Response('boom', { status: 500 });
    resetSharedClient();
    const failed = await handlePageRequest(new Request('http://localhost/b/no-such-brand'), env);
    assert.equal(failed.status, 503);
    assert.match(await failed.text(), /불러오지 못했어요/);
  } finally {
    globalThis.fetch = originalFetch;
    resetSharedClient();
  }
});

test('정적 SEO 자산: og.png(1200x630)·robots.txt·sitemap.xml·첫 화면 메타와 그라데이션 없음', async () => {
  const png = await readFile(path.join(ROOT, 'public', 'og.png'));
  assert.equal(png.slice(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);

  const robots = await readFile(path.join(ROOT, 'public', 'robots.txt'), 'utf8');
  assert.match(robots, /Allow: \//);
  assert.match(robots, /Sitemap: https:\/\/genrank-six-panel\.pages\.dev\/sitemap\.xml/);

  const sitemap = await readFile(path.join(ROOT, 'public', 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /<loc>https:\/\/genrank-six-panel\.pages\.dev\/<\/loc>/);
  assert.match(sitemap, /\/vs\/aestura-2-vs-%ED%86%A0%EB%A6%AC%EB%93%A0/);
  assert.match(sitemap, /\/b\/aestura-2/);
  assert.match(sitemap, /\/c\/products-beauty-skincare/);
  assert.ok((sitemap.match(/<url>/g) || []).length >= 10);

  const index = await readFile(path.join(ROOT, 'public', 'index.html'), 'utf8');
  assert.match(index, /property="og:image" content="https:\/\/genrank-six-panel\.pages\.dev\/og\/home\.png"/);
  assert.match(index, /<link rel="canonical" href="https:\/\/genrank-six-panel\.pages\.dev\/"/);
  assert.match(index, /AI 진열장 플레이북/);
  assert.match(index, /href="\/vs\/aestura-2-vs-/);
  assert.doesNotMatch(index, /🙃|😀|🚀|✨/);

  const css = await readFile(path.join(ROOT, 'public', 'styles.css'), 'utf8');
  assert.doesNotMatch(css, /gradient\(/i); // 그라데이션 금지
  assert.doesNotMatch(css, /backdrop-filter/i); // 유리 상자 금지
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
    // 플레이북: 카테고리 options가 붙은 뒤라야 카테고리 격차까지 계산됨
    assert.equal(battle.defaultFocus, 'b');
    assert.equal(battle.playbook.categoryRows.length, 2);
    assert.equal(battle.playbook.categoryFlips[0].key, 'products-beauty-skincare');
    assert.equal(battle.playbook.categoryFlips[0].rankGap, 1);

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
