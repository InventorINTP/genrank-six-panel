/**
 * AI 편향 영수증 — 브라우저 상호작용 (의존성 없음)
 *
 *  1) 반박 질문 복사 · 링크 복사
 *  2) 영수증 PNG 저장 (canvas로 영수증 그림을 그려 기기에 저장 · 되면 공유 시트)
 *  3) 인쇄 / PDF
 *  4) 다음 주 영수증 알림(.ics) — 캘린더 앱에 일정으로 추가
 *  5) 이 영수증 저장(localStorage) — 다음 주에 다시 오면 달라진 점을 보여 줌
 */

const STORE_KEY = (pathname) => `ai-bias-receipt:v1:${pathname}`;

function toast(message) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = message;
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.remove(), 2600);
}

function readReceiptJson() {
  const el = document.getElementById('receiptJson');
  if (!el) return null;
  try {
    return JSON.parse(el.textContent || '{}');
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* 복사                                                                 */
/* ------------------------------------------------------------------ */

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

/* ------------------------------------------------------------------ */
/* 영수증 PNG (canvas)                                                  */
/* ------------------------------------------------------------------ */

const C = {
  desk: '#0f1512',
  paper: '#fbf9f1',
  paper2: '#f0ecdc',
  ink: '#14150f',
  ink2: '#3d3e34',
  muted: '#6f6d60',
  soft: '#b9b49f',
  red: '#bf3b2b',
  green: '#1b5b44',
  hi: '#f2cc4b',
};

function wrapLines(ctx, text, maxWidth) {
  const words = String(text || '')
    .split(/\s+/)
    .filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

async function buildReceiptPng(data) {
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
  } catch {
    /* 글꼴 대기는 실패해도 계속 */
  }
  const W = 1080;
  const OUTER = 40;
  const PAPER_X = OUTER;
  const PAD = 64;
  const CONTENT_W = W - PAPER_X * 2 - PAD * 2;
  const F = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  const M = 'ui-monospace, Menlo, Consolas, monospace';

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  // ---- 1단계: 높이 계산 -------------------------------------------------
  let y = 0;
  const ops = [];
  const font = (weight, size, family = F) => `${weight} ${size}px ${family}`;

  function text(str, { weight = 500, size = 30, color = C.ink, family = F, lh = 1.45, align = 'left', after = 0, x = PAPER_X + PAD } = {}) {
    ctx.font = font(weight, size, family);
    const lines = wrapLines(ctx, str, CONTENT_W);
    for (const line of lines) {
      ops.push({ type: 'text', str: line, x: align === 'center' ? W / 2 : x, y, weight, size, color, family, align });
      y += Math.round(size * lh);
    }
    y += after;
  }
  function row(left, right, { size = 30, weightL = 600, weightR = 600, after = 6 } = {}) {
    ctx.font = font(weightL, size, F);
    const lw = ctx.measureText(left).width;
    ctx.font = font(weightR, size, M);
    const rw = ctx.measureText(right).width;
    if (lw + rw + 40 > CONTENT_W) {
      // 한 줄에 안 들어가면 왼쪽 아래에 오른쪽 값을 붙임
      text(left, { weight: weightL, size, after: 0 });
      text(right, { weight: weightR, size, family: M, align: 'right', after });
      return;
    }
    ops.push({ type: 'row', left, right, y, size, weightL, weightR, lw, rw });
    y += Math.round(size * 1.5) + after;
  }
  function dashes(after = 18) {
    ops.push({ type: 'dash', y });
    y += 2 + after;
  }
  function space(px) {
    y += px;
  }

  y += 46; // 위 여백

  text('AI 편향 영수증', { weight: 800, size: 26, lh: 1.2, after: 4 });
  text('AI BIAS RECEIPT', { weight: 500, size: 18, family: M, color: C.muted, after: 18 });
  text(data.title || '', { weight: 900, size: 50, lh: 1.22, after: 14 });
  text(`영수증 번호  ${data.no || ''}`, { weight: 600, size: 24, family: M, color: C.ink2, lh: 1.5, after: 0 });
  text(`측정 주  ${data.week || ''}`, { weight: 600, size: 24, family: M, color: C.ink2, lh: 1.5, after: 4 });
  dashes(20);

  if (Array.isArray(data.findings) && data.findings.length) {
    text('이 영수증에서만 보이는 것', { weight: 800, size: 30, after: 10 });
    data.findings.forEach((f, i) => {
      text(`${String(i + 1).padStart(2, '0')}`, { weight: 700, size: 22, family: M, color: C.red, lh: 1.25, after: 0 });
      text(f, { weight: 700, size: 28, lh: 1.42, after: 16 });
    });
    dashes(20);
  }

  if (Array.isArray(data.votes) && data.votes.length) {
    text('AI 6곳이 1등으로 꼽은 곳', { weight: 800, size: 30, after: 10 });
    for (const [name, value] of data.votes) row(name, value, { size: 28, after: 8 });
    dashes(20);
  }

  if (data.prompt) {
    text('한 줄 반박 질문', { weight: 800, size: 30, after: 10 });
    ctx.font = font(700, 28, F);
    const plines = wrapLines(ctx, data.prompt, CONTENT_W - 36);
    const boxH = plines.length * Math.round(28 * 1.5) + 28;
    ops.push({ type: 'box', y, h: boxH });
    y += 14;
    for (const line of plines) {
      ops.push({ type: 'text', str: line, x: PAPER_X + PAD + 18, y, weight: 700, size: 28, color: C.ink, family: F, align: 'left' });
      y += Math.round(28 * 1.5);
    }
    y += 14 + 20;
    dashes(20);
  }

  // 바코드 자리
  ops.push({ type: 'barcode', y });
  y += 66 + 18;
  text(`출처: GenRank.com · ${data.url || ''}`, { weight: 600, size: 20, family: M, color: C.muted, lh: 1.5, after: 0 });

  y += 46; // 아래 여백

  const H = Math.round(y);
  canvas.width = W;
  canvas.height = H;

  // ---- 2단계: 그리기 ----------------------------------------------------
  ctx.fillStyle = C.desk;
  ctx.fillRect(0, 0, W, H);

  // 톱니 종이
  const TOP = 18;
  const BOT = H - 18;
  const step = 27;
  ctx.fillStyle = C.paper;
  ctx.beginPath();
  ctx.moveTo(PAPER_X, TOP);
  let up = true;
  for (let x = PAPER_X; x <= W - PAPER_X; x += step) {
    ctx.lineTo(x, TOP + (up ? -18 : 0));
    up = !up;
  }
  ctx.lineTo(W - PAPER_X, TOP);
  ctx.lineTo(W - PAPER_X, BOT);
  up = true;
  for (let x = W - PAPER_X; x >= PAPER_X; x -= step) {
    ctx.lineTo(x, BOT + (up ? 18 : 0));
    up = !up;
  }
  ctx.lineTo(PAPER_X, BOT);
  ctx.closePath();
  ctx.fill();

  // 텍스트·요소 (y는 y+TOP 만큼 아래로)
  const off = TOP + 0;
  for (const op of ops) {
    if (op.type === 'text') {
      ctx.font = font(op.weight, op.size, op.family);
      ctx.fillStyle = op.color;
      ctx.textAlign = op.align === 'center' ? 'center' : op.align === 'right' ? 'right' : 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(op.str, op.x, op.y + off);
    } else if (op.type === 'row') {
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.font = font(op.weightL, op.size, F);
      ctx.fillStyle = C.ink;
      ctx.fillText(op.left, PAPER_X + PAD, op.y + off);
      ctx.textAlign = 'right';
      ctx.font = font(op.weightR, op.size, M);
      ctx.fillText(op.right, W - PAPER_X - PAD, op.y + off);
      // 점선 리더
      const startX = PAPER_X + PAD + op.lw + 16;
      const endX = W - PAPER_X - PAD - op.rw - 16;
      if (endX > startX) {
        ctx.strokeStyle = C.soft;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 8]);
        ctx.beginPath();
        ctx.moveTo(startX, op.y + off + op.size * 1.15);
        ctx.lineTo(endX, op.y + off + op.size * 1.15);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (op.type === 'dash') {
      ctx.strokeStyle = C.soft;
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(PAPER_X + PAD, op.y + off);
      ctx.lineTo(W - PAPER_X - PAD, op.y + off);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (op.type === 'box') {
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 3;
      ctx.strokeRect(PAPER_X + PAD, op.y + off, CONTENT_W, op.h);
    } else if (op.type === 'barcode') {
      const bx = PAPER_X + PAD;
      const bw = CONTENT_W;
      let x = bx;
      let i = 0;
      const widths = [5, 3, 8, 3, 4, 7, 3, 5, 9, 3, 4, 3, 7, 5, 3, 8, 3, 4, 9, 3, 6, 3, 4, 8, 3, 5];
      ctx.fillStyle = C.ink;
      while (x < bx + bw) {
        const w = widths[i % widths.length];
        if (i % 2 === 0) ctx.fillRect(x, op.y + off, w, 48);
        x += w + 3;
        i += 1;
      }
    }
  }

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('png failed');
  return blob;
}

async function savePng() {
  const data = readReceiptJson();
  if (!data) return;
  try {
    const blob = await buildReceiptPng(data);
    const fileName = `ai-bias-receipt-${data.no || 'receipt'}.png`;
    const file = new File([blob], fileName, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'AI 편향 영수증', text: data.title || '' });
        toast('영수증 이미지를 공유했습니다');
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('영수증 PNG를 저장했습니다');
  } catch {
    toast('PNG 저장을 하지 못했어요. 인쇄/PDF를 대신 써 보세요');
  }
}

/* ------------------------------------------------------------------ */
/* 다음 주 영수증 알림 (.ics)                                            */
/* ------------------------------------------------------------------ */

function icsDateTime(date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function downloadIcs(nextWeekIso) {
  const data = readReceiptJson() || {};
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(nextWeekIso || ''));
  if (!m) {
    toast('다음 주 날짜를 읽지 못했어요');
    return;
  }
  // 다음 주 일요일 00:00 KST = 토요일 15:00 UTC
  const start = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - 9 * 3600 * 1000);
  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const url = data.url || location.href;
  const esc = (s) => String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AI Bias Receipt//GenRank 2027//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:ai-bias-receipt-${nextWeekIso}@genrank-six-panel.pages.dev`,
    `DTSTAMP:${icsDateTime(new Date())}`,
    `DTSTART:${icsDateTime(start)}`,
    `DTEND:${icsDateTime(end)}`,
    `SUMMARY:${esc('AI 편향 영수증 — 새 주차 영수증 확인')}`,
    `DESCRIPTION:${esc(`GenRank.com 한국어 지수는 매주 일요일 00:00 KST에 새 주차가 됩니다. 지난주 영수증: ${url}`)}`,
    `URL:${url}`,
    'RRULE:FREQ=WEEKLY;COUNT=8',
    'BEGIN:VALARM',
    'TRIGGER:-PT12H',
    'ACTION:DISPLAY',
    'DESCRIPTION:AI 편향 영수증 새 에디션',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ai-bias-receipt-reminder-${nextWeekIso}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('캘린더 알림 파일(.ics)을 내려받았습니다');
}

/* ------------------------------------------------------------------ */
/* 이 영수증 저장 · 지난 영수증과 비교                                   */
/* ------------------------------------------------------------------ */

function renderSavedCompare(saved, current) {
  const box = document.getElementById('savedCompare');
  if (!box) return;
  if (!saved) {
    box.innerHTML = '';
    return;
  }
  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const same = saved.no === current.no;
  if (same) {
    box.innerHTML = `<div class="saved-box"><strong>이 영수증을 저장했습니다.</strong> 영수증 번호 ${esc(saved.no)} · 다음 주 새 에디션이 나오면 다시 열었을 때 달라진 점을 보여 드립니다.</div>`;
    return;
  }
  const diffs = [];
  if (saved.week && current.week && saved.week !== current.week) diffs.push(`측정 주 ${esc(saved.week)} → ${esc(current.week)}`);
  if (saved.top && (current.votes?.[0]?.[0] || '') && saved.top !== current.votes[0][0]) diffs.push(`1등 ${esc(saved.top)} → ${esc(current.votes[0][0])}`);
  else if (saved.top) diffs.push(`1등은 그대로 ${esc(saved.top)}`);
  if (saved.headline && current.findings?.[0] && saved.headline !== current.findings[0]) diffs.push('이 영수증에서만 보이는 것 ①도 바뀌었습니다');
  box.innerHTML = `<div class="saved-box"><strong>지난번에 저장한 영수증과 달라진 점</strong><br />저장: ${esc(saved.no)} (${esc(saved.week || '')}) → 지금: ${esc(current.no)} (${esc(current.week || '')})<br />${diffs.map(esc).join(' · ')}<br /><span class="muted">영수증 번호는 그 주의 숫자가 바뀌면 함께 바뀝니다.</span></div>`;
}

function initSaved(current) {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORE_KEY(location.pathname)) || 'null');
  } catch {
    saved = null;
  }
  if (saved && saved.no && saved.no !== current.no) renderSavedCompare(saved, current);
}

