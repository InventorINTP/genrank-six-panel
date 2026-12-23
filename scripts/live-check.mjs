/**
 * GenRank.com API 라이브 연결 점검
 *
 *   GENRANK_API_KEY=grk_... node scripts/live-check.mjs
 *   (또는 .env 파일에 GENRANK_API_KEY=... 를 넣고 node scripts/live-check.mjs)
 *
 * 하는 일: 실제 API를 8회 이내로 호출해
 *  - 키가 동작하는지 (요청 한도 헤더 포함)
 *  - 이번 주 한국어 지수 측정 상태 (/runs)
 *  - 질문 영수증 (/questions/{slug}/results)
 *  - 카테고리 영수증 (matrix + citations + rankings + 지난주 rankings)
 *  - 브랜드 영수증 (overview + matrix pin)
 * 를 확인하고 결과를 출력합니다. 키는 출력하지 않습니다.
 */

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGenRankClient } from '../lib/genrank.mjs';
import { computeBrandReceipt, computeCategoryReceipt, computeQuestionReceipt } from '../lib/receipt.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function loadEnv() {
  if (process.env.GENRANK_API_KEY) return process.env.GENRANK_API_KEY;
  try {
    const text = await readFile(path.join(__dirname, '..', '.env'), 'utf8');
    const m = text.match(/^\s*GENRANK_API_KEY\s*=\s*["']?(grk_[^"'\s]+)["']?\s*$/m);
    if (m) return m[1];
  } catch {
    /* .env 없음 */
  }
  return '';
}

const apiKey = await loadEnv();
if (!apiKey) {
  console.error('GENRANK_API_KEY가 없습니다. .env 파일에 넣거나 환경변수로 넘겨 주세요.');
  process.exit(1);
}

const client = createGenRankClient({ apiKey });
const log = (step, message) => console.log(`• ${step}: ${message}`);

try {
  const run = await client.latestRun();
  log('이번 주 측정', run ? `${run.week_start} · ${run.status}` : '응답 없음');
  log('요청 한도', JSON.stringify(client.lastQuota));

  const qSlug = process.argv[2] || 'beauty-skincare-best-general-4';
  const raw = await client.questionResults(qSlug);
  const qrec = computeQuestionReceipt(raw);
  log('질문 영수증', `${qrec.receiptNo} · “${qrec.question.text}” · 1등 ${qrec.firstVotes.map((v) => `${v.name} ${v.count}곳`).join(', ')} · 인용 ${qrec.citations.total}건`);

  const catKey = process.argv[3] || 'products-beauty-skincare';
  const [matrix, citations, rankings] = await Promise.all([client.matrix(catKey, [], { limit: 15 }), client.citations(catKey, { limit: 20, urls: 2 }), client.rankings(catKey, { limit: 50 })]);
  const prev = rankings?.previous_week ? await client.rankings(catKey, { limit: 50, week: rankings.previous_week }) : null;
  const crec = computeCategoryReceipt({ matrix, citations, rankings, prevRankings: prev });
  log('카테고리 영수증', `${crec.receiptNo} · ${crec.category.name} · 1위 ${crec.leaders[0]?.name}(${crec.leaders[0]?.mentions}표) · 반전 ${crec.surfaceChampions.filter((c) => c.upset).length}곳 · 편식 ${crec.monoBrands.length}곳`);

  const brandSlug = process.argv[4] || 'aestura-2';
  const overview = await client.overview(brandSlug);
  const bMatrix = await client.matrix(catKey, [overview.entity.id], { limit: 15 });
  const brec = computeBrandReceipt({ overview, matrix: bMatrix, categoryKey: catKey });
  log('브랜드 영수증', `${brec.receiptNo} · ${brec.entity.name} ${brec.rank}위 · ${brec.mentions}/${brec.trials}회 (${brec.share}%)`);

  log('마지막 한도', JSON.stringify(client.lastQuota));
  console.log('OK — 라이브 GenRank.com API v2 응답으로 영수증 3종이 만들어졌습니다.');
} catch (err) {
  console.error('실패:', err?.name, err?.code || '', err?.message || err);
  process.exit(1);
}
