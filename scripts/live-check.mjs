/**
 * GenRank.com API 라이브 연결 점검
 *
 *   GENRANK_API_KEY=grk_... node scripts/live-check.mjs
 *   (또는 .env 파일에 GENRANK_API_KEY=... 를 넣고 node scripts/live-check.mjs)
 *
 * 하는 일: 실제 API를 2회만 호출해
 *  - 이번 주 한국어 지수 측정 주 (/runs?scope=national&weeks=1)
 *  - 질문 1개의 답변 원문 (/questions/{slug}/results) → 되묻기 분석이 되는지
 * 를 확인하고 결과를 출력합니다. 키는 출력하지 않습니다.
 */

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGenRankClient } from '../lib/genrank.mjs';
import { analyzeQuestion } from '../lib/interview.mjs';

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

  const slug = process.argv[2] || 'beauty-skincare-best-general-4';
  const raw = await client.questionResults(slug);
  const q = analyzeQuestion(raw);
  log('질문', `“${q.text}” · 측정 주 ${q.week} · 방법론 v${q.methodology}`);
  log('되묻기', `답변 ${q.total}개 중 ${q.followUpCount}개(${q.followUpRate}%) · 주제 ${q.topics.map((t) => `${t.label} ${t.count}`).join(', ') || '없음'}`);
  const sample = q.responses.find((r) => r.followUp);
  if (sample) log('예시 문장', `${sample.name}: ${sample.askText}`);

  log('마지막 한도', JSON.stringify(client.lastQuota));
  console.log('OK — 라이브 GenRank.com API v2 응답으로 스무고개 분석이 만들어졌습니다.');
} catch (err) {
  console.error('실패:', err?.name, err?.code || '', err?.message || err);
  process.exit(1);
}
