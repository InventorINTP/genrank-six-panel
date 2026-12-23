/**
 * AI 면접표 — 화면 HTML 렌더러 (의존성 없음)
 *
 * 서버(Cloudflare Pages Functions · Node server.mjs)가 첫 HTML을 통째로 만듭니다.
 * 모든 숫자는 GenRank.com API v2 응답의 response_text에서 lib/interview.mjs의 규칙으로 센 값입니다.
 */

import { nextEditionInfo, weekLabel, genrankQuestionUrl, genrankCategoryUrl, GALLERY, CATEGORIES, HOME_DEFAULT_SLUG, SHEET_FIELDS } from '../lib/interview.mjs';

export const SITE_NAME = 'AI 면접표';
export const SITE_TAGLINE = '화장품 추천을 받기 전에, AI가 되묻는 것';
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
  return ne.daysLeft > 0 ? `다음 에디션 ${ne.label} 00:00 KST까지 D-${ne.daysLeft}` : `다음 에디션 ${ne.label} 00:00 KST부터 새 주차`;
}

function weekKicker(week, now = new Date()) {
  const next = nextEditionText(week, now);
  return `GenRank.com 데이터 · 측정 주 <strong>${esc(weekLabel(week))}</strong>${next ? ` · ${esc(next)}` : ''}`;
}

function noticeHtml(notice) {
  return notice ? `<p class="notice" role="status">${esc(notice)}</p>` : '';
}

