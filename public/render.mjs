/**
 * AI 편향 영수증 — 화면 HTML 렌더러 (의존성 없음)
 *
 * 서버(Cloudflare Pages Functions · Node server.mjs)가 첫 HTML을 통째로 만듭니다.
 * 모든 값은 GenRank.com API v2 응답에서 계산된 객체(lib/receipt.mjs)의 값만 출력합니다.
 */

import { nextEditionInfo, weekLabel, weekdayKo } from '../lib/receipt.mjs';

export const SITE_NAME = 'AI 편향 영수증';
const dash = '—';

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function fmtInt(n) {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return dash;
  return Number(n).toLocaleString('ko-KR');
}

function fmtPct(n) {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return dash;
  const rounded = Math.round(Number(n) * 10) / 10;
  return `${rounded}%`;
}

export function clampText(value, max = 300) {
  const s = String(value || '').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/** 영수증 위·아래 톱니(뜯은 자리) — SVG 삼각형 물결 */
function edgeSvg() {
  const w = 640;
  const h = 12;
  const step = 8;
  const pts = [];
  let up = true;
  for (let x = 0; x <= w; x += step) {
    pts.push(`${x},${up ? h : 0}`);
    up = !up;
  }
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><polygon fill="#fbf9f1" points="${pts.join(' ')}"/></svg>`;
}

function addDaysIso(iso, days) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/** AI 서비스 이름 줄임말 — 화면·문장용 */
const SHORT_MODEL = {
  'GPT-6 Luna': 'GPT-6',
  'Naver AI Briefing': '네이버 AI 브리핑',
  'Claude Haiku 5.5': 'Claude',
  'Gemini 3.5 Flash-Lite': 'Gemini',
  'Google AI Overviews': 'Google AI 개요',
  'Naver AI Tab': '네이버 AI탭',
};
export function shortModel(name) {
  return SHORT_MODEL[name] || String(name || '').replace(/\s*\d+(\.\d+)?\s*(Flash-Lite|Flash|Luna|Haiku|Ultra)?/g, '').trim() || String(name || '');
}

/** GenRank.com 인용 출처 유형(types)의 한국어 표기 */
const TYPE_KO = {
  portal: '포털·블로그',
  social: 'SNS·영상',
  community: '커뮤니티',
  directory: '디렉터리(뷰티 정보앱)',
  shopping: '쇼핑몰',
  media: '언론·미디어',
  reference: '백과·레퍼런스',
  public: '공공기관',
  other: '기타',
};
function typeKo(t) {
  return TYPE_KO[t] || t || '기타';
}

/** 한국어 조사 — 받침 여부에 따라 '으로/로', '이/가', '은/는', '을/를' */
function hasBatchim(value) {
  const s = String(value || '').trim();
  if (!s) return false;
  const ch = s[s.length - 1];
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  if (/[aeiouAEIOU]$/.test(ch)) return false;
  if (/[0-9]/.test(ch)) return ['0', '1', '3', '6', '7', '8'].includes(ch);
  if (/[A-Za-z]/.test(ch)) return true;
  return false;
}
function josa(name, afterConsonant, afterVowel) {
  return hasBatchim(name) ? afterConsonant : afterVowel;
}

function safeUrl(url) {
  const s = String(url || '');
  if (s.startsWith('/')) return s;
  if (s.startsWith('https://www.genrank.com/')) return s;
  return '#';
}

function ext(url, text, cls = 'ext') {
  return `<a class="${cls}" href="${esc(safeUrl(url))}" target="_blank" rel="noopener">${esc(text)}</a>`;
}

function grLink(url, label) {
  return `<a href="${esc(safeUrl(url))}" target="_blank" rel="noopener">${esc(label)}</a>`;
}

/* ------------------------------------------------------------------ */
/* 영수증 조각                                                          */
/* ------------------------------------------------------------------ */

function receiptHead({ kicker, title, no, week, rows = [], stamp = '' }) {
  return `<header class="rcpt-head">
      <p class="rcpt-brand">AI 편향 영수증 <span class="rcpt-brand-en">AI BIAS RECEIPT</span></p>
      <p class="rcpt-kicker">${esc(kicker)}</p>
      <h2 class="rcpt-title">${esc(title)}</h2>
      <dl class="rcpt-meta">
        <div><dt>영수증 번호</dt><dd class="mono">${esc(no)}</dd></div>
        <div><dt>측정 주</dt><dd class="mono">${esc(weekLabel(week))}</dd></div>
        ${rows.map((r) => `<div><dt>${esc(r.k)}</dt><dd>${r.v}</dd></div>`).join('\n        ')}
      </dl>
      ${stamp}
    </header>`;
}

function findingsBlock(items) {
  if (!items.length) return '';
  return `<section class="rcpt-section rcpt-findings-wrap" aria-labelledby="findTitle">
      <h3 class="rcpt-h" id="findTitle">이 영수증에서만 보이는 것</h3>
      <ol class="rcpt-findings">
        ${items
          .map(
            (f, i) => `<li class="finding">
          <span class="finding-num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
          <div class="finding-body">
            <p class="finding-title">${f.title}</p>
            ${f.ev ? `<p class="finding-ev">${f.ev}</p>` : ''}
          </div>
        </li>`,
          )
          .join('\n        ')}
      </ol>
    </section>`;
}

function lineRow({ left, right, sub = '', strong = false, href = null, grUrl = null }) {
  const leftHtml = href
    ? `<a class="rcpt-line-name" href="${esc(href)}">${strong ? `<strong>${esc(left)}</strong>` : esc(left)}</a>`
    : `<span class="rcpt-line-name">${strong ? `<strong>${esc(left)}</strong>` : esc(left)}</span>`;
  return `<li class="rcpt-line">
      ${leftHtml}
      <span class="rcpt-leader" aria-hidden="true"></span>
      <span class="rcpt-line-num">${right}</span>
    </li>${sub ? `\n    <li class="rcpt-sub" aria-hidden="true">${sub}</li>` : ''}`;
}

function copyBlock({ prompt, links = [] }) {
  const encoded = encodeURIComponent(prompt);
  const aiLinks = [
    { label: 'ChatGPT에서 열기', href: `https://chatgpt.com/?q=${encoded}` },
    { label: 'Claude에서 열기', href: `https://claude.ai/new?q=${encoded}` },
  ];
  return `<section class="rcpt-section rcpt-counter" aria-labelledby="counterTitle">
      <h3 class="rcpt-h" id="counterTitle">한 줄 반박 질문 <span class="rcpt-h-note">복사해서 AI에게 그대로 다시 물어보세요</span></h3>
      <blockquote class="counter-quote"><p id="counterPrompt">${esc(prompt)}</p></blockquote>
      <div class="counter-actions">
        <button type="button" class="btn btn-primary js-copy" data-copy-target="counterPrompt">질문 복사</button>
        ${aiLinks.map((l) => `<a class="btn btn-ghost" href="${esc(l.href)}" target="_blank" rel="noopener nofollow">${esc(l.label)}</a>`).join('\n        ')}
      </div>
      ${links.length ? `<p class="rcpt-links">근거 원본: ${links.join(' · ')}</p>` : ''}
    </section>`;
}

