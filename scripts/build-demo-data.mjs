#!/usr/bin/env node
/**
 * 개발용 도구 — 라이브 GenRank.com API 응답(probe JSON)에서 오프라인 미리보기 스냅샷
 * (lib/demo-data.mjs)을 만듭니다. 런타임에는 쓰지 않습니다.
 *
 *   node scripts/build-demo-data.mjs <probe-json-dir>
 *
 * <probe-json-dir>에 있어야 하는 파일 (2026-12-20 주 GenRank.com API v2 응답):
 *   q_<slug>.json · matrix_<name>.json · citations_<name>.json · rankings_<name>_w52.json · rankings_<name>_w51.json · overview_<slug>.json
 */

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeBrandReceipt, computeCategoryReceipt, computeQuestionReceipt } from '../lib/receipt.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const srcDir = process.argv[2];
if (!srcDir) {
  console.error('사용법: node scripts/build-demo-data.mjs <probe-json-dir>');
  process.exit(1);
}

const readJson = async (name) => JSON.parse(await readFile(path.join(srcDir, name), 'utf8'));

const QUESTION_SLUGS = [
  'beauty-skincare-best-general-4',
  'skincare-products-sensitive-skin-ko',
  'skincare-products-deliver-results-budget-ko',
  'beauty-skincare-best-general-5',
  'beauty-skincare-best-general-6',
  'beauty-cleansing-best-general-5',
  'beauty-mens-best-general',
  'beauty-derma-best-general',
];

const CATEGORY_FILES = [
  ['products-beauty-skincare', 'skincare'],
  ['products-beauty-cleansing', 'cleansing'],
  ['products-beauty-mens', 'mens'],
];

const BRAND_SLUGS = ['aestura-2', '토리든', '라운드랩', 'dr-g', '설화수', 'iope', '아누아', 'la-roche-posay-2'];

const questions = {};
for (const slug of QUESTION_SLUGS) {
  const raw = await readJson(`q_${slug}.json`);
  questions[slug] = computeQuestionReceipt(raw);
}

const categories = {};
for (const [key, name] of CATEGORY_FILES) {
  const matrix = await readJson(`matrix_${name}.json`);
  const citations = await readJson(`citations_${name}.json`);
  const rankings = await readJson(`rankings_${name}_w52.json`);
  const prevRankings = await readJson(`rankings_${name}_w51.json`);
  categories[key] = computeCategoryReceipt({ matrix, citations, rankings, prevRankings });
}

const brands = {};
for (const slug of BRAND_SLUGS) {
  const fileName = slug === 'aestura-2' ? 'overview_aestura.json' : `overview_${slug}.json`;
  const overview = await readJson(fileName);
  const matrix = await readJson('matrix_skincare.json');
  brands[slug] = computeBrandReceipt({ overview, matrix, categoryKey: 'products-beauty-skincare' });
}

const out = {
  generatedFrom: 'GenRank.com API v2 응답 (2026-12-20 측정 주, 2026-12-23 조회)',
  notice: 'API 키가 연결되지 않아 2026-12-20 주 공개 API 응답으로 만든 미리보기 스냅샷입니다. 실제 배포에서는 라이브 데이터를 씁니다.',
  weekStart: '2026-12-20',
  questions,
  categories,
  brands,
};

const text = `/**
 * 오프라인 미리보기 스냅샷 (DEMO 모드 · 테스트용).
 * scripts/build-demo-data.mjs 가 GenRank.com API v2 응답(2026-12-20 측정 주)으로 만든 계산 결과입니다.
 * API 키가 설정된 실제 배포에서는 이 파일을 쓰지 않습니다. 출처: GenRank.com
 */

export const DEMO_NOTICE = ${JSON.stringify(out.notice)};
export const DEMO_WEEK_START = ${JSON.stringify(out.weekStart)};
export const DEMO_DATA = ${JSON.stringify(out)};
`;
await writeFile(path.join(ROOT, 'lib', 'demo-data.mjs'), text, 'utf8');
console.log('wrote lib/demo-data.mjs', `${(text.length / 1024).toFixed(1)}KB`, 'questions', Object.keys(questions).length, 'categories', Object.keys(categories).length, 'brands', Object.keys(brands).length);
