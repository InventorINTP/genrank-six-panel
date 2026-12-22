/**
 * AI 진열장 플레이북 — 화면 HTML 렌더러 (의존성 없음)
 *
 * 같은 파일을 두 곳에서 씁니다.
 *  - 서버(Cloudflare Pages Functions · Node server.mjs): 개별 페이지(/b/…, /vs/…, /c/…)의 첫 HTML을 통째로 만듭니다.
 *  - 브라우저(public/app.js): 홈에서 비교 결과를 그릴 때 같은 마크업을 씁니다.
 *
 * 모든 값은 GenRank.com API 응답에서 계산된 객체(lib/playbook.mjs)의 값만 출력합니다.
 */

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

const dash = '—';

function fmtInt(n) {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return dash;
  return Number(n).toLocaleString('ko-KR');
}

function fmtScore(n) {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return dash;
  return Number(n).toFixed(1);
}

function fmtPct(v) {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return dash;
  return `${Math.round(Number(v) * 1000) / 10}%`;
}

function fmtWeightShare(v) {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return dash;
  return `${Math.round(Number(v) * 100)}%`;
}

function weekdayKo(isoDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoDate || ''));
  if (!m) return '';
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return ['일', '월', '화', '수', '목', '금', '토'][date.getUTCDay()];
}

function weekLabel(weekStart) {
  if (!weekStart) return dash;
  const wd = weekdayKo(weekStart);
  return wd ? `${weekStart}(${wd})` : weekStart;
}

/** 한국어 조사 고르기 — 받침 여부에 따라 '은/는', '이/가', '을/를', '으로/로'를 붙입니다. */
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

export function josa(name, afterConsonant, afterVowel) {
  return hasBatchim(name) ? afterConsonant : afterVowel;
}

function rankText(rank, total) {
  if (rank === null || rank === undefined) return '순위권 밖';
  return `${fmtInt(rank)}위${total ? ` <span class="muted">/ ${fmtInt(total)}개</span>` : ''}`;
}

function changeText(change) {
  if (change === null || change === undefined) return dash;
  if (change > 0) return `+${change}계단`;
  if (change < 0) return `${change}계단`;
  return '유지';
}

function trendText(entity) {
  const pts = entity?.trend?.points || [];
  if (!pts.length) return dash;
  const seq = pts.map((p) => (p.rank === null || p.rank === undefined ? '-' : `${p.rank}위`)).join(' → ');
  return `${seq} <span class="muted">(${changeText(entity.trend.change)})</span>`;
}

const STATUS_TEXT = {
  blind: '완전 사각지대',
  trail: '뒤짐',
  open: '둘 다 0',
  level: '동점',
  lead: '우세',
};

function statusTag(status, blindSpot) {
  const key = blindSpot ? 'blind' : status;
  return `<span class="status status-${key}">${esc(STATUS_TEXT[key] || key)}</span>`;
}

function safeUrl(url) {
  const s = String(url || '');
  if (s.startsWith('/')) return s;
  if (s.startsWith('https://www.genrank.com/')) return s;
  return '#';
}

function extLink(url, text) {
  return `<a href="${esc(safeUrl(url))}" target="_blank" rel="noopener">${esc(text)}</a>`;
}

/* ------------------------------------------------------------------ */
/* 공통: 안내 띠 / 메타 / 푸터                                          */
/* ------------------------------------------------------------------ */

export function renderNotice(battleOrData) {
  const notice = battleOrData?.fallbackNotice;
  if (!notice) return '';
  return `<p class="notice" role="status">${esc(notice)}</p>`;
}

function renderSourceLine({ week, methodology, window, categoryName, categoryUrl, focusUrl, focusName, rivalUrl, rivalName }) {
  const bits = [];
  if (week) bits.push(`측정 주 <strong>${esc(weekLabel(week))}</strong>`);
  if (methodology) bits.push(`방법론 <strong>v${esc(methodology)}</strong>`);
  if (window?.from_week && window?.to_week) bits.push(`최근 4주 창 <strong>${esc(window.from_week)} ~ ${esc(window.to_week)}</strong>`);
  const links = [];
  if (categoryUrl) links.push(extLink(categoryUrl, `GenRank.com ${categoryName || ''} 카테고리`.replace(/\s+/g, ' ').trim()));
  if (focusUrl) links.push(extLink(focusUrl, `GenRank.com ${focusName} 브랜드`));
  if (rivalUrl && rivalUrl !== focusUrl) links.push(extLink(rivalUrl, `GenRank.com ${rivalName} 브랜드`));
  return `<p class="source-line">${bits.join(' · ')}<br />데이터 원본: ${links.join(' · ')}<br /><strong>출처: GenRank.com</strong></p>`;
}

/* ------------------------------------------------------------------ */
/* 두 브랜드 비교 → 역전 플레이북                                        */
/* ------------------------------------------------------------------ */

function renderPerspective(battle, focusKey, { perspectiveMode, perspectiveHref }) {
  const aName = battle.a?.name || '브랜드 A';
  const bName = battle.b?.name || '브랜드 B';
  const item = (side) => {
    const active = side === focusKey;
    const sideName = side === 'a' ? aName : bName;
    const label = `${sideName}${josa(sideName, '으로', '로')} 보기`;
    const cls = `persp-btn${active ? ' is-active' : ''}`;
    if (perspectiveMode === 'link') {
      const href = typeof perspectiveHref === 'function' ? perspectiveHref(side) : `?me=${side}`;
      return `<a class="${cls}" href="${esc(href)}"${active ? ' aria-current="true"' : ''}>${esc(label)}</a>`;
    }
    return `<button type="button" class="${cls}" data-focus-side="${side}" aria-pressed="${active ? 'true' : 'false'}">${esc(label)}</button>`;
  };
  return `<nav class="persp" aria-label="기준 브랜드 바꾸기">
      <span class="persp-label">기준 브랜드</span>
      ${item('a')}${item('b')}
    </nav>`;
}