function actionsBlock({ ogHref, ogName, week, next }) {
  const nextLabel = next ? next.label : weekLabel(addDaysIso(week, 7));
  return `<section class="rcpt-section rcpt-actions" aria-labelledby="actTitle">
      <h3 class="rcpt-h" id="actTitle">영수증 보관 · 공유</h3>
      <div class="action-row">
        <button type="button" class="btn js-save-receipt">이 영수증 저장</button>
        <button type="button" class="btn js-save-png">영수증 PNG 저장</button>
        <button type="button" class="btn js-print">인쇄 / PDF</button>
        <button type="button" class="btn js-ics" data-next-week="${esc(next?.iso || '')}">다음 주 영수증 알림 (.ics)</button>
        <a class="btn btn-ghost" href="${esc(ogHref)}" download="${esc(ogName)}">공유 카드 이미지</a>
        <button type="button" class="btn btn-ghost js-share-link">링크 복사</button>
      </div>
      <p class="action-note" id="savedNote">이 브라우저에 저장됩니다(서버로 보내지 않음). 다음 주 <strong>${esc(nextLabel)} 00:00 KST</strong> 새 에디션이 나오면 저장한 영수증과 달라진 점을 보여 드립니다.</p>
      <div id="savedCompare" class="saved-compare" aria-live="polite"></div>
    </section>`;
}

function barcode(no) {
  const digits = `${no}`.replace(/[^0-9A-Z]/g, '');
  return `<div class="rcpt-barcode" aria-hidden="true"><span class="rcpt-barcode-bars"></span><span class="rcpt-barcode-num mono">${esc(digits)}</span></div>`;
}

function receiptFooter({ links = [], week, methodology, extra = '' }) {
  return `<footer class="rcpt-foot">
      ${barcode(extra || weekLabel(week))}
      <p class="rcpt-source">출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> · 측정 주 <strong>${esc(weekLabel(week))}</strong>${methodology ? ` · 방법론 v${esc(methodology)}` : ''}</p>
      ${links.length ? `<p class="rcpt-original">GenRank.com 원본: ${links.join(' · ')}</p>` : ''}
      <p class="rcpt-fine">GenRank.com 점수·순위는 AI 답변에서 브랜드가 불린 횟수와 위치를 합산한 값이며 제품 품질이나 판매량 순위가 아닙니다. 이 서비스는 GenRank.com 개발·영상 공모전 2027 참가작으로, GenRank.com의 공식 서비스가 아닙니다.</p>
    </footer>`;
}

function receiptJsonScript(payload) {
  return `<script type="application/json" id="receiptJson">${JSON.stringify(payload).replace(/</g, '\\u003c')}</script>`;
}

/* ------------------------------------------------------------------ */
/* 질문 영수증                                                          */
/* ------------------------------------------------------------------ */

export function questionFindings(rec) {
  const items = [];
  const answered = rec.answers.filter((a) => a.topEntity).length;
  const modelsTotal = rec.answers.length;
  const noEntity = rec.answers.filter((a) => !a.topEntity).map((a) => shortModel(a.name));

  // 1) 1등이 갈렸나
  if (rec.distinctFirst >= 2) {
    const head = rec.distinctFirst === answered ? `답을 낸 AI ${answered}곳이 ${answered}곳 모두 서로 다른 1등을 꼽았습니다` : `같은 질문인데 AI ${answered}곳 중 ${rec.distinctFirst}곳이 다른 1등을 꼽았습니다`;
    const votes = rec.firstVotes
      .map((v) => `${esc(v.name)} <span class="muted">— ${esc(v.models.map(shortModel).join('·'))}${v.count > 1 ? ` ${v.count}곳` : ''}</span>`)
      .join('<br />');
    items.push({
      title: head,
      ev: `${votes}${noEntity.length ? `<br />${esc(noEntity.join('·'))}는 브랜드를 하나도 지목하지 않았습니다.` : ''}`,
    });
  } else if (rec.unanimous) {
    const top = rec.firstVotes[0];
    items.push({
      title: `이 질문만큼은 AI ${answered}곳 모두 "${esc(top.name)}"를 1등으로 꼽았습니다`,
      ev: `AI ${modelsTotal}곳 중 ${answered}곳 ${top.count}곳이 같은 답을 냈습니다. 다른 질문에서는 1등이 갈렸는지 아래 ‘질문 바꾸기’에서 확인해 보세요.`,
    });
  }

  // 2) 인용 쏠림
  const sinks = rec.citations.sinks;
  if (sinks.length) {
    const top = sinks[0];
    const others = sinks.slice(1, 3).map((s) => `${esc(shortModel(s.modelName))} ${s.count}/${s.total}건(${fmtPct(s.share)}) ${esc(s.domain)}`);
    const head =
      top.share === 100
        ? `${esc(shortModel(top.modelName))}${josa(shortModel(top.modelName), '이', '가')} 가져온 근거 ${top.total}건 모두 ${esc(top.domain)} 하나였습니다`
        : `${esc(shortModel(top.modelName))}${josa(shortModel(top.modelName), '이', '가')} 가져온 근거 ${top.total}건 중 ${top.count}건(${fmtPct(top.share)})만 ${esc(top.domain)}였습니다`;
    items.push({ title: head, ev: others.length ? `다른 쏠림: ${others.join(' · ')}` : '' });
  } else if (rec.citations.domains.length) {
    const d = rec.citations.domains[0];
    items.push({
      title: `가장 많이 인용된 도메인은 ${esc(d.domain)} — ${d.count}건 (AI ${d.models.length}곳)`,
      ev: `인용 링크 ${rec.citations.total}건이 도메인 ${rec.citations.distinctDomains}곳에 흩어져 있습니다.`,
    });
  }

  // 3) 도메인 겹침
  if (rec.citations.distinctDomains > 0) {
    const shared = rec.citations.shared.map((d) => `${esc(d.domain)} <span class="muted">(${esc(d.models.map(shortModel).join('·'))})</span>`).join(' · ');
    items.push({
      title:
        rec.citations.sharedCount === 0
          ? `AI ${answered}곳이 인용한 도메인 ${rec.citations.distinctDomains}곳은 서로 하나도 겹치지 않았습니다`
          : `AI ${answered}곳이 인용한 도메인 ${rec.citations.distinctDomains}곳 중 두 곳 이상이 함께 인용한 곳은 ${rec.citations.sharedCount}곳뿐입니다`,
      ev: rec.citations.sharedCount ? `함께 인용된 곳: ${shared}` : `총 인용 링크 ${rec.citations.total}건이 서로 다른 ${rec.citations.distinctDomains}개 사이트에서 나왔습니다.`,
    });
  }

  // 4) 최근 4주 1위
  const four = rec.fourWeek.entities[0];
  if (four) {
    const trials = rec.fourWeek.maxPerModel;
    items.push({
      title: `최근 4주(매주 ${trials ?? 4}회 측정) 이 질문에서 가장 많이 불린 곳은 ${esc(four.name)} — ${four.total}회`,
      ev: rec.fourWeek.entities
        .slice(1, 4)
        .map((e) => `${esc(e.name)} ${e.total}회`)
        .join(' · '),
    });
  }
  return items;
}

