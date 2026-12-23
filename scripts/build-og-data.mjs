#!/usr/bin/env node
/**
 * 개발용 도구 — 오프라인 스냅샷(lib/snapshot.mjs)에서 페이지별 Open Graph 이미지 문구
 * (scripts/og-data.json)를 만듭니다.
 *
 *   node scripts/build-og-data.mjs
 *   python3 scripts/og-pages.py      # → public/og/*.png (19장)
 */

import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SNAPSHOT_QUESTIONS, SNAPSHOT_WEEK } from '../lib/snapshot.mjs';
import { summarizeQuestions, weekLabel, headlineHook } from '../lib/interview.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, 'og-data.json');

const summary = summarizeQuestions(SNAPSHOT_QUESTIONS, SNAPSHOT_WEEK);
const week = summary.week || SNAPSHOT_WEEK;
const hook = headlineHook(summary);
const data = {};

data.home = {
  out: 'home',
  kicker: `GenRank.com 실측 · 측정 주 ${weekLabel(week)}`,
  title: 'AI 스무고개',
  sub1: hook || 'AI가 먼저 묻는 질문부터 답해 둡니다',
  sub2: `화장품 질문 ${summary.totals.questions}개 · AI 6곳 답변 ${summary.totals.answers}개 중 ${summary.totals.followUps}개(${summary.totals.rate}%)가 되물었습니다`,
  stamp: '스무고개',
  url: '/',
};

for (const q of summary.questions) {
  data[`q/${q.slug}`] = {
    out: `q-${q.slug}`,
    kicker: `질문 면접 · ${q.categoryName} · 측정 주 ${weekLabel(week)}`,
    title: `“${q.text}”`,
    sub1: `AI 6곳의 답변 ${q.total}개 중 ${q.followUpCount}개가 되물었습니다`,
    sub2: q.topics.length ? `많이 묻는 것: ${q.topics.slice(0, 3).map((t) => `${t.label} ${t.count}`).join(' · ')}` : '되묻지 않고 추천 목록을 정리했습니다',
    stamp: `${q.followUpCount}/6`,
    url: `/q/${q.slug}`,
  };
}

for (const m of summary.models) {
  data[`ai/${m.slug}`] = {
    out: `ai-${m.slug}`,
    kicker: `AI 면접관 · 측정 주 ${weekLabel(week)}`,
    title: m.name,
    sub1: `질문 ${m.questions}개 중 ${m.followUps}번 되물었습니다`,
    sub2: m.topics.length ? `주로 묻는 것: ${m.topics.slice(0, 3).map((t) => `${t.label} ${t.count}`).join(' · ')}` : '되묻지 않고 표·목록으로 정리합니다',
    stamp: `${m.followUps}/${m.questions}`,
    url: `/ai/${m.slug}`,
  };
}

for (const c of summary.categories) {
  data[`c/${c.key}`] = {
    out: `c-${c.key}`,
    kicker: `카테고리 · 측정 주 ${weekLabel(week)}`,
    title: `${c.name} — AI가 되묻는 것`,
    sub1: `질문 ${c.questions.length}개 · 답변 ${c.answers}개 중 ${c.followUps}개(${c.rate}%)가 되물었습니다`,
    sub2: c.questions.slice(0, 2).map((q) => `“${q.text}”`).join(' · '),
    stamp: `${c.followUps}/${c.answers}`,
    url: `/c/${c.key}`,
  };
}

await writeFile(OUT, JSON.stringify(data, null, 1) + '\n', 'utf8');
console.log('wrote scripts/og-data.json', Object.keys(data).length, 'pages');