function saveReceipt(current) {
  const payload = {
    no: current.no || '',
    week: current.week || '',
    savedAt: new Date().toISOString(),
    top: current.votes?.[0]?.[0] || '',
    headline: current.findings?.[0] || '',
  };
  try {
    localStorage.setItem(STORE_KEY(location.pathname), JSON.stringify(payload));
  } catch {
    /* 저장소를 못 쓰면 그냥 둔다 */
  }
  renderSavedCompare(payload, current);
}

/* ------------------------------------------------------------------ */
/* 연결                                                                 */
/* ------------------------------------------------------------------ */

function init() {
  const data = readReceiptJson() || {};

  document.addEventListener('click', async (e) => {
    const t = e.target instanceof Element ? e.target.closest('button, a.js-share-link') : null;
    if (!t) return;

    if (t.classList.contains('js-copy')) {
      const target = document.getElementById(t.getAttribute('data-copy-target') || 'counterPrompt');
      if (!target) return;
      const ok = await copyText(target.textContent.trim());
      toast(ok ? '반박 질문을 복사했습니다 — ChatGPT·Claude에 그대로 붙여 보세요' : '복사에 실패했어요. 질문을 길게 눌러 복사해 주세요');
      return;
    }
    if (t.classList.contains('js-save-png')) {
      t.setAttribute('disabled', 'disabled');
      try {
        await savePng();
      } finally {
        t.removeAttribute('disabled');
      }
      return;
    }
    if (t.classList.contains('js-print')) {
      window.print();
      return;
    }
    if (t.classList.contains('js-ics')) {
      downloadIcs(t.getAttribute('data-next-week'));
      return;
    }
    if (t.classList.contains('js-share-link')) {
      if (navigator.share) {
        try {
          await navigator.share({ title: document.title, url: location.href });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      const ok = await copyText(location.href);
      toast(ok ? '링크를 복사했습니다' : '주소창의 링크를 복사해 주세요');
      return;
    }
    if (t.classList.contains('js-save-receipt')) {
      saveReceipt(data);
      return;
    }
  });

  if (data.no) initSaved(data);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