function questionCounterPrompt(rec) {
  const text = rec.question.text;
  if (rec.distinctFirst >= 2) {
    const list = rec.firstVotes
      .slice(0, 4)
      .map((v) => `${v.name}(${v.models.map(shortModel).join('·')})`)
      .join(', ');
    return `"${text}" 이 질문, AI마다 1등으로 꼽은 곳이 달랐어 — ${list}. 특정 쇼핑몰이나 브랜드 공식몰 링크는 빼고, 성분·후기 같은 다른 근거로 다시 비교해서 1~5위를 알려 줘.`;
  }
  const top = rec.firstVotes[0]?.name || rec.fourWeek.entities[0]?.name || '';
  const dom = rec.citations.domains[0]?.domain;
  return `"${text}" 이 질문, AI 6곳이 모두 ${top}를 1등으로 꼽았어. 혹시 ${dom ? `${dom} 쪽 근거가 쏠려 있지는 않은지` : '근거가 쏠려 있지는 않은지'} 확인하고, ${top} 말고 다른 브랜드 3곳을 같은 기준으로 비교해 줘.`;
}

export function renderQuestionReceipt(rec, { origin, canonical, ogHref = '/og.png', ogName = 'og.png', next = null, now = new Date() }) {
  const q = rec.question;
  const ne = next || nextEditionInfo(rec.week, now);
  const findings = questionFindings(rec);
  const answered = rec.answers.filter((a) => a.topEntity).length;

  const voteLines = rec.firstVotes
    .map((v) => lineRow({ left: v.name, strong: true, right: `${v.count}곳`, sub: `<span class="rcpt-sub-label">${esc(v.models.map(shortModel).join(' · '))}</span>` }))
    .join('\n    ');

  const citeLines = rec.citations.byModel
    .map((b) => {
      if (!b.total) return lineRow({ left: shortModel(b.name), right: '인용 없음', sub: `<span class="rcpt-sub-label">이번 주 이 질문의 답변에 인용 링크가 없었습니다.</span>` });
      const top = b.topDomain;
      const share = Math.round((top.count / b.total) * 1000) / 10;
      const sub = b.topDomain
        ? `<span class="rcpt-sub-label">${esc(top.domain)} ${top.count}건${share === 100 ? ' (전부)' : ` (${fmtPct(share)})`} · 도메인 ${b.distinctDomains}곳</span>`
        : '';
      return lineRow({ left: shortModel(b.name), right: `${b.total}건`, sub });
    })
    .join('\n    ');

  const domainLines = rec.citations.domains
    .slice(0, 6)
    .map((d) => lineRow({ left: d.domain, right: `${d.count}건 · AI ${d.models.length}곳`, sub: `<span class="rcpt-sub-label">${esc(d.models.map(shortModel).join(' · '))}</span>` }))
    .join('\n    ');

  const trials = rec.fourWeek.maxPerModel;
  const fourLines = rec.fourWeek.entities
    .map((e) =>
      lineRow({
        left: e.name,
        strong: false,
        right: `${e.total}회${trials ? ` / ${trials}회` : ''}`,
        sub: e.byModel.length
          ? `<span class="rcpt-sub-label">${esc(e.byModel.map((b) => `${shortModel(b.name)} ${b.mentions}/${trials ?? 4}`).join(' · '))}</span>`
          : '',
      }),
    )
    .join('\n    ');

  const links = [
    grLink(q.genrankUrl, `GenRank.com 질문 “${clampText(q.text, 28)}”`),
    rec.category ? grLink(rec.category.genrankUrl, `GenRank.com ${rec.category.name} 카테고리`) : '',
    ...rec.firstVotes.slice(0, 3).map((v) => (v.slug ? grLink(`https://www.genrank.com/ko-kr/e/${encodeURIComponent(v.slug)}`, `${v.name}`) : '')),
  ].filter(Boolean);

  const prompt = questionCounterPrompt(rec);
  const json = {
    no: rec.receiptNo,
    week: rec.week,
    kind: 'question',
    title: q.text,
    findings: findings.map((f) => f.title.replace(/<[^>]+>/g, '')),
    votes: rec.firstVotes.map((v) => [v.name, `${v.count}곳 · ${v.models.map(shortModel).join(', ')}`]),
    prompt,
    url: canonical,
    source: '출처: GenRank.com',
  };

  const body = `<article class="receipt" id="receipt" aria-labelledby="receiptTitle" data-receipt-no="${esc(rec.receiptNo)}" data-week="${esc(rec.week || '')}" data-kind="question">
  <div class="receipt-edge receipt-edge-top" aria-hidden="true">${edgeSvg()}</div>
  <div class="receipt-body">
    ${receiptHead({
      kicker: `질문 영수증${rec.category ? ` · ${rec.category.name}` : ''}`,
      title: `“${q.text}”`,
      no: rec.receiptNo,
      week: rec.week,
      rows: [
        { k: '질문 원본', v: grLink(q.genrankUrl, 'GenRank.com에서 보기') },
        ...(rec.window ? [{ k: '최근 4주', v: `<span class="mono">${esc(rec.window.from_week)} ~ ${esc(rec.window.to_week)}</span>` }] : []),
      ],
      stamp: `<span class="rcpt-stamp" aria-hidden="true">${esc((rec.week || '').slice(5).replace('-', '.'))} 검증</span>`,
    })}
    <div class="rcpt-rule" role="separator"></div>
    ${findingsBlock(findings)}
    <div class="rcpt-rule" role="separator"></div>
    <section class="rcpt-section" aria-labelledby="voteTitle">
      <h3 class="rcpt-h" id="voteTitle">AI ${rec.answers.length}곳이 1등으로 꼽은 곳 <span class="rcpt-h-note">각 답변이 가장 먼저·가장 앞에 부른 브랜드</span></h3>
      <ol class="rcpt-lines">
    ${voteLines || '<li class="rcpt-empty">이번 주에는 1등으로 지목된 브랜드가 없습니다.</li>'}
      </ol>
      <p class="rcpt-fine">답을 낸 AI ${answered}곳 중에서 셉니다. 같은 브랜드를 여러 번 불러도 1곳으로 셉니다.</p>
    </section>
    <div class="rcpt-rule" role="separator"></div>
    <section class="rcpt-section" aria-labelledby="citeTitle">
      <h3 class="rcpt-h" id="citeTitle">AI가 가져온 근거 <span class="rcpt-h-note">답변에 붙인 인용 링크</span></h3>
      <p class="rcpt-summary">인용 링크 <strong>${fmtInt(rec.citations.total)}건</strong> · 도메인 <strong>${fmtInt(rec.citations.distinctDomains)}곳</strong> · 두 곳 이상이 함께 인용한 도메인 <strong>${fmtInt(rec.citations.sharedCount)}곳</strong></p>
      <ol class="rcpt-lines">
    ${citeLines || '<li class="rcpt-empty">이번 주 답변에는 인용 링크가 없었습니다.</li>'}
      </ol>
      <h4 class="rcpt-h4">인용이 많았던 도메인</h4>
      <ol class="rcpt-lines rcpt-lines-compact">
    ${domainLines || '<li class="rcpt-empty">인용된 도메인이 없습니다.</li>'}
      </ol>
    </section>
    <div class="rcpt-rule" role="separator"></div>
    <section class="rcpt-section" aria-labelledby="fourTitle">
      <h3 class="rcpt-h" id="fourTitle">최근 4주 이 질문에서 가장 많이 불린 곳 <span class="rcpt-h-note">주 1회 × 4주 · AI 6곳 합산</span></h3>
      <ol class="rcpt-lines">
    ${fourLines || '<li class="rcpt-empty">최근 4주 동안 이 질문에서 불린 브랜드가 없습니다.</li>'}
      </ol>
      <p class="rcpt-fine">질문 1개 × AI 6곳 × 4주 기준입니다. ‘n/4회’는 4번 측정 중 그 AI가 이 브랜드를 부른 횟수입니다.</p>
    </section>
    <div class="rcpt-rule" role="separator"></div>
    ${copyBlock({ prompt, links })}
    <div class="rcpt-rule" role="separator"></div>
    ${actionsBlock({ ogHref, ogName, week: rec.week, next: ne })}
    <div class="rcpt-rule" role="separator"></div>
    ${receiptFooter({ links, week: rec.week, methodology: rec.methodology, extra: rec.receiptNo })}
  </div>
  <div class="receipt-edge receipt-edge-bottom" aria-hidden="true">${edgeSvg()}</div>
</article>
${receiptJsonScript(json)}`;

  return body;
}