export function renderBattlePlaybook(battle, opts = {}) {
  if (!battle || !battle.a || !battle.b) return '<p class="empty">비교 결과가 없습니다.</p>';
  const focusKeyCandidate = opts.focusSide === 'a' || opts.focusSide === 'b' ? opts.focusSide : battle.defaultFocus;
  const focusKey = focusKeyCandidate === 'a' ? 'a' : 'b';
  const otherKey = focusKey === 'a' ? 'b' : 'a';
  const pb = battle.playbooks?.[focusKey] || battle.playbook;
  if (!pb) return '<p class="empty">플레이북을 계산하지 못했습니다.</p>';
  const focusEntity = battle[focusKey];
  const rivalEntity = battle[otherKey];
  const category = battle.category || {};
  const meta = battle.meta || {};
  const tally = battle.tally || { a: 0, b: 0, tie: 0 };
  const focusTally = focusKey === 'a' ? tally.a : tally.b;
  const rivalTally = focusKey === 'a' ? tally.b : tally.a;
  const focusName = focusEntity.name || '기준 브랜드';
  const rivalName = rivalEntity.name || '경쟁 브랜드';
  const nSurf = pb.counts.total;
  const topFlip = pb.flipPriority[0] || null;
  const categoryName = category.name || '카테고리';

  /* ---------- 머리말 ---------- */
  const heading = pb.focusAhead
    ? `${focusName} 수성 플레이북 — ${rivalName}에게 뺏기지 않을 자리`
    : `${focusName} 역전 플레이북 — ${rivalName}${josa(rivalName, '을', '를')} 뒤집는 순서`;

  const summaryBits = [];
  const tallyCompare = focusTally > rivalTally ? '앞서 있습니다' : focusTally < rivalTally ? '뒤져 있습니다' : '팽팽합니다';
  summaryBits.push(
    `${focusName}${josa(focusName, '은', '는')} ${categoryName}에서 GenRank.com 종합 ${focusEntity.rank != null ? `${focusEntity.rank}위` : '순위권 밖'}${focusEntity.total ? `(전체 ${focusEntity.total}개)` : ''}, AI 표면 표심 ${focusTally} : ${rivalTally}(동점 ${tally.tie}곳) — ${tallyCompare}.`,
  );
  if (pb.counts.blind > 0) {
    summaryBits.push(`${nSurf}개 AI 표면 중 ${pb.counts.blind}곳이 완전 사각지대입니다 — 경쟁 브랜드는 불렸는데 우리는 0개 답변입니다.`);
  } else if (pb.counts.open > 0) {
    summaryBits.push(`둘 다 0개 답변인 '빈 진열대'가 ${pb.counts.open}곳 있습니다.`);
  } else {
    summaryBits.push(`완전 사각지대(우리 0개, 경쟁사 언급)인 AI 표면은 없습니다.`);
  }
  if (topFlip) {
    summaryBits.push(
      `역전 우선순위 1번은 <strong>${esc(topFlip.name)}</strong> — ${topFlip.trials ? `최근 4주 ${topFlip.trials}개 답변 중 ` : ''}${focusName} ${topFlip.focusMentions} vs ${rivalName} ${topFlip.rivalMentions}, 경쟁사보다 <strong>+${fmtInt(topFlip.needed)}개 답변</strong> 더 언급되면 역전입니다(가중치 비중 ${fmtWeightShare(topFlip.weightShare)}).`,
    );
  } else {
    summaryBits.push('뒤지거나 비어 있는 AI 표면이 없습니다. 앞선 표면을 지키는 수성 순서를 아래에 정리했습니다.');
  }

  /* ---------- 섹션 번호 (조건부 섹션을 건너뛰지 않도록 순서대로 매깁니다) ---------- */
  let sectionCounter = 0;
  const secNum = () => String(++sectionCounter).padStart(2, '0');

  /* ---------- 역전 우선순위 ---------- */
  const flipRowsHtml = pb.flipPriority
    .map(
      (r) => `<tr>
        <td class="num">${r.priority}</td>
        <th scope="row">${esc(r.name)}</th>
        <td class="num">${fmtInt(r.focusMentions)} vs ${fmtInt(r.rivalMentions)}${r.trials ? ` <span class="muted">/ ${fmtInt(r.trials)}개 답변</span>` : ''}</td>
        <td class="num"><strong>+${fmtInt(r.needed)}개</strong>${r.costPercent != null ? ` <span class="muted">(답변의 ${r.costPercent}%)</span>` : ''}</td>
        <td class="num">${fmtWeightShare(r.weightShare)}</td>
        <td>${statusTag(r.status, r.blindSpot)}</td>
      </tr>`,
    )
    .join('');

  const defenseHtml = pb.defense.length
    ? `<p class="subline"><strong>수성 순서(앞선 표면)</strong>: ${pb.defense
        .map((r) => `${esc(r.name)} <span class="muted">(여유 ${fmtInt(r.margin)}개 · 가중치 ${fmtWeightShare(r.weightShare)})</span>`)
        .join(' → ')}</p>`
    : '';

  const flipSection = `<section class="section" id="flip-priority" aria-labelledby="flip-title">
      <header class="section-head">
        <span class="section-num">${secNum()}</span>
        <h2 id="flip-title">역전 우선순위</h2>
      </header>
      <p class="section-note">기준 브랜드(${esc(focusName)})가 아직 앞서지 못한 AI 표면만 추렸습니다. ① 필요한 추가 언급 수가 적을수록 ② GenRank.com AI 서비스 가중치 비중이 클수록 먼저입니다. <strong>필요한 추가 언급 수 = 경쟁사 언급 수 − 우리 언급 수 + 1</strong>(동점·둘 다 0은 1개).</p>
      ${
        flipRowsHtml
          ? `<div class="table-wrap"><table class="data-table">
        <thead><tr><th scope="col">순위</th><th scope="col">AI 표면</th><th scope="col">${esc(focusName)} vs ${esc(rivalName)}</th><th scope="col">필요한 추가 언급</th><th scope="col">가중치 비중</th><th scope="col">상태</th></tr></thead>
        <tbody>${flipRowsHtml}</tbody>
      </table></div>`
          : `<p class="empty">앞서지 못한 AI 표면이 없습니다. 모든 비어 있지 않은 표면에서 기준 브랜드가 앞서 있습니다.</p>`
      }
      ${defenseHtml}
    </section>`;

  /* ---------- 02 AI 표면별 사각지대 요약 ---------- */
  const surfaceRowsHtml = pb.surfaces
    .map(
      (r) => `<tr${r.blindSpot ? ' class="row-blind"' : ''}>
        <th scope="row">${esc(r.name)}</th>
        <td class="num">${fmtInt(r.focusMentions)}</td>
        <td class="num">${fmtInt(r.rivalMentions)}</td>
        <td class="num">${r.trials != null ? fmtInt(r.trials) : dash}</td>
        <td>${statusTag(r.status, r.blindSpot)}</td>
      </tr>`,
    )
    .join('');

  const blindSummary = pb.blindSpots.length
    ? `<p class="callout"><strong>완전 사각지대 ${pb.blindSpots.length}곳</strong> — ${pb.blindSpots
        .map((r) => `${esc(r.name)}(${esc(rivalName)} ${fmtInt(r.rivalMentions)}개 답변 · 우리 0개)`)
        .join(', ')}</p>`
    : `<p class="callout callout-calm">우리가 0개 답변인데 경쟁 브랜드는 불린 AI 표면은 없습니다.</p>`;

  const gapSection = `<section class="section" id="shelf-gap" aria-labelledby="gap-title">
      <header class="section-head">
        <span class="section-num">${secNum()}</span>
        <h2 id="gap-title">AI 표면별 사각지대 요약</h2>
      </header>
      <p class="section-note">최근 4주 동안 ${esc(categoryName)} 질문에 대한 AI 서비스별 답변 중, 각 브랜드 이름이 나온 답변 수입니다. 한 줄이 AI 서비스 한 곳(AI 진열장의 한 칸)입니다.</p>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th scope="col">AI 표면</th><th scope="col">${esc(focusName)}</th><th scope="col">${esc(rivalName)}</th><th scope="col">답변 수</th><th scope="col">상태</th></tr></thead>
        <tbody>${surfaceRowsHtml}</tbody>
      </table></div>
      ${blindSummary}
    </section>`;

  /* ---------- 03 카테고리 역전 우선순위 ---------- */
  const allCategoryRows = [...pb.categoryFlips, ...pb.categoryDefense];
  const categoryRowsHtml = allCategoryRows
    .map((c) => {
      let verdict;
      if (c.focusRank === c.rivalRank) verdict = '<span class="status status-level">동순위</span>';
      else if (c.ahead) verdict = '<span class="status status-lead">우세</span>';
      else verdict = '<span class="status status-trail">뒤짐</span>';
      return `<tr>
        <th scope="row"><a href="/c/${encodeURIComponent(c.key)}">${esc(c.name)}</a>${c.isCurrent ? ' <span class="mark-current">현재</span>' : ''}</th>
        <td class="num">${c.focusRank}위</td>
        <td class="num">${c.rivalRank}위</td>
        <td class="num">${c.focusRank === c.rivalRank ? '0' : `${c.rankGap}계단`}</td>
        <td class="num">${c.total != null ? fmtInt(c.total) : dash}</td>
        <td>${verdict}</td>
      </tr>`;
    })
    .join('');

  const nearestCat = pb.categoryFlips.find((c) => c.rankGap > 0);
  const categorySection =
    allCategoryRows.length > 1
      ? `<section class="section" id="category-gap" aria-labelledby="cat-title">
      <header class="section-head">
        <span class="section-num">${secNum()}</span>
        <h2 id="cat-title">카테고리 역전 우선순위</h2>
      </header>
      <p class="section-note">두 브랜드가 함께 순위에 오른 카테고리의 GenRank.com 순위 격차입니다. 대표 카테고리는 두 브랜드가 모두 높은 순위에 오른 업종 카테고리로 자동 선택되고, 위의 카테고리 칩으로 바꿀 수 있습니다. ${
        nearestCat ? `가장 가까운 역전 카테고리는 <strong>${esc(nearestCat.name)}</strong> — ${nearestCat.rankGap}계단 뒤입니다.` : ''
      }</p>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th scope="col">카테고리</th><th scope="col">${esc(focusName)}</th><th scope="col">${esc(rivalName)}</th><th scope="col">격차</th><th scope="col">전체 브랜드</th><th scope="col">상태</th></tr></thead>
        <tbody>${categoryRowsHtml}</tbody>
      </table></div>
    </section>`
      : '';

  /* ---------- 04 인용 출처 사각지대 ---------- */
  const focusSources = Array.isArray(focusEntity.sources) ? focusEntity.sources : [];
  const rivalOnly = pb.citationGap.rivalOnly;
  const ownMark = (item) => (item.ownSite ? ' <span class="muted">(자사 사이트)</span>' : '');
  const rivalOnlyHtml = rivalOnly.length
    ? `<ul class="plain-list">${rivalOnly
        .map((s) => `<li><span>${esc(s.domain)}${ownMark(s)}</span><span class="pl-val">${s.answers != null ? `${fmtInt(s.answers)}개 답변` : dash}</span></li>`)
        .join('')}</ul>`
    : '<p class="empty">경쟁사에만 인용된 출처가 없습니다.</p>';
  const focusSourcesHtml = focusSources.length
    ? `<ul class="plain-list">${focusSources
        .map((s) => `<li><span>${esc(s.domain)}${s.ownSite ? ' <span class="muted">(자사 사이트)</span>' : ''}</span><span class="pl-val">${s.answers != null ? `${fmtInt(s.answers)}개 답변` : dash}</span></li>`)
        .join('')}</ul>`
    : '<p class="empty">표본에 인용 출처 정보가 없습니다.</p>';
  const rivalOwnSites = rivalOnly.filter((s) => s.ownSite);
  const rivalOtherSites = rivalOnly.filter((s) => !s.ownSite);
  const citationAction = rivalOnly.length
    ? `<p class="action-note"><strong>제안</strong> — ${
        rivalOtherSites.length ? `${rivalOtherSites.slice(0, 2).map((s) => esc(s.domain)).join(', ')}에서 다뤄지는 내용을 우리 브랜드 콘텐츠·상세 페이지가 근거로 쓰일 수 있게 정리해 보세요. ` : ''
      }${
        rivalOwnSites.length ? `${esc(rivalOwnSites.map((s) => s.domain).join(', '))}${josa(rivalOwnSites[0].domain, '은', '는')} 경쟁사 자사 사이트입니다 — 우리도 자사 사이트와 상세 페이지가 AI 답변에 인용될 수 있게 근거를 정리해 보세요. ` : ''
      }(GenRank.com 인용 출처 집계 기준)</p>`
    : '';

  const citationSection = `<section class="section" id="citation-gap" aria-labelledby="cit-title">
      <header class="section-head">
        <span class="section-num">${secNum()}</span>
        <h2 id="cit-title">인용 출처 사각지대</h2>
      </header>
      <p class="section-note">GenRank.com overview가 집계한 '이 브랜드를 언급한 답변이 인용한 사이트'입니다(최근 4주, 인용한 답변 수). 경쟁사에는 인용됐는데 우리에게는 없는 출처부터 보세요.</p>
      <div class="split">
        <div>
          <h3>${esc(rivalName)}에만 인용된 출처</h3>
          ${rivalOnlyHtml}
        </div>
        <div>
          <h3>${esc(focusName)}의 인용 출처</h3>
          ${focusSourcesHtml}
        </div>
      </div>
      ${citationAction}
    </section>`;

  /* ---------- 05 질문별 사각지대 ---------- */
  const questionSection = pb.questionFlips.length
    ? `<section class="section" id="question-gap" aria-labelledby="q-title">
      <header class="section-head">
        <span class="section-num">${secNum()}</span>
        <h2 id="q-title">질문별 사각지대</h2>
      </header>
      <p class="section-note">두 브랜드의 GenRank.com 상위 질문(overview가 주는 각 브랜드 상위 질문, 최대 10개) 중 같은 질문에 함께 오른 질문만 비교했습니다. 그 질문에서 경쟁사가 더 많이 불린 이 화면의 AI 서비스 6곳 표면만 추렸습니다.</p>
      <ul class="gap-list">
        ${pb.questionFlips
          .map(
            (q) => `<li>
            <p class="gap-q">${esc(q.text)}</p>
            <p class="gap-models">${q.behind
              .map((b) => `<span>${esc(b.name)} <strong>${fmtInt(b.focusMentions)} vs ${fmtInt(b.rivalMentions)}</strong>${b.trials ? ` <span class="muted">/ ${fmtInt(b.trials)}개 답변</span>` : ''}</span>`)
              .join(' · ')}</p>
          </li>`,
          )
          .join('')}
      </ul>
    </section>`
    : '';

  /* ---------- 06 판정 근거 ---------- */
  const coOnly = pb.coMentionGap.rivalOnly;
  const coOnlyHtml = coOnly.length
    ? `<p class="subline"><strong>${esc(rivalName)}${josa(rivalName, '과', '와')} 자주 함께 불린 브랜드 중 ${esc(focusName)} 상위 3개에는 없는 곳</strong>: ${coOnly
        .map((x) => `${esc(x.name)}${x.answers != null ? ` (${fmtInt(x.answers)}개 답변)` : ''}`)
        .join(', ')} <span class="muted">— overview의 상위 3개 동반 언급 목록 비교</span></p>`
    : '';

  const top5 = (battle.categoryTop || [])
    .map((r) => {
      const mark = r.isA ? ' (A)' : r.isB ? ' (B)' : '';
      const label = r.slug ? `<a href="/b/${encodeURIComponent(r.slug)}">${esc(r.name)}</a>` : esc(r.name);
      return `<li><span class="top-rank">${r.rank}</span> <span>${label}${mark}</span> <span class="pl-val">${r.mentions != null ? `${fmtInt(r.mentions)}개 답변` : dash}</span></li>`;
    })
    .join('');

  const evidenceSection = `<section class="section" id="evidence" aria-labelledby="ev-title">
      <header class="section-head">
        <span class="section-num">${secNum()}</span>
        <h2 id="ev-title">판정 근거</h2>
      </header>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th scope="col">지표</th><th scope="col">${esc(focusName)}</th><th scope="col">${esc(rivalName)}</th></tr></thead>
        <tbody>
          <tr><th scope="row">${esc(categoryName)} 종합 순위</th><td class="num">${rankText(focusEntity.rank, focusEntity.total)}</td><td class="num">${rankText(rivalEntity.rank, rivalEntity.total)}</td></tr>
          <tr><th scope="row">GenRank.com 점수</th><td class="num">${fmtScore(focusEntity.score)}</td><td class="num">${fmtScore(rivalEntity.score)}</td></tr>
          <tr><th scope="row">최근 4주 언급 답변</th><td class="num">${fmtInt(focusEntity.mentions4w)}</td><td class="num">${fmtInt(rivalEntity.mentions4w)}</td></tr>
          <tr><th scope="row">최근 4주 순위 추이</th><td class="num">${trendText(focusEntity)}</td><td class="num">${trendText(rivalEntity)}</td></tr>
          <tr><th scope="row">두 브랜드가 함께 불린 답변</th><td colspan="2" class="num">${battle.together != null ? `${fmtInt(battle.together)}개` : dash}</td></tr>
        </tbody>
      </table></div>
      ${coOnlyHtml}
      ${
        top5
          ? `<div class="split split-tight"><div><h3>${esc(categoryName)} 상위 5</h3><ol class="top-list">${top5}</ol></div><div><h3>숫자 읽는 법</h3><p class="footnote">'AI 표면별 언급'은 최근 4주 동안 그 카테고리 질문에 대한 AI 서비스 답변 중 브랜드 이름이 나온 답변 수입니다. GenRank.com 점수는 상한이 없어 같은 카테고리 안에서만 비교할 수 있고, AI 추천은 제품 품질·판매량 순위가 아닙니다. 표본이 작으면 한 칸 차이는 우연일 수 있습니다.</p></div></div>`
          : ''
      }
    </section>`;

  const shareBtn = opts.interactive
    ? `<button type="button" class="btn" id="shareBtn">결과 링크 복사</button>`
    : '';
  const titleTag = opts.headingTag === 'h1' ? 'h1' : 'h2';
  const aSlug = battle.a.slug || battle.a.id;
  const bSlug = battle.b.slug || battle.b.id;
  const hrParams = new URLSearchParams();
  if (aSlug) hrParams.set('a', aSlug);
  if (bSlug) hrParams.set('b', bSlug);
  if (category.key) hrParams.set('category', category.key);
  const homeLinks = [
    aSlug ? `<a href="/b/${encodeURIComponent(aSlug)}">${esc(battle.a.name)} 브랜드 사각지대</a>` : '',
    bSlug ? `<a href="/b/${encodeURIComponent(bSlug)}">${esc(battle.b.name)} 브랜드 사각지대</a>` : '',
    category.key ? `<a href="/c/${encodeURIComponent(category.key)}">${esc(categoryName)} 진열장 순위</a>` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return `<article class="playbook" data-focus-side="${focusKey}">
    <header class="pb-head">
      ${renderPerspective(battle, focusKey, opts)}
      <p class="kicker">AI 진열장 사각지대 &amp; 역전 액션 · ${esc(categoryName)}</p>
      <${titleTag} class="pb-title">${esc(heading)}</${titleTag}>
      <p class="pb-summary">${summaryBits.join(' ')}</p>
      <p class="pb-meta">표심 ${focusKey === 'a' ? 'A' : 'B'} 기준 ${focusTally} : ${rivalTally} · 동점 ${tally.tie}곳 · 측정 주 ${esc(weekLabel(meta.week_start))} · 방법론 v${esc(meta.methodology_version || dash)} ${shareBtn}</p>
    </header>
    ${renderNotice(battle)}
    ${flipSection}
    ${gapSection}
    ${categorySection}
    ${citationSection}
    ${questionSection}
    ${evidenceSection}
    <p class="cta-row"><a class="btn" href="/?${esc(hrParams.toString())}">홈에서 카테고리 바꿔 다시 보기</a> ${homeLinks}</p>
    <p class="source-line">${meta.window?.from_week ? `최근 4주 창 <strong>${esc(meta.window.from_week)} ~ ${esc(meta.window.to_week)}</strong> · ` : ''}측정 주 <strong>${esc(weekLabel(meta.week_start))}</strong> · 방법론 <strong>v${esc(meta.methodology_version || dash)}</strong><br />데이터 원본: ${extLink(meta.categoryUrl, `GenRank.com ${categoryName} 카테고리`)} · ${extLink(focusEntity.genrankUrl, `GenRank.com ${focusName} 브랜드`)} · ${extLink(rivalEntity.genrankUrl, `GenRank.com ${rivalName} 브랜드`)}<br /><strong>출처: GenRank.com</strong></p>
    <p class="footnote">이 페이지는 GenRank.com API v2 응답을 계산한 화면이며 GenRank.com의 공식 서비스가 아닙니다. '역전 우선순위'의 필요한 추가 언급 수는 측정된 언급 수 차이로 계산한 계획용 수치입니다.</p>
  </article>`;
}

/* ------------------------------------------------------------------ */
/* 브랜드 사각지대 페이지 (/b/<slug>)                                    */
/* ------------------------------------------------------------------ */

function caategoriesTable(data) {
  const rows = [...data.categories]
    .sort((a, b) => (a.generic ? 1 : 0) - (b.generic ? 1 : 0) || (a.rank ?? 1e9) - (b.rank ?? 1e9) || (a.total ?? 1e9) - (b.total ?? 1e9))
    .map(
      (c) => `<tr${c.key === data.category.key ? ' class="row-current"' : ''}>
        <th scope="row"><a href="/c/${encodeURIComponent(c.key)}">${esc(c.name)}</a>${c.key === data.category.key ? ' <span class="mark-current">현재</span>' : ''}</th>
        <td class="num">${rankText(c.rank, c.total)}</td>
        <td class="num">${fmtScore(c.score)}</td>
        <td class="num">${fmtInt(c.mentions4w)}</td>
        <td class="num">${fmtInt(c.questions)}</td>
        <td>${extLink(c.genrankUrl, 'GenRank.com')}</td>
      </tr>`,
    )
    .join('');
  return `<div class="table-wrap"><table class="data-table">
      <thead><tr><th scope="col">카테고리</th><th scope="col">순위</th><th scope="col">점수</th><th scope="col">4주 언급 답변</th><th scope="col">질문 수</th><th scope="col">원본</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
}

export function renderBrandGap(data) {
  if (!data || !data.entity) return '<p class="empty">브랜드 데이터가 없습니다.</p>';
  const { entity, category, counts, meta } = data;
  const topFlip = data.flipPriority[0] || null;
  const topBlind = data.blindSpots[0] || null;

  const summaryBits = [];
  summaryBits.push(
    `${entity.name}${josa(entity.name, '은', '는')} GenRank.com ${category.name}에서 ${category.rank != null ? `${fmtInt(category.rank)}위(전체 ${fmtInt(category.total)}개)` : '순위권 밖'}입니다${category.key && category.isFlagship ? ' — 이 브랜드가 가장 높은 순위에 오른 대표 카테고리입니다' : ''}.`,
  );
  if (counts.blind > 0) summaryBits.push(`${counts.total}개 AI 표면 중 ${counts.blind}곳이 완전 사각지대입니다 — 이 브랜드는 0개 답변인데 같은 카테고리의 다른 브랜드는 언급됐습니다.`);
  else summaryBits.push(`${counts.total}개 AI 표면 모두에서 이 브랜드가 최소 1개 답변에 언급됐습니다.`);
  if (topFlip) summaryBits.push(`역전 우선순위 1번은 <strong>${esc(topFlip.name)}</strong> — 가장 앞선 다른 브랜드 ${esc(topFlip.bestOther?.name || '')}(${fmtInt(topFlip.bestOther?.mentions ?? 0)}개 답변)보다 <strong>+${fmtInt(topFlip.needed)}개 답변</strong> 더 언급되면 역전입니다.`);

  const flipRows = data.flipPriority
    .map(
      (r, i) => `<tr${r.blindSpot ? ' class="row-blind"' : ''}>
        <td class="num">${r.priority ?? i + 1}</td>
        <th scope="row">${esc(r.name)}</th>
        <td class="num">${fmtInt(r.brandMentions)}</td>
        <td class="num">${r.bestOther ? `${esc(r.bestOther.name)} · ${fmtInt(r.bestOther.mentions)}` : dash}</td>
        <td class="num"><strong>+${fmtInt(r.needed)}개</strong>${r.trials ? ` <span class="muted">/ ${fmtInt(r.trials)}개 답변</span>` : ''}</td>
        <td class="num">${fmtWeightShare(r.weightShare)}</td>
        <td>${statusTag(r.status, r.blindSpot)}</td>
      </tr>`,
    )
    .join('');

  const surfaceRows = data.surfaces
    .map(
      (r) => `<tr${r.blindSpot ? ' class="row-blind"' : ''}>
        <th scope="row">${esc(r.name)}</th>
        <td class="num">${fmtInt(r.brandMentions)}</td>
        <td class="num">${r.bestOther ? `${esc(r.bestOther.name)} · ${fmtInt(r.bestOther.mentions)}` : dash}</td>
        <td class="num">${r.trials != null ? fmtInt(r.trials) : dash}</td>
        <td>${statusTag(r.status, r.blindSpot)}</td>
      </tr>`,
    )
    .join('');

  const questionHtml = data.questions.length
    ? `<ul class="gap-list">${data.questions
        .map(
          (q) => `<li>
          <p class="gap-q">${esc(q.text)}</p>
          <p class="gap-models"><strong>${fmtInt(q.missingModels.length)}개 AI 표면에서 0개</strong> <span class="muted">· 포함률 ${fmtPct(q.inclusionRate)}${q.meanRank != null ? ` · 평균 순위 ${q.meanRank}` : ''}</span><br />${q.missingModels
            .map((m) => esc(m.name))
            .join(', ')}</p>
        </li>`,
        )
        .join('')}</ul>
      <p class="footnote">GenRank.com overview가 주는 이 브랜드의 상위 질문(최대 10개) 중, 답변 표본이 있는데 언급이 0개인 이 화면의 AI 서비스 6곳 표면이 있는 질문만 골랐습니다.</p>`
    : '<p class="empty">질문별 언급 데이터가 없거나, 상위 질문의 모든 AI 표면에서 언급이 있었습니다.</p>';

  const trendSeq = data.trend.points.length
    ? data.trend.points.map((p) => `<span class="trend-week">${esc(p.week_start.slice(5))} ${p.rank != null ? `${p.rank}위` : '-'}</span>`).join(' → ')
    : '<span class="muted">최근 4주 추이 데이터가 없습니다.</span>';

  const sourcesHtml = data.sources.length
    ? `<ul class="plain-list">${data.sources
        .map((s) => `<li><span>${esc(s.domain)}${s.ownSite ? ' <span class="muted">(자사 사이트)</span>' : ''}</span><span class="pl-val">${s.answers != null ? `${fmtInt(s.answers)}개 답변` : dash}</span></li>`)
        .join('')}</ul>`
    : '<p class="empty">표본에 인용 출처 정보가 없습니다.</p>';

  const coHtml = data.coMentions.length
    ? `<ul class="plain-list">${data.coMentions
        .map(
          (c) => `<li><span>${c.vsUrl ? `<a href="${esc(c.vsUrl)}">${esc(c.name)}</a>` : esc(c.name)}</span><span class="pl-val">${c.answers != null ? `${fmtInt(c.answers)}개 답변` : dash}${c.vsUrl ? ' · 비교' : ''}</span></li>`,
        )
        .join('')}</ul>`
    : '<p class="empty">함께 언급된 브랜드 기록이 없습니다.</p>';

  const leaderHtml = data.leaderboard.length
    ? `<ol class="top-list">${data.leaderboard
        .map(
          (r) => `<li><span class="top-rank">${r.rank}</span> <span>${r.slug ? `<a href="/b/${encodeURIComponent(r.slug)}">${esc(r.name)}</a>` : esc(r.name)}${r.isThis ? ' <span class="mark-current">이 브랜드</span>' : ''}</span> <span class="pl-val">${r.mentions != null ? `${fmtInt(r.mentions)}개 답변` : dash}</span></li>`,
        )
        .join('')}</ol>`
    : '<p class="empty">상위 순위 정보가 없습니다.</p>';

  return `<article class="playbook playbook-brand">
    <header class="pb-head">
      <p class="kicker">AI 진열장 사각지대 · 브랜드</p>
      <h1 class="pb-title">${esc(entity.name)} — AI 진열장 사각지대</h1>
      <p class="pb-summary">${summaryBits.join(' ')}</p>
      <p class="pb-meta">${esc(category.name)} 기준 · 측정 주 ${esc(weekLabel(meta.week_start))} · 방법론 v${esc(meta.methodology_version || dash)} · ${extLink(entity.genrankUrl, `GenRank.com에서 ${entity.name} 원본 보기`)}</p>
    </header>
    ${renderNotice(data)}

    <section class="section" id="flip-priority" aria-labelledby="b-flip-title">
      <header class="section-head"><span class="section-num">01</span><h2 id="b-flip-title">역전 우선순위</h2></header>
      <p class="section-note">${esc(category.name)}에서 ${esc(entity.name)}${josa(entity.name, '이', '가')} 아직 가장 앞선 다른 브랜드보다 적게 불렸거나 같은 수준인 AI 표면입니다. <strong>필요한 추가 언급 수 = 가장 앞선 다른 브랜드의 언급 수 − 우리 언급 수 + 1</strong>. ① 적을수록 ② GenRank.com AI 서비스 가중치 비중이 클수록 먼저입니다.</p>
      ${
        flipRows
          ? `<div class="table-wrap"><table class="data-table">
        <thead><tr><th scope="col">순위</th><th scope="col">AI 표면</th><th scope="col">${esc(entity.name)}</th><th scope="col">가장 앞선 다른 브랜드</th><th scope="col">필요한 추가 언급</th><th scope="col">가중치 비중</th><th scope="col">상태</th></tr></thead>
        <tbody>${flipRows}</tbody>
      </table></div>`
          : '<p class="empty">이 카테고리의 모든 비어 있지 않은 AI 표면에서 이 브랜드가 가장 앞섭니다.</p>'
      }
      ${
        data.defense.length
          ? `<p class="subline"><strong>수성 순서(앞선 표면)</strong>: ${data.defense.map((r) => `${esc(r.name)} <span class="muted">(여유 ${fmtInt(r.margin)}개)</span>`).join(' → ')}</p>`
          : ''
      }
    </section>

    <section class="section" id="shelf-gap" aria-labelledby="b-gap-title">
      <header class="section-head"><span class="section-num">02</span><h2 id="b-gap-title">AI 표면별 사각지대 요약</h2></header>
      <p class="section-note">${esc(category.name)} 상위 15개 브랜드(GenRank.com matrix)를 기준으로, ${esc(entity.name)}의 언급 수와 그 표면에서 가장 많이 불린 다른 브랜드를 나란히 놓았습니다.${topBlind ? ` 완전 사각지대 1순위는 <strong>${esc(topBlind.name)}</strong> — ${esc(topBlind.bestOther?.name || '다른 브랜드')}는 ${fmtInt(topBlind.bestOther?.mentions ?? 0)}개 답변에 불렸습니다.` : ''}</p>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th scope="col">AI 표면</th><th scope="col">${esc(entity.name)}</th><th scope="col">가장 많이 불린 다른 브랜드</th><th scope="col">답변 수</th><th scope="col">상태</th></tr></thead>
        <tbody>${surfaceRows}</tbody>
      </table></div>
    </section>

    <section class="section" id="question-gap" aria-labelledby="b-q-title">
      <header class="section-head"><span class="section-num">03</span><h2 id="b-q-title">질문별 사각지대</h2></header>
      ${questionHtml}
    </section>

    <section class="section" id="category-rank" aria-labelledby="b-cat-title">
      <header class="section-head"><span class="section-num">04</span><h2 id="b-cat-title">카테고리 순위</h2></header>
      <p class="section-note">GenRank.com 순위에 오른 카테고리입니다. 카테고리 이름을 누르면 그 카테고리의 AI 진열장 사각지대 순위(/c/…)로 갑니다.</p>
      ${caategoriesTable(data)}
      ${data.above ? `<p class="subline"><strong>바로 위 순위</strong>: ${esc(data.above.name)} (${data.above.rank}위) — ${data.above.rankGap}계단 차${data.above.mentionGap != null ? `, 언급 답변 ${data.above.mentionGap}개 차이(참고)` : ''}</p>` : ''}
      <p class="subline"><strong>최근 4주 순위 추이</strong> (${esc(category.name)}): ${trendSeq}</p>
    </section>

    <section class="section" id="sources" aria-labelledby="b-src-title">
      <header class="section-head"><span class="section-num">05</span><h2 id="b-src-title">인용 출처 · 함께 불린 브랜드</h2></header>
      <div class="split">
        <div>
          <h3>${esc(entity.name)}${josa(entity.name, '을', '를')} 언급한 답변이 인용한 출처</h3>
          ${sourcesHtml}
        </div>
        <div>
          <h3>같은 답변에서 함께 불린 브랜드</h3>
          ${coHtml}
        </div>
      </div>
      <div class="split split-tight">
        <div><h3>${esc(category.name)} 상위 5</h3>${leaderHtml}</div>
        <div><h3>GenRank.com 원본</h3><p class="footnote">${extLink(entity.genrankUrl, `${entity.name} 브랜드 페이지`)} · ${extLink(category.genrankUrl, `${category.name} 카테고리 페이지`)}<br />측정 주 <strong>${esc(weekLabel(meta.week_start))}</strong> · 방법론 <strong>v${esc(meta.methodology_version || dash)}</strong>${meta.window?.from_week ? ` · 최근 4주 창 ${esc(meta.window.from_week)} ~ ${esc(meta.window.to_week)}` : ''}<br /><strong>출처: GenRank.com</strong></p></div>
      </div>
    </section>

    <p class="cta-row"><a class="btn" href="/">다른 브랜드와 비교하기</a> ${extLink(entity.genrankUrl, 'GenRank.com에서 전체 순위 보기')}</p>
    <p class="footnote">이 페이지는 GenRank.com API v2 응답으로 계산했으며 GenRank.com의 공식 서비스가 아닙니다. GenRank.com 점수는 AI가 브랜드를 더 자주·더 앞에서 언급한 정도를 합산한 값으로 상한이 없어 같은 카테고리 안에서만 비교할 수 있습니다.</p>
  </article>`;
}

/* ------------------------------------------------------------------ */
/* 카테고리 진열장 사각지대 순위 페이지 (/c/<key>)                        */
/* ------------------------------------------------------------------ */

export function renderCategoryGap(data) {
  if (!data || !data.category) return '<p class="empty">카테고리 데이터가 없습니다.</p>';
  const { category, surfaceStats, rows, meta } = data;
  const emptiest = surfaceStats[0] || null;

  const summaryBits = [];
  summaryBits.push(`GenRank.com ${esc(category.name)} 상위 ${rows.length}개 브랜드의 AI 진열장을 나란히 놓고, 각 브랜드가 0개 답변인 '사각지대 표면'을 셌습니다.`);
  if (emptiest) summaryBits.push(`가장 비어 있는 진열대는 <strong>${esc(emptiest.name)}</strong> — 상위 ${rows.length}개 브랜드 중 ${emptiest.presentBrands}개만 이 표면에서 언급됐습니다.`);
  summaryBits.push('브랜드 이름을 누르면 그 브랜드의 사각지대·역전 순서(/b/…)로 갑니다.');

  const surfaceRows = surfaceStats
    .map(
      (s, i) => `<tr>
        <td class="num">${i + 1}</td>
        <th scope="row">${esc(s.name)}</th>
        <td class="num"><strong>${s.presentBrands}</strong> / ${rows.length}</td>
        <td class="num">${s.absentBrands}개 브랜드 0개</td>
        <td class="num">${s.avgMentions}</td>
        <td>${s.leader ? (s.leader.slug ? `<a href="/b/${encodeURIComponent(s.leader.slug)}">${esc(s.leader.name)}</a>` : esc(s.leader.name)) + ` <span class="muted">(${fmtInt(s.leader.mentions)}개)</span>` : dash}</td>
        <td class="num">${fmtWeightShare(s.weightShare)}</td>
      </tr>`,
    )
    .join('');

  const brandRows = rows
    .map((r) => `<tr>
      <td class="num">${r.rank}</td>
      <th scope="row">${r.localUrl ? `<a href="${esc(r.localUrl)}">${esc(r.name)}</a>` : esc(r.name)}</th>
      <td class="num">${fmtInt(r.totalMentions)}</td>
      <td class="num">${r.presentCount} / ${data.surfaces.length}</td>
      <td>${r.absent.length ? r.absent.map((a) => esc(a.name)).join(', ') : '<span class="muted">없음</span>'}</td>
      <td class="num">${r.gapToAboveMentions != null ? `+${fmtInt(r.gapToAboveMentions)}개` : dash}${r.justAbove ? ` <span class="muted">/ ${r.justAbove.rank}위 ${esc(r.justAbove.name)}</span>` : ''}</td>
      <td>${r.biggestGap ? `${esc(r.biggestGap.name)} <span class="muted">(−${fmtInt(r.biggestGap.gap)})</span>` : dash}</td>
    </tr>`)
    .join('');

  return `<article class="playbook playbook-category">
    <header class="pb-head">
      <p class="kicker">AI 진열장 사각지대 · 카테고리</p>
      <h1 class="pb-title">${esc(category.name)} AI 진열장 사각지대 순위</h1>
      <p class="pb-summary">${summaryBits.join(' ')}</p>
      <p class="pb-meta">GenRank.com ${esc(category.name)} 상위 ${rows.length}개 브랜드 · 측정 주 ${esc(weekLabel(meta.week_start))} · 방법론 v${esc(meta.methodology_version || dash)} · ${extLink(category.genrankUrl, `GenRank.com ${category.name} 카테고리 원본 보기`)}</p>
    </header>
    ${renderNotice(data)}

    <section class="section" id="surface-saturation" aria-labelledby="c-surf-title">
      <header class="section-head"><span class="section-num">01</span><h2 id="c-surf-title">표면별 포화도 — 비어 있는 진열대</h2></header>
      <p class="section-note">상위 ${rows.length}개 브랜드 중 이 AI 표면에 이름이 오른 브랜드가 적을수록 아직 비어 있는 진열대입니다. 최근 4주 GenRank.com matrix의 AI 서비스별 언급 답변 수를 셌습니다.</p>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th scope="col">순위</th><th scope="col">AI 표면</th><th scope="col">언급된 상위 브랜드</th><th scope="col">비어 있음</th><th scope="col">평균 언급</th><th scope="col">대표 브랜드</th><th scope="col">가중치 비중</th></tr></thead>
        <tbody>${surfaceRows}</tbody>
      </table></div>
    </section>

    <section class="section" id="brand-gap" aria-labelledby="c-brand-title">
      <header class="section-head"><span class="section-num">02</span><h2 id="c-brand-title">브랜드별 사각지대</h2></header>
      <p class="section-note">GenRank.com 순위 순서입니다. '완전 사각지대 표면'은 그 브랜드가 0개 답변인 AI 서비스입니다. '위 순위와 언급 차이'는 참고용이며, 순위는 GenRank.com 점수 기준이라 언급 수 합계 순서와 다를 수 있습니다.</p>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th scope="col">순위</th><th scope="col">브랜드</th><th scope="col">4주 언급</th><th scope="col">언급된 표면</th><th scope="col">완전 사각지대 표면</th><th scope="col">위 순위와 언급 차이</th><th scope="col">가장 큰 표면 격차</th></tr></thead>
        <tbody>${brandRows}</tbody>
      </table></div>
      <p class="footnote">'가장 큰 표면 격차'는 그 AI 표면에서 이 카테고리 상위 브랜드 중 가장 많이 언급된 브랜드와의 언급 수 차이입니다. 데이터 원본: ${extLink(category.genrankUrl, `GenRank.com ${category.name}`)} · 측정 주 <strong>${esc(weekLabel(meta.week_start))}</strong> · 방법론 <strong>v${esc(meta.methodology_version || dash)}</strong> · <strong>출처: GenRank.com</strong></p>
    </section>

    <p class="cta-row"><a class="btn" href="/">내 브랜드로 사각지대 찾기</a> ${extLink(category.genrankUrl, 'GenRank.com에서 전체 순위 보기')}</p>
    <p class="footnote">이 페이지는 GenRank.com API v2 응답으로 계산했으며 GenRank.com의 공식 서비스가 아닙니다. AI 추천은 제품 품질·판매량 순위가 아니며 표본이 작으면 한 칸 차이는 우연일 수 있습니다.</p>
  </article>`;
}

/* ------------------------------------------------------------------ */
/* 전체 문서 껍데기 (SSR 페이지)                                          */
/* ------------------------------------------------------------------ */

const SITE_NAME = 'AI 진열장 플레이북';

export function renderPageShell({
  title,
  description,
  canonical,
  origin,
  ogImage,
  ogType = 'website',
  body,
  noindex = false,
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
  <meta name="theme-color" content="#f4f1e8" />
  <meta property="og:type" content="${esc(ogType)}" />
  <meta property="og:site_name" content="${esc(SITE_NAME)}" />
  <meta property="og:locale" content="ko_KR" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonical)}" />
  <meta property="og:image" content="${esc(image)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${esc(`${SITE_NAME} — AI 서비스 6곳의 진열장에서 빠진 자리와 뒤집을 순서`)}" />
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
      <span class="site-mark" aria-hidden="true">G</span>
      <span class="site-name">${esc(SITE_NAME)}</span>
    </a>
    <nav class="site-nav" aria-label="주요 링크">
      <a href="/">진열장 찾기</a>
      <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a>
    </nav>
  </header>
  <main id="main" class="page">
    ${body}
  </main>
  <footer class="site-footer">
    <p class="footer-source">데이터: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> API v2 · <strong>출처: GenRank.com</strong></p>
    <p class="fine">GenRank.com 점수는 AI가 브랜드를 더 자주·더 앞에서 언급한 정도를 나타내며 제품 품질이나 판매량 순위가 아닙니다. 이 서비스는 GenRank.com 개발·영상 공모전 2027 참가작이며, GenRank.com의 공식 서비스가 아닙니다.</p>
  </footer>
</body>
</html>`;
}

export function renderNotFoundPage({ origin, title = '페이지를 찾을 수 없어요', message, links = [] }) {
  const body = `<article class="playbook not-found">
    <p class="kicker">404</p>
    <h1 class="pb-title">${esc(title)}</h1>
    <p class="pb-summary">${esc(message || '주소가 바뀌었거나 없는 브랜드·카테고리 이름입니다. 홈에서 브랜드를 검색해 보세요.')}</p>
    <p class="cta-row"><a class="btn" href="/">홈에서 브랜드 검색하기</a></p>
    ${links.length ? `<ul class="plain-list">${links.map((l) => `<li><a href="${esc(l.href)}">${esc(l.label)}</a></li>`).join('')}</ul>` : ''}
  </article>`;
  return renderPageShell({
    title: `${title} | ${SITE_NAME}`,
    description: message || '요청하신 페이지를 찾을 수 없습니다.',
    canonical: `${origin}/`,
    origin,
    body,
    noindex: true,
  });
}
