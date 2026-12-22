/**
 * 영상 스크립트 숫자 뽑기 — 제작 시점의 최신 에디션으로 대조할 때 실행
 *
 *   GENRANK_API_KEY=grk_... node scripts/video-data.mjs [브랜드A] [브랜드B] [카테고리key]
 *   기본값: Aestura / 토리든 / (공통 카테고리 자동 → 보통 products-beauty-skincare)
 *
 * 출력: 측정 주·방법론 · 종합 순위 상위 5 · AI 서비스별 1위(상위 50개 중) ·
 *       두 브랜드 표심(2:2 등) · AI별 언급 표 · 함께 불린 브랜드 · 인용 출처
 * 이 출력값만 영상 자막·내레이션에 사용하고, 화면에 측정 주와 "출처: GenRank.com"을 표시합니다.
 */

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBattle, chooseCategoryKey, createGenRankClient, pickCategoryOptions } from '../lib/genrank.mjs';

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
  console.error('GENRANK_API_KEY가 없습니다. .env에 넣거나 환경변수로 넘겨 주세요.');
  process.exit(1);
}

const brandA = process.argv[2] || 'Aestura';
const brandB = process.argv[3] || '토리든';
const wantedCategory = process.argv[4] || null;

const client = createGenRankClient({ apiKey });

try {
  const [sa, sb] = await Promise.all([client.search(brandA), client.search(brandB)]);
  const ea = (sa.entities || [])[0];
  const eb = (sb.entities || [])[0];
  if (!ea || !eb) throw new Error(`검색 결과 없음: ${!ea ? brandA : brandB}`);

  const [aOv, bOv] = await Promise.all([client.overview(ea.id), client.overview(eb.id)]);
  const { options } = pickCategoryOptions(aOv, bOv);
  const key = chooseCategoryKey(options, wantedCategory);
  if (!key) throw new Error('공통 카테고리가 없습니다.');

  const matrix = await client.matrix(key, [aOv.entity.id, bOv.entity.id], { limit: 50 });
  const battle = buildBattle({ aOverview: aOv, bOverview: bOv, categoryKey: key, matrix, mode: 'live' });

  const catName = battle.category.name;
  console.log(`\n=== AI 6인 심사단 · 영상 숫자 시트 ===`);
  console.log(`카테고리: ${catName} (${key}) · 브랜드 ${battle.a.total ?? '?'}개 · 측정 주 ${battle.meta.week_start} · 방법론 v${battle.meta.methodology_version} · 출처: GenRank.com`);

  console.log(`\n[종합 상위 5]`);
  for (const row of battle.categoryTop) {
    console.log(`  ${row.rank}. ${row.name}${row.isA ? '  ← A' : ''}${row.isB ? '  ← B' : ''}`);
  }
  console.log(`  (${battle.a.name}: ${battle.a.rank ?? '-'}위 · ${battle.a.score ?? '-'}점 / ${battle.b.name}: ${battle.b.rank ?? '-'}위 · ${battle.b.score ?? '-'}점)`);

  console.log(`\n[AI 서비스별 1위 — 상위 ${matrix.rows.length}개 브랜드 중 최다 언급]`);
  const rows = matrix.rows || [];
  for (const s of matrix.surfaces) {
    let best = -1;
    let tops = [];
    for (const r of rows) {
      const cell = (r.cells || []).find((c) => c.model_id === s.model_id);
      const m = cell?.mentions ?? 0;
      if (m > best) {
        best = m;
        tops = [r.name];
      } else if (m === best && m > 0) {
        tops.push(r.name);
      }
    }
    console.log(`  - ${s.name}: ${tops.join(' · ')} (${best}번)`);
  }

  console.log(`\n[표심: ${battle.a.name} vs ${battle.b.name}] — 답변 ${battle.surfaces[0]?.trials ?? '?'}개 중 언급된 답변 수`);
  for (const s of battle.surfaces) {
    console.log(`  - ${s.name}: ${s.mentionsA} vs ${s.mentionsB} → ${s.winner === 'tie' ? (s.tieKind === 'none' ? '둘 다 0' : '동점') : s.winner === 'a' ? battle.a.name : battle.b.name}`);
  }
  console.log(`  ⇒ ${battle.tally.a} : ${battle.tally.b} (동점 ${battle.tally.tie}곳) · ${battle.winner === 'tie' ? '무승부' : battle.winner === 'a' ? battle.a.name + ' 우세' : battle.b.name + ' 우세'}`);

  console.log(`\n[AI 서비스별 언급 표]`);
  const order = matrix.surfaces.map((s) => s.model_id);
  for (const r of rows.slice(0, 15)) {
    const nums = order.map((id) => (r.cells || []).find((c) => c.model_id === id)?.mentions ?? 0);
    console.log(`  ${r.rank ?? '-'}위 ${r.name}: ${nums.join(' / ')}`);
  }
  console.log(`  (열 순서: ${matrix.surfaces.map((s) => s.name).join(' / ')})`);

  const co = (entity) => (entity.coMentions.top || []).map((x) => `${x.name} ${x.answers}`).join(', ') || '없음';
  console.log(`\n[함께 언급된 브랜드]`);
  console.log(`  - ${battle.a.name}: ${co(battle.a)}`);
  console.log(`  - ${battle.b.name}: ${co(battle.b)}`);
  console.log(`  - 두 브랜드가 함께 불린 답변: ${battle.together ?? '기록 없음'}`);

  console.log(`\n[${battle.a.name}를 언급한 답변이 인용한 출처]`);
  console.log(`  ${battle.a.sources.map((s) => `${s.domain} ${s.answers}`).join(' · ') || '없음'}`);
  console.log(`\n[${battle.b.name}를 언급한 답변이 인용한 출처]`);
  console.log(`  ${battle.b.sources.map((s) => `${s.domain} ${s.answers}`).join(' · ') || '없음'}`);
  console.log(`\n※ 화면 자막에 "측정 주 ${battle.meta.week_start} · 방법론 v${battle.meta.methodology_version} · 출처: GenRank.com" 을 넣으세요.`);
} catch (err) {
  console.error(`실패 [${err.code || 'ERROR'}]: ${err.message}`);
  process.exit(1);
}