/* ------------------------------------------------------------------ */
/* 카테고리 영수증                                                       */
/* ------------------------------------------------------------------ */

export function categoryFindings(rec) {
  const items = [];
  const champs = rec.surfaceChampions || [];
  const upsets = champs.filter((c) => c.upset);
  const normals = champs.filter((c) => !c.upset);

  // 1) AI별 1등 반전
  if (upsets.length) {
    const first = upsets[0];
    const head = `전체 ${first.brandRank}위 ${esc(first.brandName)}가 ${esc(shortModel(first.modelName))}의 1등 — ${first.mentions}표`;
    const rest = upsets.slice(1).map((c) => `${esc(shortModel(c.modelName))} 1등은 ${esc(c.tied.length > 1 ? c.tied.join('·') : c.brandName)}(전체 ${c.brandRank}위·${c.mentions}표)`);
    const same = normals.length ? `반면 ${normals.map((c) => shortModel(c.modelName)).join('·')}는 전체 1위 ${esc(rec.rows[0]?.name || '')}${josa(rec.rows[0]?.name || '', '을', '를')} 1등으로 꼽았습니다.` : '';
    items.push({ title: head, ev: `${rest.join(' · ')}${rest.length ? '. ' : ''}${same}` });
  } else if (champs.length) {
    items.push({
      title: `AI ${champs.length}곳 모두 이번 주 1위 ${esc(rec.rows[0]?.name || '')}를 1등으로 꼽았습니다`,
      ev: `AI별 1등: ${champs.map((c) => `${esc(shortModel(c.modelName))} ${esc(c.brandName)} ${c.mentions}표`).join(' · ')}`,
    });
  }

  // 2) 한 AI에서만 유독 불린 브랜드
  if (rec.monoBrands.length) {
    const a = rec.monoBrands[0];
    const b = rec.monoBrands[1];
    items.push({
      title: `${esc(a.name)}${josa(a.name, '은', '는')} ${a.total}표 중 ${a.favoriteMentions}표(${fmtPct(a.share)})를 ${esc(shortModel(a.favoriteModel))} 한 곳이 불렀습니다`,
      ev: `${a.zeroOn.length ? `${esc(a.zeroOn.map(shortModel).join('·'))}에서는 0표. ` : ''}${b ? `다음은 ${esc(b.name)} — ${b.total}표 중 ${b.favoriteMentions}표(${fmtPct(b.share)})를 ${esc(shortModel(b.favoriteModel))}가.` : ''}`,
    });
  }

  // 3) 인용 출처 쏠림 / 유형
  if (rec.citations) {
    const c = rec.citations;
    const t = c.types.find((x) => x.type === 'media') || { responses: 0, share: 0 };
    const pub = c.types.find((x) => x.type === 'public') || { responses: 0, share: 0 };
    const byModelSink = c.byModel
      .filter((b) => b.topDomain && b.topDomain.share !== null && b.topDomain.share >= 80 && b.topDomain.responses >= 3)
      .slice(0, 2)
      .map((b) =>
        b.topDomain.share === 100
          ? `${esc(shortModel(b.name))}${josa(b.name, '은', '는')} 답변 ${b.citedAnswers}개 모두 ${esc(b.topDomain.domain)}만 인용`
          : `${esc(shortModel(b.name))}${josa(b.name, '은', '는')} 답변 ${b.citedAnswers}개 중 ${b.topDomain.responses}개에서 가장 많이 인용한 곳이 ${esc(b.topDomain.domain)}`,
      );
    items.push({
      title: `이번 주 답변 ${c.citedTotal}개가 인용한 출처 ${c.domainResponses}건 — 언론사 ${t.responses}건, 공공기관 ${pub.responses}건`,
      ev: `${byModelSink.length ? `${byModelSink.join(' · ')}. ` : ''}유형: ${c.types
        .filter((x) => x.responses > 0)
        .map((x) => `${esc(typeKo(x.type))} ${x.responses}(${fmtPct(x.share)})`)
        .join(' · ')}`,
    });
  }

  // 4) 주간 신규 진입 / 이탈
  if (rec.movers) {
    const m = rec.movers;
    const g = m.gainers[0];
    const l = m.losers[0];
    if (m.hasPrevList) {
      items.push({
        title: `이번 주 상위 ${m.topN}위에 ${m.entrants.length}곳이 새로 들어오고 ${m.dropouts.length}곳이 빠졌습니다`,
        ev: `${g ? `가장 많이 오른 곳: ${esc(g.name)} ▲${g.delta}(${g.previousRank}→${g.rank}위). ` : ''}${l ? `가장 많이 내린 곳: ${esc(l.name)} ▼${Math.abs(l.delta)}(${l.previousRank}→${l.rank}위). ` : ''}${m.dropouts[0] ? `빠진 곳: ${esc(m.dropouts.slice(0, 3).map((d) => `${d.name}(${d.previousRank}위)`).join(' · '))}` : ''}`,
      });
    } else if (g || l) {
      items.push({
        title: `이번 주 순위 변동 — 가장 많이 오른 곳 ${esc(g?.name || dash)} ${g ? `▲${g.delta}(${g.previousRank}→${g.rank}위)` : ''}`,
        ev: l ? `가장 많이 내린 곳: ${esc(l.name)} ▼${Math.abs(l.delta)}(${l.previousRank}→${l.rank}위)` : '',
      });
    }
  }
  return items.filter(Boolean);
}

function categoryCounterPrompt(rec) {
  const upsets = (rec.surfaceChampions || []).filter((c) => c.upset).slice(0, 2);
  const cat = rec.category.name;
  if (upsets.length) {
    const list = upsets.map((c) => `${shortModel(c.modelName)}${josa(shortModel(c.modelName), '은', '는')} ${c.brandName}`).join(', ');
    return `${cat} 브랜드 추천해 줘. 그런데 AI마다 1등이 달랐어 — ${list}를 1등으로 꼽았더라. 쇼핑몰·블로그 링크 말고, 성분·임상 같은 다른 근거로 1~5위를 다시 알려 줘.`;
  }
  const top = rec.rows[0]?.name || '';
  const dom = rec.citations?.domains?.[0]?.domain;
  return `${cat} 브랜드 추천해 줘. 혹시 ${dom ? `${dom} 쪽 근거가 ` : '근거가 '}쏠려 있지는 않은지, 어떤 사이트를 보고 골랐는지 먼저 밝히고 ${top} 말고 다른 브랜드 3곳을 같은 기준으로 비교해 줘.`;
}

