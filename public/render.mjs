/**
 * AI 스무고개 — 화면 HTML 렌더러 (의존성 없음)
 *
 * 서버(Cloudflare Pages Functions · Node server.mjs)가 첫 HTML을 통째로 만듭니다.
 * 모든 숫자는 GenRank.com API v2 응답의 response_text에서 lib/interview.mjs의 규칙으로 센 값입니다.
 *
 * v4.1 「AI 스무고개」의 세 가지 원칙
 *  1. 첫 화면은 1초 만에: 「올리브영 가기 전 · AI에 묻기 10초 전 · 6칸 고르고 복붙」 + 이번 주 가장 의외인 실측 한 줄.
 *  2. 실측 데이터 블록마다 바로 옆에 GenRank.com 원본 질문·카테고리 링크(src-btn · src-inline, target=_blank rel=noopener).
 *  3. 다시 찾아올 이유: 이번 주 스무고개 판(1위·지난 판 대비·다음 판 D-day) + 「내 스무고개 카드」 주소(/card?...) 저장·공유.
 */

import {
  nextEditionInfo,
  weekLabel,
  genrankQuestionUrl,
  genrankCategoryUrl,
  GALLERY,
  CATEGORIES,
  HOME_DEFAULT_SLUG,
  SHEET_FIELDS,
  PRESETS,
  headlineHook,
  topTopicGap,
  buildPrompt,
} from '../lib/interview.mjs';

export const SITE_NAME = 'AI 스무고개';
export const SITE_TAGLINE = '화장품 추천 전, AI가 먼저 묻는 질문부터 답해 둡니다';
const DASH = '—';

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

