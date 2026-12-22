/**
 * GenRank.com API 라이브 연결 점검 (12/21 API 키를 받은 뒤 실행)
 *
 *   GENRANK_API_KEY=grk_... node scripts/live-check.mjs
 *   (또는 .env 파일에 GENRANK_API_KEY=... 를 넣고 node scripts/live-check.mjs)
 *
 * 하는 일: 실제 API를 5번 이내로 호출해
 *  - 키가 동작하는지 (요청 한도 헤더 포함)
 *  - 이번 주 한국어 지수 측정 상태 (/runs)
 *  - 엔티티 검색 → overview → 카테고리 matrix → 표심 계산이 끝까지 되는지
 * 를 확인하고 결과를 출력합니다. 키는 출력하지 않습니다.
 */

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGenRankClient, pickCategoryOptions, chooseCategoryKey, buildBattle } from '../lib/genrank.mjs';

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

function log(step, message) {
  console.log(`• ${step}: ${message}`);
}

try {
  const run = await client.latestRun();
  log('이번 주 측정', run ? `${run.week_start} · ${run.status} · 질문 ${run.questions_completed ?? '?'}/${run.questions_total ?? '?'}` : '응답 없음');
  log('요청 한도', JSON.stringify(client.lastQuota));

  const qa = process.argv[2] || 'Aestura';
  const qb = process.argv[3] || '토리든';

  const sa = await client.search(qa);
  const sb = await client.search(qb);
  const ea = (sa.entities || [])[0];
  const eb = (sb.entities || [])[0];
  if (!ea || !eb) throw new Error(`검색 결과 없음: ${!ea ? qa : qb}`);
  log('검색', `${ea.name} (${ea.id}) / ${eb.name} (${eb.id})`);

  const [aOv, bOv] = await Promise.all([client.overview(ea.id), client.overview(eb.id)]);
  log('overview', `${aOv.entity.name}: 카테고리 ${aOv.categories.length}개 / ${bOv.entity.name}: 카테고리 ${bOv.categories.length}개`);

  const { options } = pickCategoryOptions(aOv, bOv);
  if (!options.length) throw new Error('공통 카테고리가 없습니다. 다른 두 브랜드로 시도해 보세요.');
  const key = chooseCategoryKey(options, null);
  log('공통 카테고리', options.map((o) => `${o.name}(${o.total}개·${o.rankA}위/${o.rankB}위)`).join(', ') + ` → 선택: ${key}`);

  const matrix = await client.matrix(key, [aOv.entity.id, bOv.entity.id]);
  log('matrix', `${matrix.surfaces.length}개 AI 서비스 · 행 ${matrix.rows.length}개 · 측정 주 ${matrix.meta?.week_start}`);

  const battle = buildBattle({ aOverview: aOv, bOverview: bOv, categoryKey: key, matrix, mode: 'live' });
  console.log('\n표심 결과:');
  for (const s of battle.surfaces) {
    console.log(`  - ${s.name}: ${battle.a.name} ${s.mentionsA} / ${battle.b.name} ${s.mentionsB} (답변 ${s.trials}개 중) → ${s.winner === 'tie' ? '동점' : s.winner === 'a' ? battle.a.name : battle.b.name}`);
  }
  console.log(`  ⇒ ${battle.tally.a} : ${battle.tally.b} (동점 ${battle.tally.tie}) · 측정 주 ${battle.meta.week_start} · 방법론 v${battle.meta.methodology_version} · 출처: GenRank.com`);

  const pb = battle.playbook;
  console.log(`\n진열장 사각지대(기본 기준: ${pb.focusName}):`);
  console.log(`  - 완전 사각지대 ${pb.counts.blind}곳 · 뒤짐 ${pb.counts.trail}곳 · 동점 ${pb.counts.level}곳 · 둘 다 0 ${pb.counts.open}곳`);
  if (pb.flipPriority[0]) {
    const f = pb.flipPriority[0];
    console.log(`  - 역전 1순위: ${f.name} (+${f.needed}개 답변, ${f.focusMentions} vs ${f.rivalMentions})`);
  }
  if (pb.categoryFlips[0]) console.log(`  - 역전 카테고리 1순위: ${pb.categoryFlips[0].name} (${pb.categoryFlips[0].rankGap}계단)`);
  console.log('\n라이브 연결 정상');
} catch (err) {
  console.error(`\n라이브 점검 실패 [${err.code || 'ERROR'}]: ${err.message}`);
  if (err.status) console.error(`HTTP ${err.status}${err.retryAfter ? ` · Retry-After ${err.retryAfter}s` : ''}`);
  process.exit(1);
}