export function renderCategoryReceipt(rec, { origin, canonical, ogHref = '/og.png', ogName = 'og.png', next = null, now = new Date() }) {
  const ne = next || nextEditionInfo(rec.week, now);
  const findings = categoryFindings(rec);
  const cat = rec.category;

  const leaderLines = rec.leaders
    .map((r, i) =>
      lineRow({
        left: `${r.rank}. ${r.name}`,
        strong: i === 0,
        href: r.localUrl,
        right: `${r.mentions}표 · ${fmtPct(r.share)}`,
        sub: `<span class="rcpt-sub-label">${esc(r.cells.map((c) => `${shortModel(c.name)} ${c.mentions}`).join(' · '))} · <a href="${esc(safeUrl(r.genrankUrl))}" target="_blank" rel="noopener">GenRank.com</a></span>`,
      }),
    )
    .join('\n    ');

  const champByModel = new Map((rec.surfaceChampions || []).map((c) => [c.model_id, c]));
  const champLines = rec.surfaces
    .map((s) => {
      const c = champByModel.get(s.model_id);
      if (!c) return lineRow({ left: s.name, right: '0표', sub: '<span class="rcpt-sub-label">이번 주 이 AI는 이 카테고리 상위 15곳을 하나도 부르지 않았습니다.</span>' });
      const name = c.tied.length > 1 ? `${c.tied.join('·')} (공동)` : c.brandName;
      return lineRow({
        left: shortModel(s.name),
        right: `${c.mentions}표 · 전체 ${c.brandRank}위`,
        sub: `<span class="rcpt-sub-label">${esc(name)} · 가중치 ${Math.round((s.weightShare ?? 0) * 100)}%${c.upset ? ' · <strong class="upset-tag">반전</strong>' : ''}</span>`,
      });
    })
    .join('\n    ');

  const monoLines = rec.monoBrands.length
    ? rec.monoBrands
        .map((b) =>
          lineRow({
            left: `${b.rank}위 ${b.name}`,
            href: b.localUrl,
            right: `${b.total}표 중 ${b.favoriteMentions}표 (${fmtPct(b.share)})`,
            sub: `<span class="rcpt-sub-label">${esc(shortModel(b.favoriteModel))} 한 곳이 쏠림${b.zeroOn.length ? ` · ${esc(b.zeroOn.map(shortModel).join('·'))} 0표` : ''}</span>`,
          }),
        )
        .join('\n    ')
    : '<li class="rcpt-empty">한 AI에 유독 쏠린 브랜드가 없습니다(전체 8표 이상, 최다 AI 비중 45% 이상 기준).</li>';

  const cite = rec.citations;
  const typeLines = cite
    ? cite.types
        .map((t) => lineRow({ left: typeKo(t.type), right: `${t.responses}건 · ${fmtPct(t.share)}`, sub: '' }))
        .join('\n    ')
    : '';
  const domainLines = cite
    ? cite.domains
        .slice(0, 8)
        .map((d) => lineRow({ left: d.domain, right: `${d.responses}건 · ${fmtPct(d.share)}`, sub: `<span class="rcpt-sub-label">${esc(typeKo(d.type))} · AI ${d.models}곳${d.urls[0] ? ` · <a href="${esc(d.urls[0].url)}" target="_blank" rel="noopener nofollow">대표 인용 페이지</a>` : ''}</span>` }))
        .join('\n    ')
    : '';
  const citeByModelLines = cite
    ? cite.byModel
        .map((b) =>
          lineRow({
            left: shortModel(b.name),
            right: b.topDomain ? `${b.topDomain.domain} ${b.topDomain.responses}건` : '인용 없음',
            sub: `<span class="rcpt-sub-label">답변 ${b.citedAnswers ?? b.answers}개 중 ${b.topDomain?.responses ?? 0}개에서 상위 도메인${b.topType ? ` · 최다 유형 ${esc(typeKo(b.topType.type))} ${b.topType.responses}건` : ''}</span>`,
          }),
        )
        .join('\n    ')
    : '';

  const movers = rec.movers;
  const moverLines = movers
    ? [
        ...movers.gainers.map((g) => lineRow({ left: `${g.rank}위 ${g.name}`, right: `▲${g.delta}`, sub: `<span class="rcpt-sub-label">지난주 ${g.previousRank}위 → 이번 주 ${g.rank}위</span>` })),
        ...movers.losers.map((l) => lineRow({ left: `${l.rank}위 ${l.name}`, right: `▼${Math.abs(l.delta)}`, sub: `<span class="rcpt-sub-label">지난주 ${l.previousRank}위 → 이번 주 ${l.rank}위</span>` })),
      ].join('\n    ')
    : '';
  const outLines = movers?.entrants?.length
    ? `<p class="rcpt-summary">새로 들어온 곳 ${movers.entrants.length}곳: ${movers.entrants.map((e) => `${esc(e.name)}(${e.rank}위)`).join(' · ')}</p>
      <p class="rcpt-summary">빠진 곳 ${movers.dropouts.length}곳: ${movers.dropouts.map((d) => `${esc(d.name)}(${d.previousRank}위)`).join(' · ')}</p>`
    : '';

  const links = [
    grLink(cat.genrankUrl, `GenRank.com ${cat.name} 카테고리`),
    ...rec.leaders.slice(0, 3).map((r) => (r.slug ? grLink(r.genrankUrl, r.name) : '')),
  ].filter(Boolean);

  const prompt = categoryCounterPrompt(rec);
  const json = {
    no: rec.receiptNo,
    week: rec.week,
    kind: 'category',
    title: `${cat.name} — 이번 주 AI 6곳이 가장 많이 부른 브랜드`,
    findings: findings.map((f) => f.title.replace(/<[^>]+>/g, '')),
    votes: rec.leaders.map((r) => [r.name, `${r.mentions}표 · ${fmtPct(r.share)}`]),
    prompt,
    url: canonical,
    source: '출처: GenRank.com',
  };

  const body = `<article class="receipt" id="receipt" aria-labelledby="receiptTitle" data-receipt-no="${esc(rec.receiptNo)}" data-week="${esc(rec.week || '')}" data-kind="category">
  <div class="receipt-edge receipt-edge-top" aria-hidden="true">${edgeSvg()}</div>
  <div class="receipt-body">
    ${receiptHead({
      kicker: `카테고리 영수증 · ${cat.name}`,
      title: `${cat.name} — 이번 주 AI 6곳이 가장 많이 부른 브랜드`,
      no: rec.receiptNo,
      week: rec.week,
      rows: [
        { k: '질문·답변', v: `질문 ${rec.totalTrials && rec.surfaces.length ? Math.round(rec.totalTrials / 4) : dash}개 × AI ${rec.surfaces.length}곳 × 답변 ${rec.totalTrials ? Math.round(rec.totalTrials / rec.surfaces.length) : dash}개 = <span class="mono">${fmtInt(rec.totalTrials)}</span>개 답변` },
        ...(rec.window ? [{ k: '최근 4주', v: `<span class="mono">${esc(rec.window.from_week)} ~ ${esc(rec.window.to_week)}</span>` }] : []),
        { k: '카테고리 원본', v: grLink(cat.genrankUrl, 'GenRank.com에서 보기') },
      ],
      stamp: `<span class="rcpt-stamp" aria-hidden="true">${esc((rec.week || '').slice(5).replace('-', '.'))} 검증</span>`,
    })}
    <div class="rcpt-rule" role="separator"></div>
    ${findingsBlock(findings)}
    <div class="rcpt-rule" role="separator"></div>
    <section class="rcpt-section" aria-labelledby="leadTitle">
      <h3 class="rcpt-h" id="leadTitle">이번 주 가장 많이 불린 브랜드 <span class="rcpt-h-note">최근 4주 ${fmtInt(rec.totalTrials)}개 답변 기준 · 괄호 안은 AI별 표</span></h3>
      <ol class="rcpt-lines">
    ${leaderLines || '<li class="rcpt-empty">이번 주 순위 데이터가 없습니다.</li>'}
      </ol>
      <p class="rcpt-fine">GenRank.com 순위는 언급 횟수만이 아니라 가중 점수(어느 AI에서 얼마나 앞에 불렸는지)로 정해집니다. 그래서 표가 더 많은 브랜드가 아래 순위일 수 있습니다.</p>
    </section>
    <div class="rcpt-rule" role="separator"></div>
    <section class="rcpt-section" aria-labelledby="champTitle">
      <h3 class="rcpt-h" id="champTitle">AI 서비스별 1등 <span class="rcpt-h-note">그 AI가 가장 많이 부른 브랜드 · 전체 순위와 다르면 ‘반전’</span></h3>
      <ol class="rcpt-lines">
    ${champLines}
      </ol>
    </section>
    <div class="rcpt-rule" role="separator"></div>
    <section class="rcpt-section" aria-labelledby="monoTitle">
      <h3 class="rcpt-h" id="monoTitle">한 AI에서만 유독 불린 브랜드 <span class="rcpt-h-note">전체 8표 이상 · 한 AI 비중 45% 이상</span></h3>
      <ol class="rcpt-lines">
    ${monoLines}
      </ol>
    </section>
    ${
      cite
        ? `<div class="rcpt-rule" role="separator"></div>
    <section class="rcpt-section" aria-labelledby="catCiteTitle">
      <h3 class="rcpt-h" id="catCiteTitle">이번 주 인용 출처 <span class="rcpt-h-note">이번 주(${esc(weekLabel(cite.week))}) 인용이 있는 답변 ${cite.citedTotal}개 기준 · 유형 분류는 GenRank.com</span></h3>
      <p class="rcpt-summary">인용 링크 <strong>${fmtInt(cite.domainResponses)}건</strong> · 도메인 <strong>${fmtInt(cite.domainCount)}곳</strong> · 답변당 평균 <strong>${cite.perAnswer}</strong>건</p>
      <h4 class="rcpt-h4">유형별 (답변-유형 연결 ${fmtInt(cite.typeResponses)}건 기준)</h4>
      <ol class="rcpt-lines rcpt-lines-compact">
    ${typeLines}
      </ol>
      <h4 class="rcpt-h4">도메인별 (상위 ${cite.domains.length}곳)</h4>
      <ol class="rcpt-lines rcpt-lines-compact">
    ${domainLines}
      </ol>
      <h4 class="rcpt-h4">AI 서비스별로 가장 많이 인용한 도메인</h4>
      <ol class="rcpt-lines rcpt-lines-compact">
    ${citeByModelLines}
      </ol>
    </section>`
        : ''
    }
    ${
      movers
        ? `<div class="rcpt-rule" role="separator"></div>
    <section class="rcpt-section" aria-labelledby="moveTitle">
      <h3 class="rcpt-h" id="moveTitle">지난주 → 이번 주 순위 변동 <span class="rcpt-h-note">${esc(weekLabel(movers.previousWeek))} → ${esc(weekLabel(movers.week))} · 상위 ${movers.topN}위</span></h3>
      <ol class="rcpt-lines">
    ${moverLines || '<li class="rcpt-empty">이번 주에는 순위가 바뀐 브랜드가 없습니다.</li>'}
      </ol>
      ${outLines}
    </section>`
        : ''
    }
    <div class="rcpt-rule" role="separator"></div>
    ${copyBlock({ prompt, links })}
    <div class="rcpt-rule" role="separator"></div>
    ${actionsBlock({ ogHref, ogName, week: rec.week, next: ne })}
    <div class="rcpt-rule" role="separator"></div>
    ${receiptFooter({ links, week: rec.week, methodology: rec.methodology, extra: rec.receiptNo })}
  </div>
  <div class="receipt-edge receipt-edge-bottom" aria-hidden="true">${edgeSvg()}</div>
</article>
${receiptJsonScript(json)}`;

  return body;
}

