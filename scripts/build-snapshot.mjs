#!/usr/bin/env node
/**
 * 개발용 도구 — GenRank.com API v2 `/questions/{slug}/results` 원본 응답(probe JSON)에서
 * 오프라인 스냅샷 `lib/snapshot.mjs`를 만듭니다.
 *
 *   node scripts/build-snapshot.mjs ../run_1223/v3
 *
 * <probe dir>에 있어야 하는 파일: q_<question-slug>.json (각각 `question.slug`가 있는 응답)
 *  - 라이브 API 호출이 실패하거나(한도·지연) 새 주차가 아직 없을 때 이 스냅샷으로 화면을 보여 줍니다.
 *  - 스냅샷에는 분석 결과(되묻기 여부·주제·문장)만 담고, API 키는 담지 않습니다.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GALLERY, analyzeQuestion } from '../lib/interview.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const dir = process.argv[2];
if (!dir) {
  console.error('사용법: node scripts/build-snapshot.mjs <probe-json-dir>');
  process.exit(1);
}

const files = fs.readdirSync(dir).filter((f) => f.startsWith('q_') && f.endsWith('.json'));
const bySlug = new Map();
for (const f of files) {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    const slug = raw?.question?.slug;
    if (slug && Array.isArray(raw.responses) && raw.responses.length) bySlug.set(slug, raw);
  } catch (err) {
    console.warn(`건너뜀 ${f}: ${err.message}`);
  }
}

const analyses = [];
for (const g of GALLERY) {
  const raw = bySlug.get(g.slug);
  if (!raw) {
    console.warn(`스냅샷에 없음: ${g.slug}`);
    continue;
  }
  analyses.push(analyzeQuestion(raw));
}

if (!analyses.length) {
  console.error('분석할 질문 응답이 없습니다.');
  process.exit(1);
}

const week = analyses[0].week || null;
const questions = analyses.map((a) => ({
  ...a,
  responses: a.responses.map((r) => ({
    modelId: r.modelId,
    slug: r.slug,
    name: r.name,
    provider: r.provider,
    weight: r.weight,
    followUp: r.followUp,
    askText: r.askText,
    topics: r.topics,
    responseChars: r.responseChars,
    measuredAt: r.measuredAt,
  })),
}));

const out = `/**
 * GenRank.com API v2 오프라인 스냅샷 (자동 생성 — scripts/build-snapshot.mjs)
 *
 * 원본: GenRank.com API v2 \`GET /questions/{slug}/results?language=ko\` — 측정 주 ${week}
 * 라이브 API를 부르지 못할 때만 쓰는 대체 데이터입니다. 브랜드 순위·언급 수는 담지 않았습니다.
 */

export const SNAPSHOT_WEEK = ${JSON.stringify(week)};
export const SNAPSHOT_QUESTION_COUNT = ${questions.length};
export const SNAPSHOT_QUESTIONS = ${JSON.stringify(questions, null, 1)};
`;

fs.writeFileSync(path.join(root, 'lib', 'snapshot.mjs'), out);
const total = questions.reduce((n, q) => n + q.total, 0);
const fu = questions.reduce((n, q) => n + q.followUpCount, 0);
console.log(`lib/snapshot.mjs 생성 — 질문 ${questions.length}개 · 답변 ${total}개 · 되묻기 ${fu}개 · 측정 주 ${week}`);
