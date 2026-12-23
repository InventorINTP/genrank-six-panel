#!/usr/bin/env node
/**
 * 개발용 도구 — 오프라인 스냅샷(lib/demo-data.mjs, 2026-12-20 주 GenRank.com API 응답)에서
 * 페이지별 Open Graph 이미지 문구(scripts/og-data.json)를 만듭니다.
 *
 *   node scripts/build-og-data.mjs
 *   python3 scripts/og-pages.py      # → public/og/*.png
 */

import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEMO_DATA } from '../lib/demo-data.mjs';
import { brandFindings, categoryFindings, questionFindings, shortModel } from '../public/render.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, 'og-data.json');

const strip = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

const OUT_NAME = {
  'b/aestura-2': 'b-aestura-2',
  'b/토리든': 'b-toriden',
  'b/라운드랩': 'b-roundlab',
  'b/dr-g': 'b-dr-g',
  'b/설화수': 'b-seolhwasu',
  'b/iope': 'b-iope',
  'b/아누아': 'b-anua',
  'b/la-roche-posay-2': 'b-laroche-posay',
};

const data = {};
const stampOf = (week) => `${String(week || '').slice(5).replace('-', '.')} 검증`;

// 홈 — 대표 질문 영수증의 요약
{
  const rec = DEMO_DATA.questions['beauty-skincare-best-general-4'];
  const f = questionFindings(rec);
  data.home = {
    out: 'home',
    kind: 'home',
    kicker: `GenRank.com 데이터 · 측정 주 ${rec.week}(일)`,
    title: 'AI가 쓴 내 소비 영수증',
    sub1: `“${rec.question.text}”`,
    sub2: strip(f[0]?.title || ''),
    lines: rec.firstVotes.slice(0, 3).map((v) => [v.name, `${v.count}곳`]),
    no: rec.receiptNo,
    week: rec.week,
    stamp: stampOf(rec.week),
    url: '/',
  };
}

for (const [slug, rec] of Object.entries(DEMO_DATA.questions)) {
  const f = questionFindings(rec);
  data[`q/${slug}`] = {
    out: `q-${slug}`,
    kind: 'question',
    kicker: `질문 영수증${rec.category ? ` · ${rec.category.name}` : ''} · 측정 주 ${rec.week}(일)`,
    title: `“${rec.question.text}”`,
    sub1: strip(f[0]?.title || ''),
    sub2: strip(f[1]?.title || ''),
    lines: rec.firstVotes.slice(0, 3).map((v) => [v.name, `${v.count}곳`]),
    no: rec.receiptNo,
    week: rec.week,
    stamp: stampOf(rec.week),
    url: `/q/${slug}`,
  };
}

for (const [key, rec] of Object.entries(DEMO_DATA.categories)) {
  const f = categoryFindings(rec);
  data[`c/${key}`] = {
    out: `c-${key}`,
    kind: 'category',
    kicker: `카테고리 영수증 · ${rec.category.name} · 측정 주 ${rec.week}(일)`,
    title: `${rec.category.name} — 이번 주 가장 많이 불린 브랜드`,
    sub1: strip(f[0]?.title || ''),
    sub2: strip(f[1]?.title || ''),
    lines: rec.leaders.slice(0, 4).map((r) => [r.name, `${r.mentions}표 ${Math.round(r.share * 10) / 10}%`]),
    no: rec.receiptNo,
    week: rec.week,
    stamp: stampOf(rec.week),
    url: `/c/${key}`,
  };
}

for (const [slug, rec] of Object.entries(DEMO_DATA.brands)) {
  const f = brandFindings(rec);
  const cells = rec.cells.slice().sort((a, b) => b.mentions - a.mentions).slice(0, 3);
  data[`b/${slug}`] = {
    out: OUT_NAME[`b/${slug}`],
    kind: 'brand',
    kicker: `브랜드 영수증 · ${rec.category.name} · 측정 주 ${rec.week}(일)`,
    title: `${rec.entity.name} — 이번 주 AI 6곳이 부른 방식`,
    sub1: strip(f[0]?.title || ''),
    sub2: strip(f[1]?.title || ''),
    lines: cells.map((c) => [shortModel(c.name), `${c.mentions}/${c.trials ?? '-'}회`]),
    no: rec.receiptNo,
    week: rec.week,
    stamp: stampOf(rec.week),
    url: `/b/${encodeURIComponent(slug)}`,
  };
}

await writeFile(OUT, JSON.stringify(data, null, 1) + '\n', 'utf8');
console.log('wrote scripts/og-data.json', Object.keys(data).length, 'pages');