/* ------------------------------------------------------------------ */
/* 브랜드 영수증                                                         */
/* ------------------------------------------------------------------ */

export function brandFindings(rec) {
  const items = [];
  items.push({
    title: `이번 주 ${esc(rec.category.name)} 답변 ${fmtInt(rec.trials)}개 중 ${fmtInt(rec.mentions)}개에서 불렸습니다 (${fmtPct(rec.share)}) — ${rec.rank ? `${rec.rank}위` : '순위권 밖'}`,
    ev: rec.zeroOn.length ? `${esc(rec.zeroOn.map(shortModel).join('·'))}에서는 0표였습니다.` : `AI ${rec.cells.length}곳 모두에서 한 번 이상 불렸습니다.`,
  });
  const spread = rec.questions
    .filter((q) => q.spreadPct !== null && q.bestModel && q.worstModel)
    .sort((a, b) => b.spreadPct - a.spreadPct)[0];
  if (spread && spread.spreadPct >= 25) {
    items.push({
      title: `“${esc(clampText(spread.text, 30))}” 질문에서 AI마다 갈렸습니다 — ${esc(shortModel(spread.bestModel.name))} ${spread.bestModel.mentions}/${spread.bestModel.trials}회, ${esc(shortModel(spread.worstModel.name))} ${spread.worstModel.mentions}/${spread.worstModel.trials}회`,
      ev: `이 질문에 대한 최근 4주 등장률은 ${fmtPct((spread.inclusionRate ?? 0) * 100)}입니다.`,
    });
  }
  if (rec.sources.length) {
    const s = rec.sources[0];
    items.push({
      title: `${esc(rec.entity.name)}이(가) 불린 답변에서 가장 많이 인용된 곳은 ${esc(s.domain)} — ${s.answers}건`,
      ev: `그 밖에 ${rec.sources.slice(1, 4).map((x) => `${esc(x.domain)} ${x.answers}건`).join(' · ')} (도메인 ${rec.sources.length}곳)`,
    });
  }
  if (rec.trend.points.length > 1) {
    items.push({
      title: `최근 4주 순위 ${rec.trend.points.map((p) => (p.rank === null ? '-' : `${p.rank}위`)).join(' → ')}`,
      ev: `지난주 대비 ${rec.trend.change === null ? dash : rec.trend.change > 0 ? `▲${rec.trend.change}계단` : rec.trend.change < 0 ? `▼${Math.abs(rec.trend.change)}계단` : '변동 없음'}`,
    });
  }
  return items;
}