function extLink(url, text, cls = '') {
  return `<a${cls ? ` class="${cls}"` : ''} href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;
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
      <span class="site-mark" aria-hidden="true">면</span>
      <span class="site-name">${esc(SITE_NAME)}</span>
    </a>
    <nav class="site-nav" aria-label="주요 링크">
      <a href="/#sheet">면접표</a>
      <a href="/#questions">질문별</a>
      <a href="/#ais">AI 면접관</a>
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
/* 면접표 (폼)                                                         */
/* ------------------------------------------------------------------ */

function topicCount(question, key) {
  const t = (question.topics || []).find((x) => x.key === key);
  return t ? t.count : 0;
}

function hintText(question, field) {
  const c = topicCount(question, field.topic);
  return c > 0 ? `이 질문에 AI 6곳 중 ${c}곳이 물었어요` : '이 질문에서는 아무도 묻지 않았어요';
}

function renderSheetForm({ questions, defaultSlug }) {
  const defaultQ = questions.find((q) => q.slug === defaultSlug) || questions[0];
  const qOpts = questions
    .map((q) => {
      const id = `q-${q.slug}`;
      return `<label class="opt opt-q" for="${esc(id)}"><input type="radio" id="${esc(id)}" name="questionSlug" value="${esc(q.slug)}"${q.slug === defaultQ.slug ? ' checked' : ''} /><span>${esc(q.text)}</span></label>`;
    })
    .join('\n        ');

  const fields = SHEET_FIELDS.map((f, i) => {
    const type = f.style === 'multi' ? 'checkbox' : 'radio';
    const opts = f.options
      .map((o, j) => {
        const id = `f-${f.key}-${j}`;
        return `<label class="opt" for="${esc(id)}"><input type="${type}" id="${esc(id)}" name="${esc(f.key)}" value="${esc(o.value)}" data-field="${esc(f.key)}" /><span>${esc(o.label)}</span></label>`;
      })
      .join('\n        ');
    const note = f.style === 'multi' ? `여러 개 (최대 ${f.max}개)` : '하나만';
    return `<fieldset class="field" data-field-wrap="${esc(f.key)}">
      <legend class="field-head">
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

/* ------------------------------------------------------------------ */
/* 홈                                                                  */
/* ------------------------------------------------------------------ */

export function renderHomePage({ origin, summary, questions, now = new Date(), notice = '', defaultSlug = HOME_DEFAULT_SLUG }) {
  const t = summary.totals;
  const week = summary.week;
  const top5 = summary.topics.slice(0, 5);
  const top5Text = top5.map((x) => `${x.label} ${x.count}회`).join(' · ');
  const defaultQ = summary.questions.find((q) => q.slug === defaultSlug) || summary.questions[0];
  const next = nextEditionInfo(week, now);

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
      </li>`,
    )
    .join('\n      ');

  const catLinks = CATEGORIES.map((c) => `<a href="/c/${encodeURIComponent(c.key)}">${esc(c.name)}</a>`).join(' · ');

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
  };
  const embedJson = JSON.stringify(embed).replace(/</g, '\\u003c');

  const body = `<section class="hero">
      <p class="kicker">${weekKicker(week, now)}</p>
      <h1 class="hero-title">AI는 추천하기 전에,<br /><mark>먼저 면접을 봅니다</mark></h1>
      <p class="hero-lede">화장품 추천을 부탁했더니 “피부 타입과 예산을 알려주시면 더 좁혀서 추천해 드릴게요”만 돌아왔을 때. GenRank.com이 이번 주 모은 화장품 질문 ${t.questions}개에 대한 AI 6곳의 답변 <strong>${t.answers}개</strong> 가운데 <strong>${t.followUps}개(${pct(t.rate)})</strong>가 바로 추천하지 않고 되물었습니다. 가장 많이 묻는 것은 ${esc(top5Text)}. AI가 되묻기 전에 미리 답해 두는 <strong>면접표</strong>를 만들었습니다.</p>
    </section>
    ${noticeHtml(notice)}

    <section class="sheet" id="sheet" aria-labelledby="sheetTitle">
      <div class="sheet-top">
        <p class="sheet-title" id="sheetTitle">AI 면접표 <span class="sheet-en">INTERVIEW SHEET</span></p>
        <p class="sheet-meta">면접관: AI 6곳 · 측정 주 ${esc(weekLabel(week))}</p>
      </div>
      ${renderSheetForm({ questions, defaultSlug: defaultQ?.slug || defaultSlug })}
      <div class="sheet-actions">
        <button type="button" class="btn btn-primary" id="copyPrompt">완성된 질문 복사</button>
        <a class="btn" id="openChatGPT" href="https://chatgpt.com/" target="_blank" rel="noopener">ChatGPT에서 열기</a>
        <a class="btn" id="openClaude" href="https://claude.ai/new" target="_blank" rel="noopener">Claude에서 열기</a>
        <button type="button" class="btn btn-ghost" id="saveSheet">내 면접표 저장</button>
        <button type="button" class="btn btn-ghost" id="resetSheet">칸 비우기</button>
      </div>
      <section class="prompt" aria-live="polite">
        <p class="prompt-label">완성된 질문 <span class="prompt-count" id="promptCount"></span></p>
        <pre class="prompt-out is-empty" id="promptOut">아직 고른 칸이 없어요. 위 면접표에서 칸을 고르면 AI에게 그대로 붙여넣을 질문이 여기에 나옵니다.</pre>
        <p class="prompt-note" id="promptNote">복사한 뒤 ChatGPT·Claude·Gemini 중 아무 곳에나 붙여넣으세요. <a id="promptNoteLink" href="/q/${encodeURIComponent(defaultQ.slug)}">이 질문에 AI 6곳 중 ${defaultQ.followUpCount}곳이 되물은 것 보기 →</a></p>
      </section>
    </section>

    <section class="block" id="questions" aria-labelledby="questionsTitle">
      <h2 class="block-title" id="questionsTitle">질문별로, AI는 이렇게 되묻습니다</h2>
      <p class="block-lede">GenRank.com이 이번 주 실제로 측정한 질문 ${t.questions}개. 질문을 누르면 AI 6곳이 실제로 쓴 되묻기 문장과 주제를 볼 수 있습니다.</p>
      <ul class="rows">
      ${qRows}
      </ul>
    </section>

    <section class="block" id="ais" aria-labelledby="aisTitle">
      <h2 class="block-title" id="aisTitle">AI 면접관 6곳의 면접 스타일</h2>
      <p class="block-lede">같은 질문에도 어느 AI는 매번 되묻고, 어느 AI는 한 번도 되묻지 않습니다. (질문 ${t.questions}개 기준)</p>
      <ul class="rows">
      ${aiRows}
      </ul>
    </section>

    <section class="block how" aria-labelledby="howTitle">
      <h2 class="block-title" id="howTitle">이 면접표는 이렇게 만듭니다</h2>
      <ol class="how-list">
        <li><strong>답변 원문을 봅니다.</strong> GenRank.com API v2 <code>/questions/{slug}/results</code>가 주는 AI 6곳의 답변 원문(response_text) ${t.answers}개를 읽습니다. 브랜드 순위·언급 수는 쓰지 않습니다.</li>
        <li><strong>되묻기를 찾습니다.</strong> 답변에서 “알려주시면 / 알려주세요 / 말씀해 주시면” 하고 사용자에게 묻는 문장과 그 뒤에 붙은 목록을 뽑습니다.</li>
        <li><strong>주제로 묶습니다.</strong> 그 문장에 나온 단어를 8가지 주제(피부 타입 · 피부 고민 · 예산 · 품목·제형 · 용도·상황 · 연령·성별 · 피해야 할 성분 · 국내 제품 여부)로 나눠 셉니다. 이 분류는 이 서비스의 규칙 기반 분석이며 GenRank.com의 공식 지표가 아닙니다.</li>
        <li><strong>많이 묻는 다섯 가지로 면접표를 만듭니다.</strong> 답변을 채우면 AI에게 그대로 붙여넣을 질문 한 문단이 완성됩니다.</li>
      </ol>
      <p class="how-note">GenRank.com 원본: ${GALLERY.slice(0, 4).map((g) => extLink(genrankQuestionUrl(g.slug), g.chip)).join(' · ')} · ${GALLERY.slice(4).map((g) => extLink(genrankQuestionUrl(g.slug), g.chip)).join(' · ')}<br />카테고리: ${catLinks}</p>
    </section>

    <script type="application/json" id="interviewData">${embedJson}</script>`;

  const title = 'AI 면접표 — 화장품 추천을 받기 전에, AI가 되묻는 것부터 답해 둡니다';
  const description = clampText(
    `GenRank.com 이번 주(${week}) 화장품 질문 ${t.questions}개에 대한 AI 6곳의 답변 ${t.answers}개 중 ${t.followUps}개(${pct(t.rate)})가 바로 추천하지 않고 되물었습니다. 가장 많이 묻는 ${top5[0]?.label || '피부 타입'}·${top5[1]?.label || '피부 고민'}·${top5[2]?.label || '예산'}을 미리 답해 두는 면접표로 완성된 질문을 만드세요.`,
    300,
  );

  return renderShell({
    title,
    description,
    canonical: `${origin}/`,
    origin,
    ogImage: `${origin}/og/home.png`,
    ogAlt: `AI 면접표 — AI가 되묻는 것부터 답해 두는 화장품 추천 면접표`,
    body,
  });
}

/* ------------------------------------------------------------------ */
/* /q/<slug>                                                           */
/* ------------------------------------------------------------------ */

export function renderQuestionPage({ origin, analysis, summary, now = new Date(), notice = '' }) {
  const q = analysis;
  const week = q.week || summary.week;
  const next = nextEditionInfo(week, now);
  const followUps = q.responses.filter((r) => r.followUp);
  const noFollow = q.responses.filter((r) => !r.followUp);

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
    .map((x) => `<li><a href="/q/${encodeURIComponent(x.slug)}">“${esc(x.text)}”</a> <span class="muted">6곳 중 ${x.followUpCount}곳</span></li>`)
    .join('\n        ');

  const top3 = q.topics.slice(0, 3).map((t) => `${t.label} ${t.count}`).join(' · ');
  const cat = q.categoryKey;
  const crumbs = `<nav class="crumbs" aria-label="위치"><a href="/">홈</a> <span aria-hidden="true">/</span> ${cat ? `<a href="/c/${encodeURIComponent(cat)}">${esc(q.categoryName)}</a> <span aria-hidden="true">/</span> ` : ''}<span aria-current="page">질문 면접</span></nav>`;

  const body = `${crumbs}
    <header class="page-head">
      <p class="kicker">질문 면접${q.categoryName ? ` · ${esc(q.categoryName)}` : ''} · 측정 주 <strong>${esc(weekLabel(week))}</strong>${next ? ` · ${esc(nextEditionText(week, now))}` : ''}</p>
      <h1 class="page-title">“${esc(q.text)}”</h1>
      <p class="page-lede">이 질문에 이번 주 AI 6곳이 쓴 답변 <strong>${q.total}개</strong> 가운데 <strong>${q.followUpCount}개</strong>가 곧바로 추천하지 않고 되물었습니다.${top3 ? ` 많이 물은 것: ${esc(top3)}.` : ''}</p>
    </header>
    ${noticeHtml(notice)}

    <section class="block" aria-labelledby="topicsTitle">
      <h2 class="block-title" id="topicsTitle">무엇을 묻나</h2>
      ${q.topics.length ? `<ul class="topic-list">\n        ${topicRows}\n      </ul>` : '<p class="block-lede">이 질문의 답변은 되묻지 않았습니다.</p>'}
    </section>

    <section class="block" aria-labelledby="asksTitle">
      <h2 class="block-title" id="asksTitle">AI가 실제로 쓴 문장</h2>
      ${askItems ? `<ul class="asks">\n        ${askItems}\n      </ul>` : '<p class="block-lede">이 질문에는 되묻기 문장이 없었습니다.</p>'}
    </section>

    <section class="block" aria-labelledby="modelsTitle">
      <h2 class="block-title" id="modelsTitle">AI 면접관 6곳은 이 질문에</h2>
      <ul class="ai-rows">
        ${modelRows}
      </ul>
      ${noFollow.length ? `<p class="block-note">되묻지 않은 ${noFollow.length}곳(${esc(noFollow.map((r) => shortModel(r.name)).join(' · '))})은 답변 안에서 바로 추천 목록을 정리했습니다.</p>` : ''}
    </section>

    <section class="cta-block">
      <p class="cta-lede">이 질문 그대로 AI에게 묻기 전에, 면접표로 조건을 먼저 채워 보세요.</p>
      <p class="cta-row"><a class="btn btn-primary" href="/?q=${encodeURIComponent(q.slug)}#sheet">이 질문으로 면접표 만들기</a></p>
    </section>

    <section class="block" aria-labelledby="srcTitle">
      <h2 class="block-title" id="srcTitle">출처와 원본</h2>
      <p class="src-line">답변 원문: ${extLink(genrankQuestionUrl(q.slug), 'GenRank.com 질문 페이지에서 보기')}${cat ? ` · ${extLink(genrankCategoryUrl(cat), `${q.categoryName} 카테고리 순위`)}` : ''}</p>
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
    ogAlt: `AI 면접표 — “${q.text}”: AI 6곳 중 ${q.followUpCount}곳이 되물었습니다`,
    body,
  });
}

