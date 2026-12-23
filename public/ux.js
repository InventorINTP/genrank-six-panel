/**
 * AI 진열장 플레이북 — 화면 상호작용 보조 (모든 SSR 페이지 + 홈에서 공용)
 *
 *  - 복사 버튼: 콘텐츠 브리프 / 액션 플랜 전체 복사
 *  - 체크리스트: 이번 주 할 일 체크 상태를 브라우저(localStorage)에 저장
 *  - 비교 저장: 저장한 시점의 측정 주·완전 사각지대·역전 1순위를 저장하고,
 *               다음 주 에디션에 다시 열면 달라진 수치를 보여 줍니다.
 *
 * 브라우저에서만 동작하며 서버·GenRank.com API로 아무것도 보내지 않습니다.
 */

const LS_FAV = 'genrank.favorites.v1';
const LS_CHECKS = 'genrank.checks.v1';

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 저장 공간이 막혀 있어도 화면은 그대로 동작 */
  }
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function getToast() {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    t.className = 'toast';
    t.setAttribute('role', 'status');
    t.setAttribute('aria-live', 'polite');
    document.body.appendChild(t);
  }
  return t;
}

let toastTimer = null;
export function toast(message) {
  const t = getToast();
  t.textContent = message;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.hidden = true;
  }, 2600);
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(ta);
  if (!ok) throw new Error('copy failed');
}

function sectionPlainText(section) {
  const lines = [];
  section.querySelectorAll('.action-step').forEach((li) => {
    const when = li.querySelector('.action-when')?.textContent?.trim();
    const title = li.querySelector('.action-title')?.textContent?.trim();
    const desc = li.querySelector('.action-desc')?.textContent?.trim();
    const brief = li.querySelector('.brief-text')?.textContent?.trim();
    lines.push([when, title, desc, brief].filter(Boolean).join('\n'));
  });
  return lines.join('\n\n');
}

function favAttrs(box) {
  const d = box.dataset;
  return {
    key: d.saveKey,
    a: d.a || '',
    b: d.b || '',
    focus: d.focus || '',
    category: d.category || '',
    categoryName: d.categoryName || d.category || '',
    week: d.week || '',
    blind: d.blind != null && d.blind !== '' ? Number(d.blind) : null,
    topFlip: d.topFlip || '',
    needed: d.needed != null && d.needed !== '' ? Number(d.needed) : null,
    focusMentions: d.focusMentions != null && d.focusMentions !== '' ? Number(d.focusMentions) : null,
    rivalMentions: d.rivalMentions != null && d.rivalMentions !== '' ? Number(d.rivalMentions) : null,
    aName: d.aName || '',
    bName: d.bName || '',
  };
}

function pageHref(rec) {
  if (rec.focus === 'brand' && rec.a) return `/b/${encodeURIComponent(rec.a)}`;
  if (rec.a && rec.b) {
    const p = `/vs/${encodeURIComponent(rec.a)}-vs-${encodeURIComponent(rec.b)}`;
    const q = new URLSearchParams();
    if (rec.category) q.set('category', rec.category);
    if (rec.focus === 'a' || rec.focus === 'b') q.set('me', rec.focus);
    const s = q.toString();
    return s ? `${p}?${s}` : p;
  }
  return '/';
}

function diffText(saved, cur) {
  const bits = [];
  if (saved.week && cur.week && saved.week !== cur.week) bits.push(`측정 주 ${saved.week} → ${cur.week}`);
  if (saved.blind != null && cur.blind != null && saved.blind !== cur.blind) bits.push(`완전 사각지대 ${saved.blind}곳 → ${cur.blind}곳`);
  if (saved.topFlip && cur.topFlip && saved.topFlip === cur.topFlip && saved.needed != null && cur.needed != null && saved.needed !== cur.needed) {
    bits.push(`${cur.topFlip} 필요한 추가 언급 +${saved.needed}개 → +${cur.needed}개`);
  }
  if (saved.topFlip && cur.topFlip && saved.topFlip !== cur.topFlip) bits.push(`역전 1순위 ${saved.topFlip} → ${cur.topFlip}`);
  if (!bits.length && saved.week && cur.week && saved.week === cur.week) {
    return { same: true, text: `측정 주 ${cur.week}가 아직 같습니다 — 새 에디션(매주 일요일 00:00 KST)이 나오면 달라진 수치를 여기서 보여 드립니다.` };
  }
  return { same: false, text: bits.join(' · ') };
}