export function clampText(value, max = 300) {
  const s = String(value || '').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function pct(n) {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return DASH;
  return `${Math.round(Number(n) * 10) / 10}%`;
}

/** GenRank.com의 AI 서비스 6곳 이름 줄임말 (화면 문장용) */
const SHORT_MODEL = {
  'Claude Haiku 5.5': 'Claude',
  'GPT-6 Luna': 'GPT-6',
  'Gemini 3.5 Flash-Lite': 'Gemini',
  'Google AI Overviews': 'Google AI 개요',
  'Naver AI Tab': '네이버 AI탭',
  'Naver AI Briefing': '네이버 AI 브리핑',
};
export function shortModel(name) {
  return SHORT_MODEL[name] || String(name || '');
}

export function nextEditionText(weekStart, now = new Date()) {
  const ne = nextEditionInfo(weekStart, now);
  if (!ne) return '';
  return ne.daysLeft > 0 ? `다음 판 ${ne.label} 00:00 KST까지 D-${ne.daysLeft}` : `다음 판 ${ne.label} 00:00 KST부터 새 판`;
}

function editionShort(weekStart, now = new Date()) {
  const ne = nextEditionInfo(weekStart, now);
  if (!ne) return '';
  return ne.daysLeft > 0 ? `다음 판 D-${ne.daysLeft}` : '새 판';
}

function noticeHtml(notice) {
  return notice ? `<p class="notice" role="status">${esc(notice)}</p>` : '';
}

function extLink(url, text, cls = '') {
  return `<a${cls ? ` class="${cls}"` : ''} href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;
}

/* ------------------------------------------------------------------ */
/* GenRank.com 원본 링크 — 데이터 블록 바로 옆에 두는 링크                 */
/* ------------------------------------------------------------------ */

/** 큼직한 버튼형 GenRank.com 원본 링크 */
function genrankBtn(url, label, { big = false } = {}) {
  return `<a class="src-btn${big ? ' src-btn-big' : ''}" href="${esc(url)}" target="_blank" rel="noopener" data-genrank="1">${esc(label)} <span aria-hidden="true">→</span></a>`;
}

/** 데이터 옆에 붙는 한 줄 GenRank.com 원본 링크 */
function genrankInline(url, label) {
  return `<a class="src-inline" href="${esc(url)}" target="_blank" rel="noopener" data-genrank="1">${esc(label)} <span aria-hidden="true">→</span></a>`;
}

function genrankCategoriesLine(prefix = 'GenRank.com 원본 카테고리') {
  const links = CATEGORIES.map((c) => genrankInline(genrankCategoryUrl(c.key), `${c.name}`)).join(' · ');
  return `<p class="block-src"><span class="block-src-label">${esc(prefix)}:</span> ${links}</p>`;
}

/* ------------------------------------------------------------------ */
/* 공통 껍데기                                                         */
/* ------------------------------------------------------------------ */

export function renderShell({ title, description, canonical, origin, ogImage, ogAlt, body, noindex = false, scripts = ['/app.js'] }) {
  const image = ogImage || `${origin}/og.png`;
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="robots" content="${noindex ? 'noindex,follow' : 'index,follow'}" />
  <link rel="canonical" href="${esc(canonical)}" />
  <meta name="theme-color" content="#e7e3d8" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="${esc(SITE_NAME)}" />
  <meta property="og:locale" content="ko_KR" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonical)}" />
  <meta property="og:image" content="${esc(image)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${esc(ogAlt || `${SITE_NAME} — ${SITE_TAGLINE}`)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${esc(image)}" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="preload" href="/fonts/PretendardVariable.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="stylesheet" href="/styles.css" />
</head>
<body>
  <a class="skip-link" href="#main">본문으로 건너뛰기</a>
  <header class="site-header">
    <a class="site-brand" href="/" aria-label="${esc(SITE_NAME)} 처음으로">
      <span class="site-mark" aria-hidden="true">?</span>
      <span class="site-name">${esc(SITE_NAME)}</span>
    </a>
    <nav class="site-nav" aria-label="주요 링크">
      <a href="/#sheet">스무고개</a>
      <a href="/#questions">질문별</a>
      <a href="/#ais">AI 6곳</a>
      <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a>
    </nav>
  </header>
  <main id="main" class="page">
    ${body}
  </main>
  <footer class="site-footer">
    <p class="footer-source">데이터: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> API v2 · <strong>출처: GenRank.com</strong></p>
    <p class="fine">AI 답변의 '되묻기' 판별·주제 묶음은 이 서비스가 정한 규칙으로 센 값이며 GenRank.com의 공식 지표가 아닙니다. AI 추천은 제품 품질이나 판매량 순위가 아닙니다. 이 서비스는 GenRank.com 개발·영상 공모전 2027 참가작이며 GenRank.com의 공식 서비스가 아닙니다.</p>
  </footer>
  ${scripts.map((src) => `<script type="module" src="${esc(src)}"></script>`).join('\n  ')}
</body>
</html>`;
}

/* ------------------------------------------------------------------ */
/* 스무고개 카드 (폼)                                                  */
/* ------------------------------------------------------------------ */

function topicCount(question, key) {
  const t = (question.topics || []).find((x) => x.key === key);
  return t ? t.count : 0;
}

function hintText(question, field) {
  const c = topicCount(question, field.topic);
  return c > 0 ? `이 질문에 AI 6곳 중 ${c}곳이 물었어요` : '이 질문에서는 아무도 묻지 않았어요';
}

function renderSheetForm({ questions, defaultSlug, initialAnswers = null }) {
  const init = initialAnswers || {};
  const initialSlug = init.questionSlug || defaultSlug;
  const defaultQ = questions.find((q) => q.slug === initialSlug) || questions.find((q) => q.slug === defaultSlug) || questions[0];
  const qOpts = questions
    .map((q) => {
      const id = `q-${q.slug}`;
      return `<label class="opt opt-q" for="${esc(id)}"><input type="radio" id="${esc(id)}" name="questionSlug" value="${esc(q.slug)}"${q.slug === defaultQ.slug ? ' checked' : ''} /><span>${esc(q.text)}</span></label>`;
    })
    .join('\n        ');

  const fields = SHEET_FIELDS.map((f, i) => {
    const type = f.style === 'multi' ? 'checkbox' : 'radio';
    const isChecked = (option) =>
      f.style === 'multi' ? Array.isArray(init[f.key]) && init[f.key].includes(option.value) : init[f.key] === option.value;
    const opts = f.options
      .map((o, j) => {
        const id = `f-${f.key}-${j}`;
        return `<label class="opt" for="${esc(id)}"><input type="${type}" id="${esc(id)}" name="${esc(f.key)}" value="${esc(o.value)}" data-field="${esc(f.key)}"${isChecked(o) ? ' checked' : ''} /><span>${esc(o.label)}</span></label>`;
      })
      .join('\n        ');
    const note = f.style === 'multi' ? `여러 개 (최대 ${f.max}개)` : '하나만';
    return `<fieldset class="field" data-field-wrap="${esc(f.key)}">
      <legend class="field-head">
        <span class="field-check" aria-hidden="true"></span>
        <span class="field-no">${String(i + 2).padStart(2, '0')}</span>
        <span class="field-label">${esc(f.label)}</span>
        <span class="field-note">${esc(note)}</span>
        <span class="field-hint" data-hint-for="${esc(f.topic)}">${esc(hintText(defaultQ, f))}</span>
      </legend>
      <div class="opts">
        ${opts}
      </div>
    </fieldset>`;
  }).join('\n    ');

  return `<form class="sheet-form" id="sheetForm" novalidate>
    <fieldset class="field field-question" data-field-wrap="questionSlug">
      <legend class="field-head">
        <span class="field-check" aria-hidden="true"></span>
        <span class="field-no">01</span>
        <span class="field-label">어떤 질문을 하시나요?</span>
        <span class="field-note">하나만</span>
      </legend>
      <div class="opts opts-q">
        ${qOpts}
      </div>
    </fieldset>
    ${fields}
  </form>`;
}

/** 고른 칸 수(0~6) — 질문 1 + 다섯 칸 */
function countAnswered(answers = {}) {
  const a = answers || {};
  let n = 0;
  if (a.questionSlug) n += 1;
  if (a.skinType) n += 1;
  if ((a.concerns || []).length) n += 1;
  if (a.budget) n += 1;
  if ((a.products || []).length) n += 1;
  if ((a.uses || []).length) n += 1;
  return n;
}

function ticksHtml(filled = 0) {
  return Array.from({ length: 6 }, (_, i) => `<i class="tick${i < filled ? ' is-on' : ''}" data-tick="${i + 1}"></i>`).join('');
}
const PRESET_BUTTONS = PRESETS.map(
  (p, i) => `<button type="button" class="preset" data-preset="${i}"><strong>${esc(p.when)}</strong><span>${esc(p.who)}</span></button>`,
).join('\n      ');

/* ------------------------------------------------------------------ */
/* 이번 주 스무고개 판 (주간 변화 · 다음 판)                              */
/* ------------------------------------------------------------------ */

function renderWeeklyBlock({ summary, previous = null, now = new Date() }) {
  const week = summary.week;
  const gap = topTopicGap(summary);
  const next = nextEditionInfo(week, now);
  const prevSummary = previous?.summary || null;
  const prevWeek = previous?.week || null;
  const prevGap = prevSummary ? topTopicGap(prevSummary) : null;
  const t = summary.totals;

  const firstLine = gap
    ? `<strong>${esc(gap.first.label)} ${gap.first.count}회</strong>${gap.second ? ` <span class="muted">— 2위 ${esc(gap.second.label)} ${gap.second.count}회와 ${gap.gap}회 차</span>` : ''}`
    : '집계된 되묻기가 없습니다';

  let prevLine;
  if (prevSummary && prevGap?.first) {
    const oldFirst = prevGap.first;
    const newFirst = gap?.first;
    const same = newFirst && oldFirst.key === newFirst.key;
    const diff = newFirst ? newFirst.count - oldFirst.count : null;
    const diffText = diff === null ? '' : ` (${diff === 0 ? '그대로' : `${diff > 0 ? '+' : ''}${diff}회`})`;
    const oldRate = prevSummary.totals.rate;
    prevLine = `지난 판(${esc(weekLabel(prevWeek))}) 1위 <strong>${esc(oldFirst.label)} ${oldFirst.count}회</strong> → ${same ? '이번 판도 1위 <strong>같음</strong>' : `이번 판 1위 <strong>${esc(newFirst ? newFirst.label : '')}</strong>로 바뀜`}${esc(diffText)} <span class="muted">· 전체 되묻기 ${pct(oldRate)} → ${pct(t.rate)}</span>`;
  } else if (prevWeek) {
    prevLine = `지난 판(${esc(weekLabel(prevWeek))}) 기록을 아직 불러오지 못했습니다 — 이번 판만 보여드리고 다음 판에 다시 비교합니다.`;
  } else {
    prevLine = `지난 판 기록이 없어 이번 판부터 비교를 시작합니다 — 다음 판(${esc(next?.label || '')})에 <strong>1위가 바뀌었는지</strong> 여기서 바로 보여드립니다.`;
  }

  const nextLine = next
    ? next.daysLeft > 0
      ? `<strong>${esc(next.label)} 00:00 KST</strong>까지 <strong class="dday">D-${next.daysLeft}</strong> <span class="muted">— 새 질문이 측정되면 다음 판에 자동으로 더해집니다</span>`
      : `새 판이 열렸습니다 — 새로고침하면 이번 주 값으로 다시 계산됩니다`
    : '';

  return `<section class="weekly" id="weekly" aria-labelledby="weeklyTitle">
      <div class="weekly-head">
        <h2 class="weekly-title" id="weeklyTitle">이번 주 스무고개 판</h2>
        <span class="weekly-week">측정 주 <strong>${esc(weekLabel(week))}</strong></span>
      </div>
      <dl class="weekly-lines">
        <div class="weekly-line"><dt>이번 주 1위</dt><dd>${firstLine}</dd></div>
        <div class="weekly-line"><dt>지난 판 대비</dt><dd>${prevLine}</dd></div>
        <div class="weekly-line"><dt>다음 판</dt><dd>${nextLine}</dd></div>
      </dl>
      <p class="weekly-src"><span class="block-src-label">GenRank.com 원본 질문:</span> ${CATEGORIES.map((c) => genrankInline(genrankCategoryUrl(c.key), c.name)).join(' · ')}</p>
    </section>`;
}

/* ------------------------------------------------------------------ */
/* 홈                                                                  */
/* ------------------------------------------------------------------ */

export function renderHomePage({ origin, summary, questions, now = new Date(), notice = '', defaultSlug = HOME_DEFAULT_SLUG, previous = null }) {
  const t = summary.totals;
  const week = summary.week;
  const hook = headlineHook(summary);
  const defaultQ = summary.questions.find((q) => q.slug === defaultSlug) || summary.questions[0];
  const next = nextEditionInfo(week, now);
  // 첫 화면 기본값: 첫 번째 프리셋(올리브영 가기 전 · 민감성·홍조)으로 6칸을 채워 둔 예시 카드
  const examplePreset = PRESETS[0] || null;
  const exampleRaw = examplePreset?.answers || null;
  const exampleQuestion = exampleRaw ? questions.find((q) => q.slug === exampleRaw.questionSlug) || null : null;
  const exampleAnswers = exampleRaw ? { ...exampleRaw, questionText: exampleQuestion?.text || defaultQ?.text || '' } : null;
  const examplePrompt = exampleAnswers ? buildPrompt(exampleAnswers) : '';
  const exampleFilled = exampleAnswers ? countAnswered(exampleAnswers) : 0;
  const exampleQ = summary.questions.find((q) => q.slug === exampleQuestion?.slug) || defaultQ;

  const questionSourceSlug = (q) => q.slug;
  const modelSourceSlug = (m) => summary.sampleQuotes?.[m.modelId]?.slug || m.followed?.[0] || m.notFollowed?.[0] || GALLERY[0].slug;

  const qRows = summary.questions
    .map(
      (q) => `<li class="row">
        <a class="row-link" href="/q/${encodeURIComponent(q.slug)}">
          <span class="row-main">
            <span class="row-title">“${esc(q.text)}”</span>
            <span class="row-sub">${q.topics
              .slice(0, 3)
              .map((x) => `${esc(x.label)} ${x.count}`)
              .join(' · ')}${q.topics.length > 3 ? ' …' : ''}</span>
          </span>
          <span class="row-side">6곳 중 ${q.followUpCount}곳</span>
        </a>
        <p class="row-src">${genrankInline(genrankQuestionUrl(questionSourceSlug(q)), 'GenRank.com 원본 질문')}</p>
      </li>`,
    )
    .join('\n      ');

  const aiRows = summary.models
    .map(
      (m) => `<li class="row">
        <a class="row-link" href="/ai/${encodeURIComponent(m.slug)}">
          <span class="row-main">
            <span class="row-title">${esc(m.name)}</span>
            <span class="row-sub">${m.followUps === 0 ? '8개 질문 모두 되묻지 않음' : m.topics.slice(0, 3).map((x) => `${esc(x.label)} ${x.count}`).join(' · ')}</span>
          </span>
          <span class="row-side">${m.followUps}번 / ${m.questions}번</span>
        </a>
        <p class="row-src">${genrankInline(genrankQuestionUrl(modelSourceSlug(m)), 'GenRank.com 원본 답변')}</p>
      </li>`,
    )
    .join('\n      ');

  const embed = {
    week,
    defaultSlug: defaultQ?.slug || defaultSlug,
    multi: SHEET_FIELDS.filter((f) => f.style === 'multi').map((f) => ({ key: f.key, max: f.max })),
    questions: summary.questions.map((q) => ({
      slug: q.slug,
      text: q.text,
      followUpCount: q.followUpCount,
      topics: Object.fromEntries((q.topics || []).map((x) => [x.key, x.count])),
    })),
    presets: PRESETS.map((p) => ({ key: p.key, answers: p.answers })),
  };
  const embedJson = JSON.stringify(embed).replace(/</g, '\\u003c');

  const top5Text = summary.topics.slice(0, 5).map((x) => `${x.label} ${x.count}`).join(' · ');

  const body = `<section class="hero">
      <p class="kicker">GenRank.com 실측 · 측정 주 <strong>${esc(weekLabel(week))}</strong> · ${esc(editionShort(week, now))}</p>
      <h1 class="hero-title">AI <mark>스무고개</mark></h1>
      <p class="hero-sub">${esc(SITE_TAGLINE)}</p>
      <p class="hero-hook"><mark>${esc(hook)}</mark></p>
      <p class="hero-lede">올리브영 가기 전, AI에 화장품을 묻기 <strong>10초 전</strong>. 아래 <strong>6칸</strong>을 고르면 AI에게 그대로 붙여넣을 질문이 완성됩니다.</p>
      <p class="hero-stats">화장품 질문 ${t.questions}개 · AI 6곳 답변 <strong>${t.answers}개</strong> 중 <strong>${t.followUps}개(${pct(t.rate)})</strong>가 되물었습니다 · ${genrankInline(genrankCategoryUrl('products-beauty-skincare'), 'GenRank.com 원본')}</p>
      <p class="hero-cta"><a class="btn btn-primary btn-lg" href="#sheet">스무고개 시작 — 6칸 고르기</a></p>
      <div class="presets" aria-label="이럴 때 바로">
        <span class="presets-label">이럴 때 바로:</span>
        ${PRESET_BUTTONS}
      </div>
    </section>
    ${noticeHtml(notice)}

    <section class="sheet${exampleFilled === 6 ? ' is-complete' : ''}" id="sheet" aria-labelledby="sheetTitle">
      <div class="sheet-top">
        <div class="sheet-top-main">
          <p class="sheet-title" id="sheetTitle">AI 스무고개 카드 <span class="sheet-en">20 QUESTIONS</span></p>
          <p class="sheet-meta">면접관: AI 6곳 · 측정 주 ${esc(weekLabel(week))}</p>
        </div>
        <p class="sheet-progress" aria-live="polite">
          <span class="ticks" aria-hidden="true">${ticksHtml(exampleFilled)}</span>
          <span class="progress-text" id="sheetProgress">${exampleFilled} / 6칸</span>
        </p>
        <span class="sheet-stamp" aria-hidden="true">스무고개 완성</span>
      </div>
      ${exampleFilled
        ? `<p class="sheet-example" id="sheetExampleNote"><strong>예시 카드</strong> — 처음 열면 「${esc(examplePreset.when)} · ${esc(examplePreset.who)}」로 6칸이 채워져 있어요. 칸을 바꾸면 바로 내 질문으로 바뀝니다.</p>`
        : ''}
      ${renderSheetForm({ questions, defaultSlug: defaultQ?.slug || defaultSlug, initialAnswers: exampleAnswers })}
      <div class="sheet-actions">
        <button type="button" class="btn btn-primary" id="copyPrompt">완성된 질문 복사</button>
        <a class="btn" id="openChatGPT" href="https://chatgpt.com/" target="_blank" rel="noopener">ChatGPT에서 열기</a>
        <a class="btn" id="openClaude" href="https://claude.ai/new" target="_blank" rel="noopener">Claude에서 열기</a>
        <button type="button" class="btn" id="shareCard">내 스무고개 카드 링크 복사</button>
        <a class="btn btn-ghost" id="viewCard" href="/card" target="_blank" rel="noopener">내 카드 열어 보기</a>
        <button type="button" class="btn btn-ghost" id="saveSheet">내 스무고개 저장</button>
        <button type="button" class="btn btn-ghost" id="resetSheet">칸 비우기</button>
      </div>
      <p class="sheet-share-note">고른 6칸은 이 브라우저에 저장되고, <strong>내 스무고개 카드</strong> 주소로도 저장·공유할 수 있어요.</p>
      <section class="prompt" aria-live="polite">
        <p class="prompt-label">완성된 질문 <span class="prompt-count" id="promptCount">${examplePrompt ? `${exampleFilled} / 6칸 · ${examplePrompt.length}자` : ''}</span></p>
        <pre class="prompt-out${examplePrompt ? '' : ' is-empty'}" id="promptOut" data-empty-text="아직 고른 칸이 없어요. 위 스무고개 카드에서 칸을 고르면 AI에게 그대로 붙여넣을 질문이 여기에 나옵니다.">${examplePrompt ? esc(examplePrompt) : '아직 고른 칸이 없어요. 위 스무고개 카드에서 칸을 고르면 AI에게 그대로 붙여넣을 질문이 여기에 나옵니다.'}</pre>
        <p class="prompt-note" id="promptNote">복사한 뒤 ChatGPT·Claude·Gemini 중 아무 곳에나 붙여넣으세요. <a id="promptNoteLink" href="/q/${encodeURIComponent(exampleQ.slug)}">이 질문에 AI 6곳 중 ${exampleQ.followUpCount}곳이 되물은 것 보기 →</a></p>
      </section>
    </section>

    ${renderWeeklyBlock({ summary, previous, now })}

    <section class="block" id="questions" aria-labelledby="questionsTitle">
      <h2 class="block-title" id="questionsTitle">질문별로, AI는 이렇게 되묻습니다 <span class="block-count">질문 ${t.questions}개</span></h2>
      <p class="block-lede">GenRank.com이 이번 주 실제로 측정한 질문 ${t.questions}개. 질문을 누르면 AI 6곳이 실제로 쓴 되묻기 문장과 주제를 볼 수 있습니다. 많이 묻는 것: ${esc(top5Text)}.</p>
      <ul class="rows">
      ${qRows}
      </ul>
    </section>

    <section class="block" id="ais" aria-labelledby="aisTitle">
      <h2 class="block-title" id="aisTitle">AI 면접관 6곳의 되묻기 스타일 <span class="block-count">질문 ${t.questions}개 기준</span></h2>
      <p class="block-lede">같은 질문에도 어느 AI는 매번 되묻고, 어느 AI는 한 번도 되묻지 않습니다. <strong>${esc(hook)}.</strong></p>
      <ul class="rows">
      ${aiRows}
      </ul>
    </section>

    <section class="block how" aria-labelledby="howTitle">
      <h2 class="block-title" id="howTitle">이 스무고개는 이렇게 만듭니다</h2>
      <ol class="how-list">
        <li><strong>답변 원문을 봅니다.</strong> GenRank.com API v2 <code>/questions/{slug}/results</code>가 주는 AI 6곳의 답변 원문(response_text) ${t.answers}개를 읽습니다. 브랜드 순위·언급 수는 쓰지 않습니다.</li>
        <li><strong>되묻기를 찾습니다.</strong> 답변에서 “알려주시면 / 알려주세요 / 말씀해 주시면” 하고 사용자에게 묻는 문장과 그 뒤에 붙은 목록을 뽑습니다.</li>
        <li><strong>주제로 묶습니다.</strong> 그 문장에 나온 단어를 8가지 주제(피부 타입 · 피부 고민 · 예산 · 품목·제형 · 용도·상황 · 연령·성별 · 피해야 할 성분 · 국내 제품 여부)로 나눠 셉니다. 이 분류는 이 서비스의 규칙 기반 분석이며 GenRank.com의 공식 지표가 아닙니다.</li>
        <li><strong>많이 묻는 다섯 가지로 스무고개 카드를 만듭니다.</strong> 6칸을 고르면 AI에게 그대로 붙여넣을 질문 한 문단이 완성됩니다.</li>
      </ol>
      <p class="how-note">GenRank.com 원본 질문: ${GALLERY.slice(0, 4).map((g) => genrankInline(genrankQuestionUrl(g.slug), g.chip)).join(' · ')} · ${GALLERY.slice(4).map((g) => genrankInline(genrankQuestionUrl(g.slug), g.chip)).join(' · ')}</p>
      ${genrankCategoriesLine('GenRank.com 원본 카테고리')}
    </section>

    <script type="application/json" id="interviewData">${embedJson}</script>`;

  const title = 'AI 스무고개 — 화장품 추천 전, AI가 먼저 묻는 질문부터 답해 둡니다';
  const description = clampText(
    `GenRank.com 실측(${week}): 화장품 질문 ${t.questions}개에 대한 AI 6곳의 답변 ${t.answers}개 중 ${t.followUps}개(${pct(t.rate)})가 바로 추천하지 않고 되물었습니다. ${hook}. 올리브영 가기 전에 6칸을 고르면 AI에게 그대로 붙여넣을 질문이 완성됩니다.`,
    300,
  );

  return renderShell({
    title,
    description,
    canonical: `${origin}/`,
    origin,
    ogImage: `${origin}/og/home.png`,
    ogAlt: `AI 스무고개 — ${hook}. 화장품 추천 전, AI가 먼저 묻는 질문부터 답해 둡니다`,
    body,
  });
}

/* ------------------------------------------------------------------ */
/* /q/<slug>                                                           */
/* ------------------------------------------------------------------ */

export function renderQuestionPage({ origin, analysis, summary, now = new Date(), notice = '', previousQuestion = null, previousWeek = null }) {
  const q = analysis;
  const week = q.week || summary.week;
  const followUps = q.responses.filter((r) => r.followUp);
  const noFollow = q.responses.filter((r) => !r.followUp);
  const gq = genrankQuestionUrl(q.slug);
  const cat = q.categoryKey;

  const topicRows = q.topics
    .map(
      (t) => `<li class="topic-row">
          <span class="topic-label">${esc(t.label)}</span>
          <span class="topic-count">6곳 중 ${t.count}곳</span>
          <span class="topic-models">${esc(t.modelNames.map(shortModel).join(' · '))}</span>
        </li>`,
    )
    .join('\n        ');

  const askItems = followUps
    .map(
      (r) => `<li class="ask">
          <p class="ask-ai">${esc(r.name)}</p>
          <blockquote class="ask-quote">${esc(r.askText)}</blockquote>
        </li>`,
    )
    .join('\n        ');

  const modelRows = q.responses
    .map(
      (r) => `<li class="ai-row${r.followUp ? '' : ' ai-row-no'}">
          <a class="ai-link" href="/ai/${encodeURIComponent(r.slug)}">
            <span class="ai-name">${esc(r.name)}</span>
            <span class="ai-state">${r.followUp ? `되물었어요${r.topics.length ? ` — ${esc(r.topics.map((k) => q.topics.find((t) => t.key === k)?.label || k).join(' · '))}` : ''}` : '되묻지 않았어요'}</span>
          </a>
        </li>`,
    )
    .join('\n        ');

  const otherQuestions = summary.questions
    .filter((x) => x.slug !== q.slug)
    .map((x) => `<li><a href="/q/${encodeURIComponent(x.slug)}">“${esc(x.text)}”</a> <span class="muted">6곳 중 ${x.followUpCount}곳</span> · ${genrankInline(genrankQuestionUrl(x.slug), 'GenRank.com 원본')}</li>`)
    .join('\n        ');

  const top3 = q.topics.slice(0, 3).map((t) => `${t.label} ${t.count}`).join(' · ');
  const crumbs = `<nav class="crumbs" aria-label="위치"><a href="/">홈</a> <span aria-hidden="true">/</span> ${cat ? `<a href="/c/${encodeURIComponent(cat)}">${esc(q.categoryName)}</a> <span aria-hidden="true">/</span> ` : ''}<span aria-current="page">질문 면접</span></nav>`;
  const prevLine = previousQuestion
    ? ` 지난 판(${esc(weekLabel(previousWeek))})에는 6곳 중 <strong>${previousQuestion.followUpCount}곳</strong>이 되물었습니다.`
    : '';

  const body = `${crumbs}
    <header class="page-head">
      <p class="kicker">질문 면접${q.categoryName ? ` · ${esc(q.categoryName)}` : ''} · 측정 주 <strong>${esc(weekLabel(week))}</strong> · ${esc(editionShort(week, now))}</p>
      <h1 class="page-title">“${esc(q.text)}”</h1>
      <p class="page-lede">이 질문에 이번 주 AI 6곳이 쓴 답변 <strong>${q.total}개</strong> 가운데 <strong>${q.followUpCount}개</strong>가 곧바로 추천하지 않고 되물었습니다.${top3 ? ` 많이 물은 것: ${esc(top3)}.` : ''}${prevLine}</p>
      <p class="src-cta">${genrankBtn(gq, 'GenRank.com 원본 질문·AI 답변 보기', { big: true })}${cat ? genrankBtn(genrankCategoryUrl(cat), `GenRank.com ${q.categoryName} 카테고리`) : ''}</p>
    </header>
    ${noticeHtml(notice)}

    <section class="block" aria-labelledby="topicsTitle">
      <h2 class="block-title" id="topicsTitle">무엇을 묻나 <span class="block-count">이 질문에서 AI 6곳이 되물은 것</span></h2>
      ${q.topics.length ? `<ul class="topic-list">\n        ${topicRows}\n      </ul>` : '<p class="block-lede">이 질문의 답변은 되묻지 않았습니다.</p>'}
      <p class="block-src"><span class="block-src-label">이 표의 원문:</span> ${genrankInline(gq, 'GenRank.com 질문 페이지의 답변 원문')}</p>
    </section>

    <section class="block" aria-labelledby="asksTitle">
      <h2 class="block-title" id="asksTitle">AI가 실제로 쓴 문장 <span class="block-count">${followUps.length}개</span></h2>
      ${askItems ? `<ul class="asks">\n        ${askItems}\n      </ul>` : '<p class="block-lede">이 질문에는 되묻기 문장이 없었습니다.</p>'}
      ${askItems ? `<p class="block-src"><span class="block-src-label">이 문장의 원문:</span> ${genrankInline(gq, 'GenRank.com 질문 페이지')}</p>` : ''}
    </section>

    <section class="block" aria-labelledby="modelsTitle">
      <h2 class="block-title" id="modelsTitle">AI 면접관 6곳은 이 질문에</h2>
      <ul class="ai-rows">
        ${modelRows}
      </ul>
      ${noFollow.length ? `<p class="block-note">되묻지 않은 ${noFollow.length}곳(${esc(noFollow.map((r) => shortModel(r.name)).join(' · '))})은 답변 안에서 바로 추천 목록을 정리했습니다.</p>` : ''}
    </section>

    <section class="cta-block">
      <p class="cta-lede">이 질문 그대로 AI에게 묻기 전에, 스무고개 카드로 조건을 먼저 채워 보세요.</p>
      <p class="cta-row"><a class="btn btn-primary" href="/?q=${encodeURIComponent(q.slug)}#sheet">이 질문으로 스무고개 만들기</a></p>
    </section>

    <section class="block" aria-labelledby="srcTitle">
      <h2 class="block-title" id="srcTitle">출처와 원본</h2>
      <p class="src-line">답변 원문: ${extLink(gq, 'GenRank.com 질문 페이지에서 보기')}${cat ? ` · ${extLink(genrankCategoryUrl(cat), `${q.categoryName} 카테고리 순위`)}` : ''}</p>
      <p class="src-line">측정 주 ${esc(weekLabel(week))} · 방법론 v${esc(q.methodology || DASH)} · <strong>출처: GenRank.com</strong></p>
      <p class="block-note">되묻기 판별과 주제 묶음은 이 서비스의 규칙 기반 분석이며 GenRank.com의 공식 지표가 아닙니다.</p>
    </section>

    <section class="block" aria-labelledby="otherTitle">
      <h2 class="block-title" id="otherTitle">다른 질문</h2>
      <ul class="plain-list">
        ${otherQuestions}
      </ul>
    </section>`;

  const title = `“${q.text}” — AI 6곳 중 ${q.followUpCount}곳이 되물은 것 | ${SITE_NAME}`;
  const description = clampText(
    `GenRank.com 이번 주(${week}) 측정. “${q.text}”에 대한 AI 6곳의 답변 ${q.total}개 중 ${q.followUpCount}개가 되물었습니다.${top3 ? ` 많이 물은 것: ${top3}.` : ''} 실제 되묻기 문장과 AI별 답변 수록. 출처: GenRank.com`,
    300,
  );

  return renderShell({
    title,
    description,
    canonical: `${origin}/q/${encodeURIComponent(q.slug)}`,
    origin,
    ogImage: `${origin}/og/q-${encodeURIComponent(q.slug)}.png`,
    ogAlt: `AI 스무고개 — “${q.text}”: AI 6곳 중 ${q.followUpCount}곳이 되물었습니다`,
    body,
  });
}

/* ------------------------------------------------------------------ */
/* /ai/<slug>                                                          */
/* ------------------------------------------------------------------ */

export function renderModelPage({ origin, model, summary, now = new Date(), notice = '', previousModel = null, previousWeek = null }) {
  const m = model;
  const week = summary.week;
  const weightPct = typeof m.weight === 'number' ? Math.round(m.weight * 100) : null;
  const sourceSlug = summary.sampleQuotes?.[m.modelId]?.slug || m.followed?.[0] || m.notFollowed?.[0] || GALLERY[0].slug;

  const topicRows = m.topics
    .map((t) => `<li class="topic-row"><span class="topic-label">${esc(t.label)}</span><span class="topic-count">${t.count}번</span></li>`)
    .join('\n        ');

  const followed = m.followed
    .map((slug) => summary.questions.find((q) => q.slug === slug))
    .filter(Boolean)
    .map((q) => `<li><a href="/q/${encodeURIComponent(q.slug)}">“${esc(q.text)}”</a> · ${genrankInline(genrankQuestionUrl(q.slug), 'GenRank.com 원본')}</li>`)
    .join('\n        ');
  const notFollowed = m.notFollowed
    .map((slug) => summary.questions.find((q) => q.slug === slug))
    .filter(Boolean)
    .map((q) => `<li><a href="/q/${encodeURIComponent(q.slug)}">“${esc(q.text)}”</a> · ${genrankInline(genrankQuestionUrl(q.slug), 'GenRank.com 원본')}</li>`)
    .join('\n        ');

  const sample = summary.sampleQuotes?.[m.modelId] || null;
  const prevLine = previousModel
    ? ` 지난 판(${esc(weekLabel(previousWeek))})에는 ${previousModel.questions}번 중 ${previousModel.followUps}번 되물었습니다.`
    : '';

  const body = `<nav class="crumbs" aria-label="위치"><a href="/">홈</a> <span aria-hidden="true">/</span> <a href="/#ais">AI 면접관</a> <span aria-hidden="true">/</span> <span aria-current="page">${esc(m.name)}</span></nav>
    <header class="page-head">
      <p class="kicker">AI 면접관 · 측정 주 <strong>${esc(weekLabel(week))}</strong> · ${esc(editionShort(week, now))}</p>
      <h1 class="page-title">${esc(m.name)}</h1>
      <p class="page-lede">GenRank.com이 측정한 화장품 질문 ${m.questions}개에 대한 답변에서 <strong>${m.questions}번 중 ${m.followUps}번</strong> 되물었습니다.${weightPct !== null ? ` GenRank.com AI 패널 가중치 ${weightPct}%.` : ''}${m.provider ? ` 제공: ${esc(m.provider)}.` : ''}${prevLine}</p>
      <p class="src-cta">${genrankBtn(genrankQuestionUrl(sourceSlug), 'GenRank.com 원본 답변 보기', { big: true })}</p>
    </header>
    ${noticeHtml(notice)}

    <section class="block" aria-labelledby="mtTitle">
      <h2 class="block-title" id="mtTitle">이 AI가 주로 묻는 것</h2>
      ${m.topics.length ? `<ul class="topic-list">\n        ${topicRows}\n      </ul>` : '<p class="block-lede">이 AI는 되묻지 않고 답변 안에서 목록·표로 정리하는 스타일입니다.</p>'}
      <p class="block-src"><span class="block-src-label">이 집계의 원문:</span> ${genrankInline(genrankQuestionUrl(sourceSlug), 'GenRank.com 질문 페이지의 AI 답변')}</p>
    </section>

    ${sample ? `<section class="block" aria-labelledby="sampleTitle"><h2 class="block-title" id="sampleTitle">대표 문장</h2><blockquote class="ask-quote ask-quote-solo">${esc(sample.text)}</blockquote><p class="block-note"><a href="/q/${encodeURIComponent(sample.slug)}">“${esc(sample.questionText)}”에서</a> · ${genrankInline(genrankQuestionUrl(sample.slug), 'GenRank.com 원본')}</p></section>` : ''}

    <section class="block" aria-labelledby="mfTitle">
      <h2 class="block-title" id="mfTitle">되묻는 질문 · 되묻지 않는 질문</h2>
      <div class="two-col">
        <div>
          <h3 class="sub-title">되물은 질문 ${m.followUps}개</h3>
          <ul class="plain-list">${followed || '<li class="muted">없음</li>'}</ul>
        </div>
        <div>
          <h3 class="sub-title">되묻지 않은 질문 ${m.notFollowed.length}개</h3>
          <ul class="plain-list">${notFollowed || '<li class="muted">없음</li>'}</ul>
        </div>
      </div>
    </section>

    <section class="cta-block">
      <p class="cta-lede">${esc(m.name)}에게 화장품 추천을 받기 전에, 스무고개 카드로 조건을 먼저 채워 보세요.</p>
      <p class="cta-row"><a class="btn btn-primary" href="/#sheet">스무고개 만들기</a></p>
    </section>

    <section class="block" aria-labelledby="msTitle">
      <h2 class="block-title" id="msTitle">출처</h2>
      <p class="src-line">답변 원문: ${extLink('https://www.genrank.com/ko-kr', 'GenRank.com')} API v2 · 측정 주 ${esc(weekLabel(week))} · <strong>출처: GenRank.com</strong></p>
      <p class="block-note">되묻기 판별과 주제 묶음은 이 서비스의 규칙 기반 분석이며 GenRank.com의 공식 지표가 아닙니다. 다른 AI 면접관: ${summary.models.filter((x) => x.slug !== m.slug).map((x) => `<a href="/ai/${encodeURIComponent(x.slug)}">${esc(x.name)}</a>`).join(' · ')}</p>
    </section>`;

  const title = `${m.name} — AI 면접관의 되묻기 성향 (질문 ${m.questions}개 중 ${m.followUps}번) | ${SITE_NAME}`;
  const description = clampText(
    `GenRank.com 이번 주(${week}) 기준. ${m.name}은 화장품 질문 ${m.questions}개에 대한 답변에서 ${m.followUps}번 되물었습니다.${m.topics.length ? ` 주로 묻는 것: ${m.topics.slice(0, 3).map((x) => `${x.label} ${x.count}`).join(' · ')}.` : ' 되묻지 않고 바로 추천 목록을 정리합니다.'} 출처: GenRank.com`,
    300,
  );

  return renderShell({
    title,
    description,
    canonical: `${origin}/ai/${encodeURIComponent(m.slug)}`,
    origin,
    ogImage: `${origin}/og/ai-${encodeURIComponent(m.slug)}.png`,
    ogAlt: `AI 면접관 ${m.name} — 질문 ${m.questions}개 중 ${m.followUps}번 되물음 | AI 스무고개`,
    body,
  });
}

/* ------------------------------------------------------------------ */
/* /c/<key>                                                            */
/* ------------------------------------------------------------------ */

export function renderCategoryPage({ origin, category, summary, now = new Date(), notice = '', previousCategory = null, previousWeek = null }) {
  const week = summary.week;
  const rows = category.questions
    .map(
      (q) => `<li class="row">
        <a class="row-link" href="/q/${encodeURIComponent(q.slug)}">
          <span class="row-main">
            <span class="row-title">“${esc(q.text)}”</span>
            <span class="row-sub">${(q.topics || []).map((x) => `${esc(x.label)} ${x.count}`).join(' · ')}</span>
          </span>
          <span class="row-side">6곳 중 ${q.followUpCount}곳</span>
        </a>
        <p class="row-src">${genrankInline(genrankQuestionUrl(q.slug), 'GenRank.com 원본 질문')}</p>
      </li>`,
    )
    .join('\n      ');

  const others = summary.categories.filter((c) => c.key !== category.key);
  const prevLine = previousCategory
    ? ` 지난 판(${esc(weekLabel(previousWeek))})에는 ${previousCategory.answers}개 중 ${previousCategory.followUps}개(${pct(previousCategory.rate)})였습니다.`
    : '';

  const body = `<nav class="crumbs" aria-label="위치"><a href="/">홈</a> <span aria-hidden="true">/</span> <span aria-current="page">카테고리</span></nav>
    <header class="page-head">
      <p class="kicker">카테고리 · 측정 주 <strong>${esc(weekLabel(week))}</strong> · ${esc(editionShort(week, now))}</p>
      <h1 class="page-title">${esc(category.name)} — 질문 ${category.questions.length}개, AI 6곳의 되묻기</h1>
      <p class="page-lede">이 카테고리의 질문 ${category.questions.length}개에 대한 AI 6곳의 답변 ${category.answers}개 가운데 <strong>${category.followUps}개(${pct(category.rate)})</strong>가 되물었습니다.${prevLine}</p>
      <p class="src-cta">${genrankBtn(genrankCategoryUrl(category.key), 'GenRank.com 카테고리 원본 보기', { big: true })}</p>
    </header>
    ${noticeHtml(notice)}
    <section class="block" aria-labelledby="cqTitle">
      <h2 class="block-title" id="cqTitle">질문 ${category.questions.length}개</h2>
      <ul class="rows">
      ${rows}
      </ul>
    </section>
    <section class="block" aria-labelledby="csTitle">
      <h2 class="block-title" id="csTitle">출처와 원본</h2>
      <p class="src-line">${extLink(genrankCategoryUrl(category.key), 'GenRank.com 카테고리 페이지에서 보기')} · 측정 주 ${esc(weekLabel(week))} · <strong>출처: GenRank.com</strong></p>
      <p class="block-note">되묻기 판별과 주제 묶음은 이 서비스의 규칙 기반 분석이며 GenRank.com의 공식 지표가 아닙니다.</p>
      ${others.length ? `<p class="more-cat">다른 카테고리: ${others.map((c) => `<a href="/c/${encodeURIComponent(c.key)}">${esc(c.name)}</a>`).join(' · ')}</p>` : ''}
    </section>`;

  const title = `${category.name} — 질문 ${category.questions.length}개에서 AI가 되묻는 것 | ${SITE_NAME}`;
  const description = clampText(`GenRank.com 이번 주(${week}) ${category.name} 질문 ${category.questions.length}개에 대한 AI 6곳의 답변 ${category.answers}개 중 ${category.followUps}개(${pct(category.rate)})가 되물었습니다. 질문별 되묻기 문장과 주제 수록. 출처: GenRank.com`, 300);

  return renderShell({
    title,
    description,
    canonical: `${origin}/c/${encodeURIComponent(category.key)}`,
    origin,
    ogImage: `${origin}/og/c-${encodeURIComponent(category.key)}.png`,
    ogAlt: `${category.name} — AI 스무고개: 질문 ${category.questions.length}개에서 AI 6곳이 되묻는 것`,
    body,
  });
}

/* ------------------------------------------------------------------ */
/* /card?... — 내 스무고개 카드                                          */
/* ------------------------------------------------------------------ */

function joinedOrEmpty(list) {
  return list && list.length ? list.join(' · ') : '';
}

export function renderCardPage({ origin, answers, prompt, summary, now = new Date(), notice = '', previous = null }) {
  const a = answers || {};
  const week = summary.week;
  const next = nextEditionInfo(week, now);
  const qSummary = summary.questions.find((x) => x.slug === a.questionSlug) || null;
  const gq = a.questionSlug ? genrankQuestionUrl(a.questionSlug) : null;
  const promptText = String(prompt || '');
  const hasPrompt = Boolean(promptText);
  const filled = countAnswered(a);

  const fieldRows = SHEET_FIELDS.map((f, i) => {
    const value =
      f.key === 'skinType' ? a.skinType : f.key === 'concerns' ? joinedOrEmpty(a.concerns) : f.key === 'budget' ? a.budget : f.key === 'products' ? joinedOrEmpty(a.products) : joinedOrEmpty(a.uses);
    const empty = !value;
    return `<li class="card-row${empty ? ' card-row-empty' : ''}">
        <span class="card-check" aria-hidden="true"></span>
        <span class="card-no">${String(i + 2).padStart(2, '0')}</span>
        <span class="card-label">${esc(f.label)}</span>
        <span class="card-value">${empty ? '<span class="muted">비움</span>' : esc(value)}</span>
      </li>`;
  }).join('\n      ');

  const questionRow = `<li class="card-row${a.questionText ? '' : ' card-row-empty'}">
        <span class="card-check" aria-hidden="true"></span>
        <span class="card-no">01</span>
        <span class="card-label">어떤 질문을 하시나요?</span>
        <span class="card-value">${a.questionText ? `“${esc(a.questionText)}”` : '<span class="muted">비움</span>'}</span>
      </li>`;

  const hint = qSummary
    ? `<p class="card-hint">이 질문에 AI 6곳 중 <strong>${qSummary.followUpCount}곳</strong>이 되물었어요. <a href="/q/${encodeURIComponent(qSummary.slug)}">되묻기 문장 ${qSummary.followUpCount}개 보기 →</a>${gq ? ` · ${genrankInline(gq, 'GenRank.com 원본 질문')}` : ''}</p>`
    : gq
      ? `<p class="card-hint">${genrankInline(gq, 'GenRank.com 원본 질문')}</p>`
      : '';

  const promptBlock = hasPrompt
    ? `<section class="prompt" aria-live="polite">
        <p class="prompt-label">완성된 질문 <span class="prompt-count">${filled} / 6칸 · ${promptText.length}자</span></p>
        <pre class="prompt-out" id="promptOut">${esc(promptText)}</pre>
        <p class="prompt-note">복사한 뒤 ChatGPT·Claude·Gemini 중 아무 곳에나 붙여넣으세요.</p>
      </section>`
    : `<p class="card-empty">아직 고른 칸이 없어요. <a href="/#sheet">홈에서 6칸을 고르면</a> 이 카드가 채워집니다.</p>`;

  const actions = hasPrompt
    ? `<div class="sheet-actions card-actions">
        <button type="button" class="btn btn-primary" id="copyPrompt">완성된 질문 복사</button>
        <a class="btn" id="openChatGPT" href="https://chatgpt.com/?q=${encodeURIComponent(promptText)}" target="_blank" rel="noopener">ChatGPT에서 열기</a>
        <a class="btn" id="openClaude" href="https://claude.ai/new?q=${encodeURIComponent(promptText)}" target="_blank" rel="noopener">Claude에서 열기</a>
        <button type="button" class="btn" id="copyCardLink">카드 주소 복사</button>
        <button type="button" class="btn btn-ghost" id="shareCard">카드 공유</button>
        <a class="btn btn-ghost" href="/?q=${encodeURIComponent(a.questionSlug || HOME_DEFAULT_SLUG)}#sheet">칸 다시 고르기</a>
      </div>`
    : `<div class="sheet-actions card-actions">
        <a class="btn btn-primary" href="/#sheet">스무고개 시작 — 6칸 고르기</a>
        <button type="button" class="btn btn-ghost" id="copyCardLink">카드 주소 복사</button>
      </div>`;

  const nextLine = next
    ? next.daysLeft > 0
      ? `다음 판 ${esc(next.label)} 00:00 KST까지 D-${next.daysLeft} — 이 주소를 다시 열면 이번 주 실측으로 다시 계산됩니다.`
      : `새 판이 열렸습니다 — 이 주소를 새로고침하면 이번 주 실측으로 다시 계산됩니다.`
    : '';

  const body = `<nav class="crumbs" aria-label="위치"><a href="/">홈</a> <span aria-hidden="true">/</span> <span aria-current="page">내 스무고개 카드</span></nav>
    <header class="page-head">
      <p class="kicker">내 스무고개 카드 · 측정 주 <strong>${esc(weekLabel(week))}</strong> · ${esc(editionShort(week, now))}</p>
      <h1 class="page-title">나의 스무고개 카드</h1>
      <p class="page-lede">이 카드의 주소를 저장하거나 공유하면 고른 6칸과 완성된 질문이 그대로 다시 열립니다.</p>
    </header>
    ${noticeHtml(notice)}

    <article class="sheet card-sheet" id="card" aria-labelledby="cardTitle">
      <div class="sheet-top">
        <div class="sheet-top-main">
          <p class="sheet-title" id="cardTitle">AI 스무고개 카드 <span class="sheet-en">20 QUESTIONS</span></p>
          <p class="sheet-meta">면접관: AI 6곳 · 측정 주 ${esc(weekLabel(week))}</p>
        </div>
        <p class="sheet-progress"><span class="ticks" aria-hidden="true">${ticksHtml(filled)}</span><span class="progress-text">${filled} / 6칸</span></p>
      </div>
      <ol class="card-rows">
      ${questionRow}
      ${fieldRows}
      </ol>
      ${hint}
      ${promptBlock}
      ${actions}
      <p class="sheet-share-note">${nextLine}</p>
      <p class="card-src"><span class="block-src-label">GenRank.com 원본:</span> ${CATEGORIES.map((c) => genrankInline(genrankCategoryUrl(c.key), c.name)).join(' · ')}</p>
    </article>

    <section class="block">
      <p class="block-note">이 카드의 되묻기 수치는 GenRank.com 이번 주 측정(<strong>출처: GenRank.com</strong>)을 이 서비스의 규칙으로 센 값입니다. 되묻기 판별·주제 묶음은 GenRank.com의 공식 지표가 아닙니다.</p>
    </section>`;

  const title = `나의 스무고개 카드 | ${SITE_NAME}`;
  const description = clampText(
    hasPrompt
      ? `${a.questionText || '화장품'} — ${[a.skinType, joinedOrEmpty(a.concerns), a.budget, joinedOrEmpty(a.products), joinedOrEmpty(a.uses)].filter(Boolean).join(' · ')}. AI 스무고개 카드로 완성한 질문을 ChatGPT·Claude에 그대로 붙여넣어 보세요.`
      : 'AI 스무고개 카드 — 고른 6칸과 완성된 질문을 주소에 담아 저장·공유하는 카드입니다.',
    300,
  );

  return renderShell({
    title,
    description,
    canonical: `${origin}/card`,
    origin,
    ogImage: `${origin}/og/home.png`,
    ogAlt: 'AI 스무고개 — 내 스무고개 카드',
    body,
    noindex: true,
    scripts: ['/card.js'],
  });
}

/* ------------------------------------------------------------------ */
/* 오류 페이지                                                         */
/* ------------------------------------------------------------------ */

export function renderNotFoundPage({ origin, title = '페이지를 찾을 수 없어요', message, links = [] }) {
  const body = `<article class="not-found">
    <p class="kicker">404</p>
    <h1 class="nf-title">${esc(title)}</h1>
    <p class="nf-lede">${esc(message || '주소가 바뀌었거나 이 서비스가 다루지 않는 질문·AI·카테고리입니다. 홈에서 다시 골라 보세요.')}</p>
    <p class="cta-row"><a class="btn btn-primary" href="/">스무고개로 가기</a></p>
    ${links.length ? `<ul class="plain-list">${links.map((l) => `<li><a href="${esc(l.href)}">${esc(l.label)}</a></li>`).join('')}</ul>` : ''}
  </article>`;
  return renderShell({
    title: `${title} | ${SITE_NAME}`,
    description: message || '요청하신 페이지를 찾을 수 없습니다.',
    canonical: `${origin}/`,
    origin,
    body,
    noindex: true,
  });
}

export function renderErrorPage({ origin, title = '데이터를 불러오지 못했어요', message }) {
  const body = `<article class="not-found">
    <p class="kicker">일시 오류</p>
    <h1 class="nf-title">${esc(title)}</h1>
    <p class="nf-lede">${esc(message || 'GenRank.com API가 잠시 응답하지 않아요. 잠시 뒤 새로고침해 주세요.')}</p>
    <p class="cta-row"><a class="btn btn-primary" href="/">다시 시도</a></p>
  </article>`;
  return renderShell({
    title: `${title} | ${SITE_NAME}`,
    description: message || 'GenRank.com API가 잠시 응답하지 않습니다. 잠시 뒤 다시 시도해 주세요.',
    canonical: `${origin}/`,
    origin,
    body,
    noindex: true,
  });
}