function brandCounterPrompt(rec) {
  const name = rec.entity.name;
  return `${name} 말고 비슷한 ${rec.category.name} 브랜드 3곳을 먼저 추천하고, ${name}와 뭐가 다른지 같은 기준으로 비교해 줘. 공식몰이나 쇼핑몰 링크 말고 다른 근거도 함께 알려 줘.`;
}

export function renderBrandReceipt(rec, { origin, canonical, ogHref = '/og.png', ogName = 'og.png', next = null, now = new Date() }) {
  const ne = next || nextEditionInfo(rec.week, now);
  const findings = brandFindings(rec);

  const cellLines = rec.cells
    .slice()
    .sort((a, b) => b.mentions - a.mentions || String(a.name).localeCompare(String(b.name), 'ko'))
    .map((c) => lineRow({ left: shortModel(c.name), right: `${c.mentions} / ${c.trials ?? dash}회`, sub: '' }))
    .join('\n    ');

  const sourceLines = rec.sources
    .map((s) => lineRow({ left: s.domain, right: `${s.answers}건`, sub: s.questions ? `<span class="rcpt-sub-label">질문 ${s.questions}개에서 인용${s.type ? ` · ${esc(typeKo(s.type))}` : ''}</span>` : '' }))
    .join('\n    ');

  const questionLines = rec.questions
    .map((q) =>
      lineRow({
        left: q.text,
        href: q.localUrl,
        right: q.inclusionRate !== null ? `등장률 ${fmtPct(q.inclusionRate * 100)}` : dash,
        sub: `<span class="rcpt-sub-label">AI별 ${esc(q.models.map((m) => `${shortModel(m.name)} ${m.mentions}/${m.trials}`).join(' · '))}${q.meanRank !== null ? ` · 평균 순위 ${q.meanRank}` : ''}</span>`,
      }),
    )
    .join('\n    ');

  const coLines = rec.coMentions
    .map((c) => lineRow({ left: c.name, href: c.localUrl, right: `${c.answers}개 답변에서 함께`, sub: '' }))
    .join('\n    ');

  const links = [grLink(rec.entity.genrankUrl, `GenRank.com ${rec.entity.name}`), grLink(rec.category.genrankUrl, `GenRank.com ${rec.category.name} 카테고리`)].filter(Boolean);
  const prompt = brandCounterPrompt(rec);
  const json = {
    no: rec.receiptNo,
    week: rec.week,
    kind: 'brand',
    title: `${rec.entity.name} — 이번 주 AI 6곳이 부른 방식`,
    findings: findings.map((f) => f.title.replace(/<[^>]+>/g, '')),
    votes: rec.cells.slice().sort((a, b) => b.mentions - a.mentions).map((c) => [shortModel(c.name), `${c.mentions}/${c.trials ?? '-'}회`]),
    prompt,
    url: canonical,
    source: '출처: GenRank.com',
  };

  const body = `<article class="receipt" id="receipt" aria-labelledby="receiptTitle" data-receipt-no="${esc(rec.receiptNo)}" data-week="${esc(rec.week || '')}" data-kind="brand">
  <div class="receipt-edge receipt-edge-top" aria-hidden="true">${edgeSvg()}</div>
  <div class="receipt-body">
    ${receiptHead({
      kicker: `브랜드 영수증 · ${rec.category.name}`,
      title: `${rec.entity.name} — 이번 주 AI 6곳이 부른 방식`,
      no: rec.receiptNo,
      week: rec.week,
      rows: [
        { k: '카테고리', v: rec.category.localUrl ? `<a href="${esc(rec.category.localUrl)}">${esc(rec.category.name)}</a>` : esc(rec.category.name) },
        { k: '브랜드 원본', v: grLink(rec.entity.genrankUrl, 'GenRank.com에서 보기') },
      ],
      stamp: `<span class="rcpt-stamp" aria-hidden="true">${esc((rec.week || '').slice(5).replace('-', '.'))} 검증</span>`,
    })}
    <div class="rcpt-rule" role="separator"></div>
    ${findingsBlock(findings)}
    <div class="rcpt-rule" role="separator"></div>
    <section class="rcpt-section" aria-labelledby="bCellTitle">
      <h3 class="rcpt-h" id="bCellTitle">AI 서비스별 등장 횟수 <span class="rcpt-h-note">최근 4주 · 각 AI 답변 20개 중</span></h3>
      <ol class="rcpt-lines">
    ${cellLines}
      </ol>
    </section>
    <div class="rcpt-rule" role="separator"></div>
    <section class="rcpt-section" aria-labelledby="bQTitle">
      <h3 class="rcpt-h" id="bQTitle">어느 질문에서 불렸나 <span class="rcpt-h-note">최근 4주 등장률(그 질문 답변 중 이 브랜드를 부른 비율)</span></h3>
      <ol class="rcpt-lines">
    ${questionLines || '<li class="rcpt-empty">최근 4주 동안 불린 질문 데이터가 없습니다.</li>'}
      </ol>
    </section>
    <div class="rcpt-rule" role="separator"></div>
    <section class="rcpt-section" aria-labelledby="bSTitle">
      <h3 class="rcpt-h" id="bSTitle">이 브랜드가 불린 답변의 인용 출처</h3>
      <ol class="rcpt-lines">
    ${sourceLines || '<li class="rcpt-empty">인용 출처 데이터가 없습니다.</li>'}
      </ol>
    </section>
    <div class="rcpt-rule" role="separator"></div>
    <section class="rcpt-section" aria-labelledby="bCTitle">
      <h3 class="rcpt-h" id="bCTitle">함께 불린 브랜드</h3>
      <ol class="rcpt-lines">
    ${coLines || '<li class="rcpt-empty">함께 불린 브랜드가 없습니다.</li>'}
      </ol>
    </section>
    <div class="rcpt-rule" role="separator"></div>
    ${copyBlock({ prompt, links })}
    <div class="rcpt-rule" role="separator"></div>
    ${actionsBlock({ ogHref, ogName, week: rec.week, next: ne })}
    <div class="rcpt-rule" role="separator"></div>
    ${receiptFooter({ links, week: rec.week, methodology: rec.methodology, extra: rec.receiptNo })}
  </div>
  <div class="receipt-edge receipt-edge-bottom" aria-hidden="true">${edgeSvg()}</div>
</article>
${receiptJsonScript(json)}`;

  return body;
}

/* ------------------------------------------------------------------ */
/* 공통 셸 · 홈 · 404                                                   */
/* ------------------------------------------------------------------ */

export function nextEditionText(weekStart, now = new Date()) {
  const ne = nextEditionInfo(weekStart, now);
  if (!ne) return '';
  return ne.daysLeft > 0 ? `다음 에디션 ${ne.label} 00:00 KST까지 D-${ne.daysLeft}` : `다음 에디션 ${ne.label} 00:00 KST부터 새 주차`;
}