function renderSavedSection() {
  const box = document.getElementById('savedSection');
  if (!box) return;
  const favs = readJson(LS_FAV, []);
  if (!favs.length) {
    box.innerHTML = '';
    return;
  }
  const currentBox = document.querySelector('[data-save-key]');
  const cur = currentBox ? favAttrs(currentBox) : null;
  const cards = favs
    .map((f) => {
      const title = f.focus === 'brand' ? `${esc(f.aName || f.a)} (브랜드)` : `${esc(f.aName || f.a)} vs ${esc(f.bName || f.b)}`;
      const bits = [];
      if (f.categoryName || f.category) bits.push(esc(f.categoryName || f.category));
      if (f.week) bits.push(`측정 주 ${esc(f.week)}`);
      if (f.blind != null) bits.push(`완전 사각지대 ${f.blind}곳`);
      if (f.topFlip) bits.push(`역전 1순위 ${esc(f.topFlip)}${f.needed != null ? ` (+${f.needed}개)` : ''}`);
      let diff = '';
      if (cur && cur.key === f.key) {
        const d = diffText(f, cur);
        diff = `<p class="saved-diff${d.same ? '' : ' is-changed'}"><strong>${d.same ? '변화 없음' : '저장한 뒤 달라진 점'}</strong>: ${esc(d.text)}</p>`;
      }
      return `<li class="saved-card">
          <p class="saved-title"><a href="${esc(pageHref(f))}">${title}</a> <span class="saved-at">저장 ${esc((f.savedAt || '').slice(0, 10))}</span></p>
          <p class="saved-meta">${bits.join(' · ')}</p>
          ${diff}
        </li>`;
    })
    .join('');
  box.innerHTML = `<div class="saved-inner">
      <header class="section-head"><span class="section-num">—</span><h2>저장한 비교 — 다음 에디션 때 변화 보기</h2></header>
      <p class="section-note">이 브라우저에만 저장됩니다. 매주 일요일 00:00 KST에 새 에디션이 나오면 다시 열었을 때 달라진 수치를 보여 드립니다.</p>
      <ul class="saved-list">${cards}</ul>
      <p class="cta-row"><button type="button" class="btn btn-ghost btn-small" data-action="clear-favs">저장 목록 비우기</button></p>
    </div>`;
}

function updateCheckProgress(box) {
  const inputs = Array.from(box.querySelectorAll('input[data-check]'));
  const done = inputs.filter((i) => i.checked).length;
  const label = box.querySelector('[data-check-progress]');
  if (label) label.textContent = `${done}/${inputs.length}`;
}

function bindChecklist(box) {
  const key = box.dataset.checklist;
  if (!key) return;
  const all = readJson(LS_CHECKS, {});
  box.querySelectorAll('input[data-check]').forEach((input) => {
    input.checked = Boolean(all[key]?.[input.dataset.check]);
    input.addEventListener('change', () => {
      const state = readJson(LS_CHECKS, {});
      state[key] = state[key] || {};
      state[key][input.dataset.check] = input.checked;
      writeJson(LS_CHECKS, state);
      updateCheckProgress(box);
      toast(input.checked ? '체크 표시를 저장했어요' : '체크를 풀었어요');
    });
  });
  updateCheckProgress(box);
}

function bindSave(box) {
  const btn = box.querySelector('[data-action="save-fav"]');
  if (!btn) return;
  const cur = favAttrs(box);
  const favs = readJson(LS_FAV, []);
  const existing = favs.find((f) => f.key === cur.key);
  let note = box.querySelector('.saved-diff');
  if (existing) {
    const d = diffText(existing, cur);
    if (!note) {
      note = document.createElement('p');
      note.className = `saved-diff${d.same ? '' : ' is-changed'}`;
      const cta = btn.closest('.cta-row') || btn.parentElement;
      cta.parentElement.insertBefore(note, cta);
    }
    note.innerHTML = `<strong>${d.same ? '저장한 비교와 비교' : '저장한 뒤 달라진 점'}</strong>: ${esc(d.text)}`;
  }
  btn.addEventListener('click', () => {
    const list = readJson(LS_FAV, []);
    const rec = { ...cur, savedAt: new Date().toISOString() };
    const idx = list.findIndex((f) => f.key === cur.key);
    if (idx >= 0) list[idx] = rec;
    else list.unshift(rec);
    writeJson(LS_FAV, list.slice(0, 12));
    toast('이 비교를 저장했어요 — 다음 에디션에 다시 열면 달라진 수치를 보여 드려요');
    btn.textContent = '저장됨 ✓';
    renderSavedSection();
    bindUx(document.getElementById('savedSection'));
  });
}

export function bindUx(root = document) {
  if (!root || !root.querySelectorAll) return;

  root.querySelectorAll('[data-copy-target]').forEach((btn) => {
    if (btn.dataset.uxBound) return;
    btn.dataset.uxBound = '1';
    btn.addEventListener('click', async () => {
      const target = document.getElementById(btn.dataset.copyTarget);
      if (!target) return;
      try {
        await copyText(target.textContent.trim());
        toast('브리프를 복사했어요');
      } catch {
        toast('복사하지 못했어요. 브리프 텍스트를 직접 선택해 복사해 주세요.');
      }
    });
  });

  root.querySelectorAll('[data-action="copy-section"]').forEach((btn) => {
    if (btn.dataset.uxBound) return;
    btn.dataset.uxBound = '1';
    btn.addEventListener('click', async () => {
      const section = document.getElementById(btn.dataset.copySection);
      if (!section) return;
      try {
        await copyText(sectionPlainText(section));
        toast('액션 플랜을 복사했어요');
      } catch {
        toast('복사하지 못했어요. 화면의 텍스트를 직접 선택해 복사해 주세요.');
      }
    });
  });

  root.querySelectorAll('[data-checklist]').forEach((box) => {
    if (box.dataset.uxBound) return;
    box.dataset.uxBound = '1';
    bindChecklist(box);
  });

  root.querySelectorAll('[data-save-key]').forEach((box) => {
    if (box.dataset.uxBound) return;
    box.dataset.uxBound = '1';
    bindSave(box);
  });

  root.querySelectorAll('[data-action="clear-favs"]').forEach((btn) => {
    if (btn.dataset.uxBound) return;
    btn.dataset.uxBound = '1';
    btn.addEventListener('click', () => {
      writeJson(LS_FAV, []);
      document.querySelectorAll('.saved-diff').forEach((n) => n.remove());
      renderSavedSection();
      toast('저장 목록을 비웠어요');
    });
  });
}

function initUx() {
  bindUx(document);
  renderSavedSection();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initUx);
  else initUx();
}
