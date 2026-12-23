/* AI 진열장 플레이북 — 브라우저 앱 (의존성 없음) */
import { renderBattlePlaybook } from '/render.mjs';
import { bindUx, toast } from '/ux.js';

(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const el = {
    nav: $('.site-nav'),
    editionPill: $('#editionPill'),
    editionText: $('#editionText'),
    pickerHint: $('#pickerHint'),
    categoryRow: $('#categoryRow'),
    categoryChips: $('#categoryChips'),
    exampleChips: $('#exampleChips'),
    result: $('#result'),
    content: $('#resultContent'),
  };

  const state = {
    status: null,
    mode: 'live',
    selections: { a: null, b: null },
    battle: null,
    seq: 0,
    lastRun: null,
    combos: { a: null, b: null },
    focusSide: null,
  };

  /* ---------------- dynamic UI nodes (첫 HTML에 숨김 문구를 두지 않기 위해 JS가 만듭니다) ---------------- */

  const ui = { loading: null, error: null, errorTitle: null, errorMessage: null, retryBtn: null, demoBanner: null, modeBadge: null };

  function ensureResultNodes() {
    if (!el.result) return;
    if (!ui.loading) {
      const box = document.createElement('div');
      box.className = 'result-loading';
      box.hidden = true;
      box.innerHTML = `<div class="loading-head"><span class="spinner" aria-hidden="true"></span><p id="loadingText">AI 진열장 6칸을 비교하고 있어요…</p></div>
        <div class="skeleton skeleton-line"></div>
        <div class="skeleton skeleton-line short"></div>
        <div class="skeleton skeleton-block"></div>`;
      el.result.insertBefore(box, el.content || el.result.firstChild);
      ui.loading = box;
    }
    if (!ui.error) {
      const box = document.createElement('div');
      box.className = 'result-error';
      box.hidden = true;
      box.innerHTML = `<p class="kicker">일시 오류</p>
        <h2 id="errorTitle">데이터를 불러오지 못했어요</h2>
        <p id="errorMessage"></p>
        <button id="retryBtn" class="btn" type="button">다시 시도</button>`;
      el.result.insertBefore(box, el.content || el.result.firstChild);
      ui.error = box;
      ui.errorTitle = $('#errorTitle', box);
      ui.errorMessage = $('#errorMessage', box);
      ui.retryBtn = $('#retryBtn', box);
      ui.retryBtn.addEventListener('click', () => {
        if (state.lastRun) runBattle({ category: state.lastRun.category || null });
      });
    }
  }

  function ensureStatusNodes() {
    if (!ui.modeBadge && el.nav) {
      const badge = document.createElement('span');
      badge.id = 'modeBadge';
      badge.className = 'badge';
      badge.hidden = true;
      badge.textContent = '스냅샷 모드';
      el.nav.appendChild(badge);
      ui.modeBadge = badge;
    }
    if (!ui.demoBanner) {
      const header = $('.site-header');
      if (header) {
        const banner = document.createElement('div');
        banner.id = 'demoBanner';
        banner.className = 'demo-banner';
        banner.setAttribute('role', 'status');
        banner.hidden = true;
        header.insertAdjacentElement('afterend', banner);
        ui.demoBanner = banner;
      }
    }
  }

  /* ---------------- utilities ---------------- */

  const esc = (value) =>
    String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  function weekdayKo(isoDate) {
    if (!isoDate) return '';
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoDate));
    if (!m) return '';
    const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    return ['일', '월', '화', '수', '목', '금', '토'][date.getUTCDay()];
  }

  function nextEditionText(weekStart) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(weekStart || ''));
    if (!m) return '';
    const next = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 7));
    const iso = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(next.getUTCDate()).padStart(2, '0')}`;
    const startMs = Date.UTC(next.getUTCFullYear(), next.getUTCMonth(), next.getUTCDate()) - 9 * 60 * 60 * 1000;
    const days = Math.max(0, Math.ceil((startMs - Date.now()) / 86400000));
    return days > 0 ? `다음 에디션 ${iso}(${weekdayKo(iso)}) 00:00 KST까지 D-${days}` : `다음 에디션 ${iso}(${weekdayKo(iso)}) 00:00 KST부터 새 주차`;
  }

  async function fetchJson(url, { timeoutMs = 20000 } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res;
    try {
      res = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
    } catch (err) {
      clearTimeout(timer);
      if (err?.name === 'AbortError') {
        const e = new Error('응답이 너무 오래 걸려요. 잠시 후 다시 시도해 주세요.');
        e.code = 'CLIENT_TIMEOUT';
        throw e;
      }
      const e = new Error('서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.');
      e.code = 'CLIENT_NETWORK';
      throw e;
    }
    clearTimeout(timer);
    let body = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    if (!res.ok || !body || body.ok === false) {
      const e = new Error(body?.error || `요청을 처리하지 못했어요. (HTTP ${res.status})`);
      e.code = body?.code || `HTTP_${res.status}`;
      e.status = res.status;
      throw e;
    }
    return body;
  }

  /* ---------------- status / header ---------------- */

  async function loadStatus() {
    try {
      const status = await fetchJson('/api/status');
      state.status = status;
      state.mode = status.mode === 'demo' ? 'demo' : 'live';
      renderStatus();
      renderExamples();
    } catch (err) {
      if (el.editionPill) el.editionPill.classList.add('is-loading');
      if (el.editionText) el.editionText.textContent = '이번 주 에디션 상태를 불러오지 못했어요';
      state.mode = 'live';
      renderExamples();
    }
  }

  function renderStatus() {
    const s = state.status;
    if (el.editionPill) el.editionPill.classList.remove('is-loading');
    if (!s) return;

    if (state.mode === 'demo') {
      ensureStatusNodes();
      if (ui.modeBadge) ui.modeBadge.hidden = false;
      if (ui.demoBanner) {
        ui.demoBanner.hidden = false;
        ui.demoBanner.innerHTML = `<strong>스냅샷 모드</strong> — API 키가 연결되지 않아 ${esc(s.week_start || '')} 공개 스냅샷(일부)으로 보여드립니다. 실제 배포에서는 GenRank.com API를 실시간으로 불러옵니다.`;
      }
      if (el.editionText) el.editionText.textContent = `스냅샷 · 측정 주 ${s.week_start} · 방법론 v${s.methodology_version} · 출처: GenRank.com`;
      return;
    }

    if (ui.modeBadge) ui.modeBadge.hidden = true;
    if (ui.demoBanner) ui.demoBanner.hidden = true;
    const parts = [];
    if (s.week_start) parts.push(`측정 주 ${s.week_start}(${weekdayKo(s.week_start)})`);
    if (s.runStatus) parts.push(s.runStatus === 'completed' ? '이번 주 측정 완료' : s.runStatus === 'running' ? '이번 주 측정 중' : '측정 상태 확인 필요');
    const next = nextEditionText(s.week_start);
    if (next) parts.push(next);
    parts.push('출처: GenRank.com');
    if (el.editionText) el.editionText.textContent = parts.join(' · ');
  }

  /* ---------------- examples ---------------- */

  function renderExamples() {
    if (!el.exampleChips) return;
    const examples = state.status?.examples || [];
    if (!examples.length) return;
    el.exampleChips.innerHTML = examples
      .map((ex, i) => `<button class="chip" type="button" data-example="${i}">${esc(ex.label)}</button>`)
      .join('');
    $$('#exampleChips [data-example]').forEach((btn) => {
      btn.addEventListener('click', () => applyExample(Number(btn.dataset.example)));
    });
  }

  async function applyExample(index) {
    const ex = (state.status?.examples || [])[index];
    if (!ex) return;
    const parts = String(ex.label || '').split(/\s+vs\s+/i);
    const refToEntity = (ref, name) => ({
      id: ref,
      slug: ref.startsWith('demo:') ? ref.slice(5) : ref,
      name: (name || ref || '').trim(),
      categories: [],
      score_summary: null,
    });
    selectEntity('a', refToEntity(ex.a, parts[0]), { focus: false });
    selectEntity('b', refToEntity(ex.b, parts[1]), { focus: false });
    setHint('');
    state.focusSide = null;
    await runBattle();
  }

  /* ---------------- comboboxes ---------------- */

  function setHint(message, isError = false) {
    if (!el.pickerHint) return;
    el.pickerHint.textContent = message || '';
    el.pickerHint.classList.toggle('is-error', Boolean(isError));
  }

  function setupCombo(slot) {
    const input = $(`#input${slot.toUpperCase()}`);
    if (!input) return;
    const list = $(`#list${slot.toUpperCase()}`);
    const combo = input.closest('.combo');
    const selectedBox = $(`[data-selected="${slot}"]`);

    const comboState = { items: [], active: -1, timer: null, controller: null, open: false, query: '' };
    state.combos[slot] = comboState;

    function closeList() {
      list.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      comboState.active = -1;
      comboState.open = false;
    }

    function openList() {
      if (!comboState.items.length) return;
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      comboState.open = true;
    }

    function highlight(index) {
      const options = $$('.combo-option', list);
      if (!options.length) return;
      comboState.active = (index + options.length) % options.length;
      options.forEach((opt, i) => {
        opt.setAttribute('aria-selected', i === comboState.active ? 'true' : 'false');
      });
      const active = options[comboState.active];
      input.setAttribute('aria-activedescendant', active.id);
      active.scrollIntoView({ block: 'nearest' });
    }

    function renderList(entities, note) {
      comboState.items = entities || [];
      comboState.active = -1;
      if (note) {
        list.innerHTML = `<li class="combo-note" role="presentation">${esc(note)}</li>`;
        list.hidden = false;
        input.setAttribute('aria-expanded', 'true');
        comboState.open = true;
        return;
      }
      if (!entities.length) {
        list.innerHTML = `<li class="combo-note" role="presentation">검색 결과가 없어요. 브랜드 이름을 조금 더 정확히 적어 보세요.</li>`;
        list.hidden = false;
        input.setAttribute('aria-expanded', 'true');
        comboState.open = true;
        return;
      }
      list.innerHTML = entities
        .map((e, i) => {
          const cats = (e.categories || []).slice(0, 2).map((c) => c.name).join(' · ');
          const metaBits = [];
          if (cats) metaBits.push(cats);
          const rate = e.score_summary?.inclusion_rate_4w;
          if (typeof rate === 'number' && Number.isFinite(rate)) metaBits.push(`4주 언급률 ${Math.round(rate * 100)}%`);
          return `<li class="combo-option" role="option" id="opt-${slot}-${i}" data-index="${i}" aria-selected="false">
              <span class="opt-name">${esc(e.name)}</span>
              <span class="opt-meta">${esc(metaBits.join(' · ') || 'GenRank.com 지수')}</span>
            </li>`;
        })
        .join('');
      openList();
      $$('.combo-option', list).forEach((opt) => {
        opt.addEventListener('mousedown', (ev) => {
          ev.preventDefault();
          pick(Number(opt.dataset.index));
        });
      });
    }

    function pick(index) {
      const entity = comboState.items[index];
      if (!entity) return;
      closeList();
      input.value = '';
      selectEntity(slot, entity, { focus: false });
      onSelectionChange();
    }

    async function runSearch(q) {
      comboState.query = q;
      if (comboState.controller) comboState.controller.abort();
      const controller = new AbortController();
      comboState.controller = controller;
      try {
        const data = await fetchJson(`/api/search?q=${encodeURIComponent(q)}`);
        if (comboState.query !== q) return;
        if (data.hint && !(data.entities || []).length) {
          renderList([], data.hint);
          return;
        }
        renderList(data.entities || []);
      } catch (err) {
        if (err?.name === 'AbortError') return;
        if (comboState.query !== q) return;
        renderList([], err.message || '검색에 실패했어요. 잠시 후 다시 시도해 주세요.');
      }
    }

    input.addEventListener('input', () => {
      const q = input.value.trim();
      clearTimeout(comboState.timer);
      if (q.length < 2) {
        closeList();
        list.hidden = true;
        if (q.length === 1) renderList([], '두 글자 이상 입력해 주세요.');
        return;
      }
      comboState.timer = setTimeout(() => runSearch(q), 220);
    });

    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        if (list.hidden) openList();
        highlight(comboState.active + 1);
      } else if (ev.key === 'ArrowUp') {
        ev.preventDefault();
        highlight(comboState.active - 1);
      } else if (ev.key === 'Enter') {
        if (comboState.open && comboState.active >= 0) {
          ev.preventDefault();
          pick(comboState.active);
        }
      } else if (ev.key === 'Escape') {
        closeList();
      }
    });

    input.addEventListener('focus', () => {
      if (comboState.items.length && input.value.trim().length >= 2) openList();
    });

    document.addEventListener('click', (ev) => {
      if (!combo.contains(ev.target) && ev.target !== input) closeList();
    });

    selectedBox.addEventListener('click', (ev) => {
      if (ev.target.closest('.selected-clear')) {
        clearSelection(slot);
      }
    });
  }

  function selectEntity(slot, entity, { focus = false } = {}) {
    state.selections[slot] = entity;
    const input = $(`#input${slot.toUpperCase()}`);
    if (!input) return;
    const combo = input.closest('.combo');
    const box = $(`[data-selected="${slot}"]`);
    combo.hidden = true;
    box.hidden = false;
    const cats = (entity.categories || []).slice(0, 2).map((c) => c.name).filter(Boolean).join(' · ');
    const bits = [];
    if (cats) bits.push(cats);
    const rate = entity.score_summary?.inclusion_rate_4w;
    if (typeof rate === 'number' && Number.isFinite(rate)) bits.push(`4주 언급률 ${Math.round(rate * 100)}%`);
    box.innerHTML = `
      <div class="selected-main">
        <span class="selected-name">${esc(entity.name)}</span>
        <span class="selected-meta">${esc(bits.join(' · ') || (slot === 'a' ? '브랜드 A' : '브랜드 B'))}</span>
      </div>
      <button class="selected-clear" type="button" aria-label="${slot === 'a' ? '브랜드 A' : '브랜드 B'} 선택 지우기">지우기</button>`;
    if (focus) input.focus();
  }

  function clearSelection(slot) {
    state.selections[slot] = null;
    const input = $(`#input${slot.toUpperCase()}`);
    if (!input) return;
    const combo = input.closest('.combo');
    const box = $(`[data-selected="${slot}"]`);
    box.hidden = true;
    box.innerHTML = '';
    combo.hidden = false;
    input.value = '';
    hideResult();
    if (el.categoryRow) el.categoryRow.hidden = true;
    setHint('브랜드 두 곳을 고르면 사각지대와 역전 순서를 계산합니다.');
    syncUrl(null);
    input.focus();
  }

  function onSelectionChange() {
    const { a, b } = state.selections;
    state.focusSide = null;
    if (a && b) {
      if (a.id === b.id || (a.slug && b.slug && a.slug === b.slug)) {
        setHint('A와 B에는 서로 다른 브랜드를 골라 주세요.', true);
        return;
      }
      setHint('');
      runBattle();
    } else if (a || b) {
      const left = a ? '브랜드 B' : '브랜드 A';
      setHint(`${left}도 골라 주세요.`);
    }
  }

  /* ---------------- URL state ---------------- */

  function syncUrl(battle) {
    const url = new URL(window.location.href);
    url.search = '';
    const { a, b } = state.selections;
    if (battle) {
      url.searchParams.set('a', battle.a.slug || battle.a.id || '');
      url.searchParams.set('b', battle.b.slug || battle.b.id || '');
      url.searchParams.set('category', battle.category.key || '');
      if (state.focusSide === 'a' || state.focusSide === 'b') url.searchParams.set('me', state.focusSide);
    } else if (a && b) {
      const aRef = a.slug || a.id;
      const bRef = b.slug || b.id;
      if (aRef && bRef) {
        url.searchParams.set('a', aRef);
        url.searchParams.set('b', bRef);
      }
    }
    window.history.replaceState(null, '', url.toString());
  }

  /* ---------------- result rendering ---------------- */

  function hideResult() {
    if (el.result) el.result.hidden = true;
    if (ui.loading) ui.loading.hidden = true;
    if (ui.error) ui.error.hidden = true;
    if (el.content) {
      el.content.hidden = true;
      el.content.innerHTML = '';
    }
    state.battle = null;
  }

  function scrollToResult() {
    if (!el.result) return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.result.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  async function runBattle({ category = null } = {}) {
    const { a, b } = state.selections;
    if (!a || !b || !el.result) return;

    ensureResultNodes();
    const seq = ++state.seq;
    const aRef = a.slug || a.id;
    const bRef = b.slug || b.id;
    state.lastRun = { aRef, bRef, category };
    el.result.hidden = false;
    ui.loading.hidden = false;
    ui.error.hidden = true;
    if (el.content) {
      el.content.hidden = true;
      el.content.innerHTML = '';
    }
    const loadingText = $('#loadingText', ui.loading);
    if (loadingText) loadingText.textContent = state.battle ? `${category || '카테고리'} 기준으로 다시 계산하고 있어요…` : 'AI 진열장 6칸을 비교하고 있어요…';

    const params = new URLSearchParams({ a: aRef, b: bRef });
    if (category) params.set('category', category);

    try {
      const battle = await fetchJson(`/api/battle?${params.toString()}`);
      if (seq !== state.seq) return;
      state.battle = battle;
      syncUrl(battle);
      renderBattle(battle);
      ui.loading.hidden = true;
      if (ui.error) ui.error.hidden = true;
      if (el.content) el.content.hidden = false;
      scrollToResult();
    } catch (err) {
      if (seq !== state.seq) return;
      ui.loading.hidden = true;
      if (el.content) el.content.hidden = true;
      ui.error.hidden = false;
      ui.errorTitle.textContent = '사각지대를 계산하지 못했어요';
      ui.errorMessage.textContent = err.message || '잠시 후 다시 시도해 주세요.';
      let codeLine = $('.error-code', ui.error);
      if (!codeLine) {
        codeLine = document.createElement('span');
        codeLine.className = 'error-code';
        ui.error.appendChild(codeLine);
      }
      codeLine.textContent = err.code ? `오류 코드: ${err.code}` : '';
      scrollToResult();
    }
  }

  function renderCategoryChips(battle) {
    if (!el.categoryRow || !el.categoryChips) return;
    const options = battle.category.options || [];
    if (!options.length) {
      el.categoryRow.hidden = true;
      return;
    }
    el.categoryRow.hidden = false;
    el.categoryChips.innerHTML = options
      .map((opt, i) => {
        const active = opt.key === battle.category.key;
        const count = opt.total ? `<span class="chip-count">${opt.total}개</span>` : '';
        const flag = i === 0 && options.length > 1 ? ' <span class="chip-flag">대표</span>' : '';
        return `<button class="chip" type="button" role="button" aria-pressed="${active ? 'true' : 'false'}" data-cat="${esc(opt.key)}">${esc(opt.name)}${flag} ${count}</button>`;
      })
      .join('');
    $$('#categoryChips [data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.cat;
        if (key === battle.category.key) return;
        runBattle({ category: key });
      });
    });
  }

  function renderBattle(battle) {
    const boxA = $('[data-selected="a"]');
    const boxB = $('[data-selected="b"]');
    if (!state.selections.a || state.selections.a.id !== battle.a.id) {
      selectEntity('a', { id: battle.a.id, slug: battle.a.slug, name: battle.a.name, categories: [{ name: battle.category.name }], score_summary: null });
    }
    if (!state.selections.b || state.selections.b.id !== battle.b.id) {
      selectEntity('b', { id: battle.b.id, slug: battle.b.slug, name: battle.b.name, categories: [{ name: battle.category.name }], score_summary: null });
    }
    if (boxA) boxA.hidden = false;
    if (boxB) boxB.hidden = false;

    renderCategoryChips(battle);

    const focusSide = state.focusSide === 'a' || state.focusSide === 'b' ? state.focusSide : battle.defaultFocus;
    el.content.innerHTML = renderBattlePlaybook(battle, {
      focusSide,
      perspectiveMode: 'button',
      interactive: true,
      headingTag: 'h2',
    });

    $$('.persp-btn[data-focus-side]', el.content).forEach((btn) => {
      btn.addEventListener('click', () => {
        state.focusSide = btn.dataset.focusSide;
        syncUrl(battle);
        renderBattle(battle);
      });
    });

    const shareBtn = $('#shareBtn', el.content);
    if (shareBtn) shareBtn.addEventListener('click', () => copyShare(battle, focusSide));

    bindUx(el.content);
  }

  async function copyShare(battle, focusSide) {
    const pb = battle.playbooks?.[focusSide] || battle.playbook;
    const focusName = battle[focusSide]?.name || '';
    const rivalName = battle[focusSide === 'a' ? 'b' : 'a']?.name || '';
    const topFlip = pb?.flipPriority?.[0];
    const lines = [
      `AI 진열장 플레이북 · ${focusName} vs ${rivalName} (${battle.category.name})`,
      `표심 ${focusSide === 'a' ? battle.tally.a : battle.tally.b} : ${focusSide === 'a' ? battle.tally.b : battle.tally.a} (동점 ${battle.tally.tie}) · 완전 사각지대 ${pb?.counts?.blind ?? 0}곳`,
      topFlip ? `역전 1순위: ${topFlip.name} (+${topFlip.needed}개 답변)` : '',
      `측정 주 ${battle.meta.week_start} · 출처: GenRank.com`,
      window.location.href,
    ].filter(Boolean);
    try {
      await copyText(lines.join('\n'));
      toast('요약과 링크를 복사했어요');
    } catch {
      toast('복사하지 못했어요. 주소창의 링크를 복사해 주세요');
    }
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

  /* ---------------- init ---------------- */

  function bindEvents() {
    setupCombo('a');
    setupCombo('b');
  }

  function readUrl() {
    const params = new URLSearchParams(window.location.search);
    const a = params.get('a');
    const b = params.get('b');
    const category = params.get('category') || null;
    const me = params.get('me');
    return { a, b, category, me: me === 'a' || me === 'b' ? me : null };
  }

  async function init() {
    bindEvents();
    await loadStatus();

    const { a, b, category, me } = readUrl();
    if (a && b && a !== b) {
      state.selections.a = { id: a, slug: a.replace(/^demo:/, ''), name: '브랜드 A', categories: [], score_summary: null };
      state.selections.b = { id: b, slug: b.replace(/^demo:/, ''), name: '브랜드 B', categories: [], score_summary: null };
      state.lastRun = { aRef: a, bRef: b, category };
      state.focusSide = me;
      await runBattle({ category });
    }
    // URL에 브랜드가 없으면 서버가 렌더한 이번 주 기본 비교가 그대로 보입니다(JS 없이도 동일).
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