/* ------------------------------------------------------------------ */
/* /ai/<slug>                                                          */
/* ------------------------------------------------------------------ */

export function renderModelPage({ origin, model, summary, now = new Date(), notice = '' }) {
  const m = model;
  const week = summary.week;
  const next = nextEditionInfo(week, now);
  const weightPct = typeof m.weight === 'number' ? Math.round(m.weight * 100) : null;

  const topicRows = m.topics
    .map((t) => `<li class="topic-row"><span class="topic-label">${esc(t.label)}</span><span class="topic-count">${t.count}번</span></li>`)
    .join('\n        ');

  const followed = m.followed
    .map((slug) => summary.questions.find((q) => q.slug === slug))
    .filter(Boolean)
    .map((q) => `<li><a href="/q/${encodeURIComponent(q.slug)}">“${esc(q.text)}”</a></li>`)
    .join('\n        ');
  const notFollowed = m.notFollowed
    .map((slug) => summary.questions.find((q) => q.slug === slug))
    .filter(Boolean)
    .map((q) => `<li><a href="/q/${encodeURIComponent(q.slug)}">“${esc(q.text)}”</a></li>`)
    .join('\n        ');

  const sample = summary.sampleQuotes?.[m.modelId] || null;

  const body = `<nav class="crumbs" aria-label="위치"><a href="/">홈</a> <span aria-hidden="true">/</span> <a href="/#ais">AI 면접관</a> <span aria-hidden="true">/</span> <span aria-current="page">${esc(m.name)}</span></nav>
    <header class="page-head">
      <p class="kicker">AI 면접관 · 측정 주 <strong>${esc(weekLabel(week))}</strong>${next ? ` · ${esc(nextEditionText(week, now))}` : ''}</p>
      <h1 class="page-title">${esc(m.name)}</h1>
      <p class="page-lede">GenRank.com이 측정한 화장품 질문 ${m.questions}개에 대한 답변에서 <strong>${m.questions}번 중 ${m.followUps}번</strong> 되물었습니다.${weightPct !== null ? ` GenRank.com AI 패널 가중치 ${weightPct}%.` : ''}${m.provider ? ` 제공: ${esc(m.provider)}.` : ''}</p>
    </header>
    ${noticeHtml(notice)}

    <section class="block" aria-labelledby="mtTitle">
      <h2 class="block-title" id="mtTitle">이 AI가 주로 묻는 것</h2>
      ${m.topics.length ? `<ul class="topic-list">\n        ${topicRows}\n      </ul>` : '<p class="block-lede">이 AI는 되묻지 않고 답변 안에서 목록·표로 정리하는 스타일입니다.</p>'}
    </section>

    ${sample ? `<section class="block" aria-labelledby="sampleTitle"><h2 class="block-title" id="sampleTitle">대표 문장</h2><blockquote class="ask-quote ask-quote-solo">${esc(sample.text)}</blockquote><p class="block-note"><a href="/q/${encodeURIComponent(sample.slug)}">“${esc(sample.questionText)}”에서</a></p></section>` : ''}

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
      <p class="cta-lede">${esc(m.name)}에게 화장품 추천을 받기 전에, 면접표로 조건을 먼저 채워 보세요.</p>
      <p class="cta-row"><a class="btn btn-primary" href="/#sheet">면접표 만들기</a></p>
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
    ogAlt: `AI 면접관 ${m.name} — 질문 ${m.questions}개 중 ${m.followUps}번 되물음`,
    body,
  });
}

/* ------------------------------------------------------------------ */
/* /c/<key>                                                            */
/* ------------------------------------------------------------------ */

export function renderCategoryPage({ origin, category, summary, now = new Date(), notice = '' }) {
  const week = summary.week;
  const next = nextEditionInfo(week, now);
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
      </li>`,
    )
    .join('\n      ');

  const others = summary.categories.filter((c) => c.key !== category.key);

  const body = `<nav class="crumbs" aria-label="위치"><a href="/">홈</a> <span aria-hidden="true">/</span> <span aria-current="page">카테고리</span></nav>
    <header class="page-head">
      <p class="kicker">카테고리 · 측정 주 <strong>${esc(weekLabel(week))}</strong>${next ? ` · ${esc(nextEditionText(week, now))}` : ''}</p>
      <h1 class="page-title">${esc(category.name)} — 질문 ${category.questions.length}개, AI 6곳의 되묻기</h1>
      <p class="page-lede">이 카테고리의 질문 ${category.questions.length}개에 대한 AI 6곳의 답변 ${category.answers}개 가운데 <strong>${category.followUps}개(${pct(category.rate)})</strong>가 되물었습니다.</p>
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
    ogAlt: `${category.name} — AI 면접표: 질문 ${category.questions.length}개에서 AI 6곳이 되묻는 것`,
    body,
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
    <p class="cta-row"><a class="btn btn-primary" href="/">면접표로 가기</a></p>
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