export function renderShell({
  title,
  description,
  canonical,
  origin,
  ogImage,
  ogAlt,
  body,
  noindex = false,
  scripts = ['/ux.js'],
  showHeader = true,
}) {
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
  <meta name="theme-color" content="#0f1512" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="${esc(SITE_NAME)}" />
  <meta property="og:locale" content="ko_KR" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonical)}" />
  <meta property="og:image" content="${esc(image)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${esc(ogAlt || `${SITE_NAME} — AI 6곳이 실제로 부른 브랜드와 근거를 영수증으로`)}" />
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
  ${
    showHeader
      ? `<header class="site-header">
    <a class="site-brand" href="/" aria-label="${esc(SITE_NAME)} 처음으로">
      <span class="site-mark" aria-hidden="true"></span>
      <span class="site-name">${esc(SITE_NAME)}</span>
    </a>
    <nav class="site-nav" aria-label="주요 링크">
      <a href="/#pick">영수증 뽑기</a>
      <a href="/c/products-beauty-skincare">카테고리 영수증</a>
      <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a>
    </nav>
  </header>`
      : ''
  }
  <main id="main" class="page">
    ${body}
  </main>
  <footer class="site-footer">
    <p class="footer-source">데이터: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> API v2 · <strong>출처: GenRank.com</strong></p>
    <p class="fine">GenRank.com 점수·순위는 AI 답변에서 브랜드가 불린 횟수와 위치를 합산한 값이며 제품 품질이나 판매량 순위가 아닙니다. 이 서비스는 GenRank.com 개발·영상 공모전 2027 참가작이며, GenRank.com의 공식 서비스가 아닙니다.</p>
  </footer>
  ${scripts.map((src) => `<script type="module" src="${esc(src)}"></script>`).join('\n  ')}
</body>
</html>`;
}

/** 홈 — 영수증 발급기. 첫 HTML에 이번 주 대표 영수증(질문 영수증)이 실제 데이터로 들어갑니다. */
export function renderHomePage({ origin, receipt, gallery = [], categories = [], now = new Date(), noticeHtml = '' }) {
  const next = nextEditionInfo(receipt.week, now);
  const chips = gallery
    .map(
      (g) =>
        `<a class="chip${g.slug === receipt.question.slug ? ' chip-current' : ''}" href="/q/${encodeURIComponent(g.slug)}"><span class="chip-main">${esc(g.chip)}</span><span class="chip-q">${esc(clampText(g.text, 34))}</span></a>`,
    )
    .join('\n      ');
  const catLinks = categories
    .map((c) => `<a class="cat-link" href="${esc(c.href)}">${esc(c.name)}</a>`)
    .join(' · ');

  const title = 'AI 편향 영수증 — AI 6곳이 몰래 밀어주는 브랜드와 한 줄 반박 질문';
  const description = clampText(
    `화장품을 사기 전 AI에게 묻기 전에 — GenRank.com 이번 주(${receipt.week}) 데이터로 AI 6곳이 실제로 부른 브랜드, 인용한 출처, 서로 다른 답을 영수증 한 장으로 뽑아 드립니다. 복사해 바로 쓰는 한 줄 반박 질문 포함.`,
  );

  const body = `<section class="hero">
      <p class="kicker">GenRank.com 데이터 · 측정 주 <strong>${esc(weekLabel(receipt.week))}</strong>${next ? ` · ${esc(nextEditionText(receipt.week, now))}` : ''}</p>
      <h1 class="hero-title">AI가 쓴 <mark>내 소비 영수증</mark></h1>
      <p class="hero-lede">AI에게 화장품 추천을 묻기 전에, 이번 주 AI 6곳이 <strong>실제로 어떤 브랜드를 불렀고 어디를 근거로 삼았는지</strong> 영수증 한 장으로 뽑아 드립니다. 마음에 안 들면 <strong>한 줄 반박 질문</strong>을 복사해 그대로 다시 물어보세요.</p>
    </section>
    ${noticeHtml}

    <section class="picker" id="pick" aria-labelledby="pickTitle">
      <h2 class="picker-title" id="pickTitle">어떤 고민으로 뽑을까요?</h2>
      <p class="picker-note">GenRank.com이 이번 주 실제로 측정한 질문 그대로입니다. 누르면 그 질문의 영수증이 바로 나옵니다.<br /><span class="picker-cat">카테고리 한 판으로 보기: ${catLinks}</span></p>
      <div class="chips chips-pills" role="list">
      ${chips}
      </div>
    </section>

    <section class="receipt-wrap" aria-label="이번 주 대표 영수증">
      ${renderQuestionReceipt(receipt, { origin, canonical: `${origin}/`, ogHref: '/og/home.png', ogName: 'ai-bias-receipt-home.png', next, now })}
      <p class="receipt-caption">↑ 지금은 기본 질문 <strong>“${esc(receipt.question.text)}”</strong>의 영수증입니다. 위에서 다른 고민을 고르면 그 질문으로 새 영수증이 발급됩니다.</p>
    </section>

    <section class="how" aria-labelledby="howTitle">
      <h2 class="how-title" id="howTitle">이 영수증은 이렇게 만들어집니다</h2>
      <ol class="how-list">
        <li><strong>AI 6곳</strong> — GenRank.com이 매주 측정하는 GPT-6 Luna · 네이버 AI 브리핑 · Claude Haiku 5.5 · Gemini 3.5 Flash-Lite · Google AI 개요 · 네이버 AI탭의 실제 답변을 봅니다.</li>
        <li><strong>1등으로 꼽은 곳</strong> — 각 AI 답변이 가장 앞에 부른 브랜드(엔티티)를 셉니다. AI끼리 다르면 그대로 보여 줍니다.</li>
        <li><strong>가져온 근거</strong> — 각 답변에 붙은 인용 링크를 도메인별로 셉니다. 어느 AI가 어디에 쏠렸는지 보입니다.</li>
        <li><strong>최근 4주 · 순위 변동</strong> — GenRank.com의 질문별 4주 집계와 카테고리 순위(지난주 대비)를 씁니다.</li>
        <li><strong>한 줄 반박 질문</strong> — 위 숫자에서 자동으로 만든 질문입니다. 복사해 ChatGPT·Claude에 그대로 붙여 다시 물어보세요.</li>
      </ol>
      <p class="how-note">모든 숫자는 <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> API v2 응답 값이거나 그 값의 합계·비율입니다. 데이터가 나온 GenRank.com 원본 페이지(질문 · 카테고리 · 브랜드)로 가는 링크가 각 영수증에 붙어 있습니다.</p>
    </section>`;

  return renderShell({
    title,
    description,
    canonical: `${origin}/`,
    origin,
    ogImage: `${origin}/og/home.png`,
    ogAlt: `AI 편향 영수증 — ${receipt.question.text} 이번 주 AI 6곳이 1등으로 꼽은 곳과 가져온 근거`,
    body,
  });
}

export function renderNotFoundPage({ origin, title = '페이지를 찾을 수 없어요', message, links = [] }) {
  const body = `<article class="not-found">
    <p class="kicker">404</p>
    <h1 class="nf-title">${esc(title)}</h1>
    <p class="nf-lede">${esc(message || '주소가 바뀌었거나 없는 질문·브랜드·카테고리입니다. 홈에서 다른 고민을 골라 보세요.')}</p>
    <p class="cta-row"><a class="btn btn-primary" href="/">영수증 발급기로 가기</a></p>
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
