/* AI 6인 심사단 — 브라우저 앱 (의존성 없음) */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const el = {
    modeBadge: $('#modeBadge'),
    demoBanner: $('#demoBanner'),
    editionPill: $('#editionPill'),
    editionText: $('#editionText'),
    pickerHint: $('#pickerHint'),
    categoryRow: $('#categoryRow'),
    categoryChips: $('#categoryChips'),
    exampleChips: $('#exampleChips'),
    result: $('#result'),
    loading: $('#resultLoading'),
    loadingText: $('#loadingText'),
    error: $('#resultError'),
    errorTitle: $('#errorTitle'),
    errorMessage: $('#errorMessage'),
    retryBtn: $('#retryBtn'),
    content: $('#resultContent'),
    toast: $('#toast'),
  };

  const state = {
    status: null,
    mode: 'live',
    selections: { a: null, b: null },
    battle: null,
    seq: 0,
    lastRun: null,
    combos: { a: null, b: null },
  };

  /* ---------------- utilities ---------------- */

  const esc = (value) =>
    String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  const fmtScore = (n) => (n === null || n === undefined || !Number.isFinite(Number(n)) ? '—' : Number(n).toFixed(1));

  function weekdayKo(isoDate) {
    if (!isoDate) return '';
    // KST 기준 날짜 문자열(YYYY-MM-DD)의 요일 — 실행 환경의 시간대와 무관하게 계산
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoDate));
    if (!m) return '';
    const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    return ['일', '월', '화', '수', '목', '금', '토'][date.getUTCDay()];
  }

  let toastTimer = null;
  function toast(message) {
    el.toast.textContent = message;
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, 2600);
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
      el.editionPill.classList.add('is-loading');
      el.editionText.textContent = '이번 주 에디션 상태를 불러오지 못했어요';
      state.mode = 'live';
      renderExamples();
    }
  }

  function renderStatus() {
    const s = state.status;
    el.editionPill.classList.remove('is-loading');
    el.editionPill.classList.toggle('is-demo', state.mode === 'demo');
    if (!s) return;

    if (state.mode === 'demo') {
      el.modeBadge.hidden = false;
      el.demoBanner.hidden = false;
      el.editionText.textContent = `미리보기 스냅샷 · 측정 주 ${s.week_start} · 방법론 v${s.methodology_version} · 출처: GenRank.com`;
      return;
    }

    el.modeBadge.hidden = true;
    el.demoBanner.hidden = true;
    const parts = [];
    if (s.week_start) parts.push(`측정 주 ${s.week_start}(${weekdayKo(s.week_start)})`);
    if (s.runStatus) parts.push(s.runStatus === 'completed' ? '이번 주 측정 완료' : s.runStatus === 'running' ? '이번 주 측정 중' : '측정 상태 확인 필요');
    parts.push('출처: GenRank.com');
    el.editionText.textContent = parts.join(' · ');
  }

  /* ---------------- examples ---------------- */

  function renderExamples() {
    const examples = state.status?.examples || [];
    el.exampleChips.innerHTML = examples
      .map((ex, i) => `<button class="chip chip-chip" type="button" data-example="${i}">${esc(ex.label)}</button>`)
      .join('');
    $$('#exampleChips [data-example]').forEach((btn) => {
      btn.addEventListener('click', () => applyExample(Number(btn.dataset.example)));
    });
  }

  async function applyExample(index) {
    const ex = (state.status?.examples || [])[index];
    if (!ex) return;
    setHint('예시 브랜드를 불러오는 중…');
    try {
      const [sa, sb] = await Promise.all([resolveRef(ex.a, ex.label.split(/\s+vs\s+/i)[0]), resolveRef(ex.b, ex.label.split(/\s+vs\s+/i)[1])]);
      if (!sa || !sb) {
        setHint('예시 브랜드를 찾지 못했어요. 브랜드 이름을 직접 검색해 보세요.', true);
        return;
      }
      selectEntity('a', sa, { focus: false });
      selectEntity('b', sb, { focus: false });
      setHint('');
      await runBattle();
    } catch (err) {
      setHint(err.message || '예시를 불러오지 못했어요.', true);
    }
  }

  async function resolveRef(ref, fallbackName) {
    if (!ref) return null;
    if (String(ref).startsWith('demo:')) {
      return {
        id: ref,
        slug: ref.slice(5),
        name: (fallbackName || ref.slice(5)).trim(),
        categories: [],
        score_summary: null,
      };
    }
    try {
      const data = await fetchJson(`/api/search?q=${encodeURIComponent(ref)}`);
      return (data.entities || [])[0] || null;
    } catch {
      return null;
    }
  }

  /* ---------------- comboboxes ---------------- */

  function setHint(message, isError = false) {
    el.pickerHint.textContent = message || '';
    el.pickerHint.classList.toggle('is-error', Boolean(isError));
  }

  function setupCombo(slot) {
    const input = $(`#input${slot.toUpperCase()}`);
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
          ev.preventDefault(); // input blur 전에 선택 처리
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
      <button class="selected-clear" type="button" aria-label="${slot === 'a' ? '브랜드 A' : '브랜드 B'} 선택 지우기">✕</button>`;
    if (focus) input.focus();
  }

  function clearSelection(slot) {
    state.selections[slot] = null;
    const input = $(`#input${slot.toUpperCase()}`);
    const combo = input.closest('.combo');
    const box = $(`[data-selected="${slot}"]`);
    box.hidden = true;
    box.innerHTML = '';
    combo.hidden = false;
    input.value = '';
    hideResult();
    el.categoryRow.hidden = true;
    setHint('브랜드 두 곳을 고르면 표심을 세기 시작해요.');
    syncUrl(null);
    input.focus();
  }

  function onSelectionChange() {
    const { a, b } = state.selections;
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
      url.searchParams.set('a', battle.a.id || battle.a.slug || '');
      url.searchParams.set('b', battle.b.id || battle.b.slug || '');
      url.searchParams.set('category', battle.category.key || '');
    } else if (a && b) {
      const aRef = a.id || a.slug;
      const bRef = b.id || b.slug;
      if (aRef && bRef) {
        url.searchParams.set('a', aRef);
        url.searchParams.set('b', bRef);
      }
    }
    window.history.replaceState(null, '', url.toString());
  }

  /* ---------------- result rendering ---------------- */

  function hideResult() {
    el.result.hidden = true;
    el.loading.hidden = true;
    el.error.hidden = true;
    el.content.hidden = true;
    el.content.innerHTML = '';
    state.battle = null;
  }

  function scrollToResult() {
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.result.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  async function runBattle({ category = null } = {}) {
    const { a, b } = state.selections;
    if (!a || !b) return;

    const seq = ++state.seq;
    state.lastRun = { aRef: a.id || a.slug, bRef: b.id || b.slug, category };
    el.result.hidden = false;
    el.loading.hidden = false;
    el.error.hidden = true;
    el.content.hidden = true;
    el.content.innerHTML = '';
    if (!state.battle) {
      el.loadingText.textContent = '6개 AI의 표를 세고 있어요…';
    } else {
      el.loadingText.textContent = `${category || '카테고리'} 표심을 다시 세고 있어요…`;
    }

    const params = new URLSearchParams({ a: state.lastRun.aRef, b: state.lastRun.bRef });
    if (category) params.set('category', category);

    try {
      const battle = await fetchJson(`/api/battle?${params.toString()}`);
      if (seq !== state.seq) return; // 더 새로운 요청이 있으면 무시
      state.battle = battle;
      syncUrl(battle);
      renderBattle(battle);
      el.loading.hidden = true;
      el.error.hidden = true;
      el.content.hidden = false;
      scrollToResult();
    } catch (err) {
      if (seq !== state.seq) return;
      el.loading.hidden = true;
      el.content.hidden = true;
      el.error.hidden = false;
      el.errorTitle.textContent = '표를 세지 못했어요';
      el.errorMessage.textContent = err.message || '잠시 후 다시 시도해 주세요.';
      let codeLine = $('.error-code', el.error);
      if (!codeLine) {
        codeLine = document.createElement('span');
        codeLine.className = 'error-code';
        el.error.appendChild(codeLine);
      }
      codeLine.textContent = err.code ? `오류 코드: ${err.code}` : '';
      scrollToResult();
    }
  }

  function deltaBadge(change) {
    if (change === null || change === undefined) return '';
    if (change > 0) return `<span class="delta delta-up">▲ ${change}</span>`;
    if (change < 0) return `<span class="delta delta-down">▼ ${Math.abs(change)}</span>`;
    return `<span class="delta delta-same">유지</span>`;
  }

  function deltaText(change) {
    if (change === null || change === undefined) return '지난주 비교 없음';
    if (change > 0) return `지난주보다 ${change}계단 상승`;
    if (change < 0) return `지난주보다 ${Math.abs(change)}계단 하락`;
    return '지난주와 같은 순위';
  }

  function verdictSentence(battle) {
    const { tally, a, b, surfaces } = battle;
    const n = surfaces.length;
    if (!n) return '비교할 표가 없어요.';
    const A = `<em>${esc(a.name)}</em>`;
    const B = `<em>${esc(b.name)}</em>`;
    if (tally.a === 0 && tally.b === 0) {
      return `${n}개 AI 모두 동점이에요 — 어느 쪽도 더 많이 부르지 않았어요.`;
    }
    const parts = [];
    if (tally.a > 0) parts.push(`${tally.a}곳은 ${A} 편`);
    if (tally.b > 0) parts.push(`${tally.b}곳은 ${B} 편`);
    if (tally.tie > 0) parts.push(`${tally.tie}곳은 동점`);
    const head = `${n}개 AI 중 ${parts.join(', ')}.`;
    if (tally.a === tally.b) return `${head} 표심이 팽팽하게 갈렸어요.`;
    return `${head}`;
  }

  function sparkline(points, variant) {
    if (!points || points.length === 0) return '';
    const w = 230;
    const h = 46;
    const padX = 14;
    const padY = 12;
    const ranks = points.map((p) => p.rank).filter((r) => r !== null && r !== undefined);
    if (!ranks.length) return '';
    const min = Math.min(...ranks);
    const max = Math.max(...ranks);
    const span = max - min || 1;
    const step = points.length > 1 ? (w - padX * 2) / (points.length - 1) : 0;
    const coords = points.map((p, i) => {
      const x = points.length > 1 ? padX + step * i : w / 2;
      const rank = p.rank === null || p.rank === undefined ? max : p.rank;
      const y = points.length === 1 || max === min ? h / 2 : padY + ((rank - min) / span) * (h - padY * 2);
      return { x, y, rank: p.rank };
    });
    const poly = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const dots = coords
      .map((c) => `<circle class="sp-dot" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.4"></circle>`)
      .join('');
    const labels = coords
      .map((c, i) => {
        const anchor = i === 0 ? 'start' : i === coords.length - 1 ? 'end' : 'middle';
        const dy = c.y <= h / 2 ? 12 : -6;
        return `<text class="sp-label" x="${c.x.toFixed(1)}" y="${(c.y + dy).toFixed(1)}" text-anchor="${anchor}">${c.rank ?? '-'}</text>`;
      })
      .join('');
    const aria = points.map((p) => (p.rank ?? '-')).join(' → ');
    return `<svg class="spark spark-${variant}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="주차별 순위: ${esc(aria)}">
        <polyline class="sp-line" points="${poly}"></polyline>${dots}${labels}
      </svg>`;
  }

  function trendBlock(entity, variant) {
    const name = `<span class="bc-head ${variant}"><span class="dot dot-${variant}" aria-hidden="true"></span>${esc(entity.name)}</span>`;
    if (!entity.trend || !entity.trend.points || !entity.trend.points.length) {
      return `<div class="trend-row"><div class="trend-head">${name}</div><p class="bc-empty">최근 4주 추이 데이터가 없어요.</p></div>`;
    }
    const pts = entity.trend.points;
    const seq = pts.map((p) => `${p.rank ?? '-'}위`).join(' <span class="arrow">→</span> ');
    return `<div class="trend-row">
        <div class="trend-head">${name}${deltaBadge(entity.trend.change)}</div>
        ${sparkline(pts, variant)}
        <p class="trend-seq">${seq} <span class="trend-change">· ${esc(deltaText(entity.trend.change))}</span></p>
      </div>`;
  }

  function listBlock(items, emptyText, valueFn) {
    if (!items || !items.length) return `<p class="bc-empty">${esc(emptyText)}</p>`;
    return `<ul class="pill-list">${items
      .map((item) => `<li><span class="pl-name">${esc(item.name)}</span><span class="pl-val">${esc(valueFn(item))}</span></li>`)
      .join('')}</ul>`;
  }

  function brandColumn(entity, variant, items, emptyText, valueFn) {
    return `<div class="brand-col">
        <div class="bc-head ${variant}"><span class="dot dot-${variant}" aria-hidden="true"></span>${esc(entity.name)}</div>
        ${listBlock(items, emptyText, valueFn)}
      </div>`;
  }

  function renderCategoryChips(battle) {
    const options = battle.category.options || [];
    if (!options.length) {
      el.categoryRow.hidden = true;
      return;
    }
    el.categoryRow.hidden = false;
    el.categoryChips.innerHTML = options
      .map((opt) => {
        const active = opt.key === battle.category.key;
        const count = opt.total ? `<span class="chip-count">${opt.total}개</span>` : '';
        return `<button class="chip" type="button" role="button" aria-pressed="${active ? 'true' : 'false'}" data-cat="${esc(opt.key)}">${esc(opt.name)} ${count}</button>`;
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
    // 선택 칩(공유 링크로 들어온 경우 이름을 결과에서 채웁니다)
    const boxA = $('[data-selected="a"]');
    const boxB = $('[data-selected="b"]');
    if (!state.selections.a || state.selections.a.id !== battle.a.id || !boxA || boxA.hidden) {
      selectEntity('a', { id: battle.a.id, slug: battle.a.slug, name: battle.a.name, categories: [{ name: battle.category.name }], score_summary: null });
    }
    if (!state.selections.b || state.selections.b.id !== battle.b.id || !boxB || boxB.hidden) {
      selectEntity('b', { id: battle.b.id, slug: battle.b.slug, name: battle.b.name, categories: [{ name: battle.category.name }], score_summary: null });
    }

    renderCategoryChips(battle);

    const { a, b, tally, winner, surfaces, category, meta, categoryTop, together } = battle;
    const nSurf = surfaces.length;
    const demo = battle.mode === 'demo';
    const weekTxt = meta.week_start ? `${meta.week_start}(${weekdayKo(meta.week_start)})` : '—';
    const methodologyTxt = meta.methodology_version ? `v${meta.methodology_version}` : '—';
    const editionChip = demo && meta.edition_label ? `<span class="vchip">에디션 <strong>${esc(meta.edition_label)}</strong></span>` : '';
    const demoChip = demo ? `<span class="vchip">미리보기 스냅샷</span>` : '';
    const catNote = battle.category.note ? `<p class="panel-caption" style="margin-top:-6px">${esc(battle.category.note)}</p>` : '';

    const sideATag = winner === 'a' ? `<span class="side-tag is-winner">표심 우세</span>` : winner === 'tie' ? `<span class="side-tag">무승부</span>` : '';
    const sideBTag = winner === 'b' ? `<span class="side-tag is-winner">표심 우세</span>` : winner === 'tie' ? `<span class="side-tag">무승부</span>` : '';

    const rankCell = (entity, variant) => {
      const rankLine =
        entity.rank !== null && entity.rank !== undefined
          ? `${entity.rank}위 <small>/ ${entity.total ?? '?'}개 브랜드</small>`
          : `순위권 밖`;
      const delta = entity.trend ? deltaBadge(entity.trend.change) : '';
      const bits = [];
      if (entity.score !== null && entity.score !== undefined) bits.push(`GenRank.com 점수 ${fmtScore(entity.score)}`);
      if (entity.mentions4w !== null && entity.mentions4w !== undefined) bits.push(`4주간 언급 답변 ${entity.mentions4w}개`);
      return `<div class="rank-cell">
          <div class="rc-name"><span class="dot dot-${variant}" aria-hidden="true"></span>${esc(entity.name)}</div>
          <div class="rc-rank">${rankLine} ${delta}</div>
          <div class="rc-meta">${esc(bits.join(' · ') || '종합 순위 정보 없음')}</div>
        </div>`;
    };

    const voteRow = (s) => {
      const bothZero = s.mentionsA === 0 && s.mentionsB === 0;
      let tag;
      let tagClass;
      if (s.winner === 'a') {
        tag = 'A 우세';
        tagClass = 'a';
      } else if (s.winner === 'b') {
        tag = 'B 우세';
        tagClass = 'b';
      } else {
        tag = bothZero ? '둘 다 0' : '동점';
        tagClass = 'tie';
      }
      const aria =
        s.winner === 'tie'
          ? `${s.name}: ${a.name} ${s.mentionsA}표, ${b.name} ${s.mentionsB}표 — 동점`
          : `${s.name}: ${a.name} ${s.mentionsA}표, ${b.name} ${s.mentionsB}표 — ${s.winner === 'a' ? a.name : b.name} 우세`;
      const bars = bothZero
        ? ''
        : `<span class="bar bar-a" style="flex-grow:${s.mentionsA}"></span><span class="bar bar-b" style="flex-grow:${s.mentionsB}"></span>`;
      return `<li class="vote-row">
          <span class="vote-surface">${esc(s.name)}</span>
          <span class="vote-num a${s.mentionsA === 0 ? ' is-zero' : ''}">${s.mentionsA}</span>
          <span class="vote-track${bothZero ? ' is-empty' : ''}" role="img" aria-label="${esc(aria)}">${bars}</span>
          <span class="vote-num b${s.mentionsB === 0 ? ' is-zero' : ''}">${s.mentionsB}</span>
          <span class="vote-tag ${tagClass}">${tag}</span>
        </li>`;
    };

    const trials = surfaces.find((s) => s.trials !== null && s.trials !== undefined)?.trials ?? null;
    const window = meta.window ? `${meta.window.from_week} ~ ${meta.window.to_week}` : null;

    const coTopA = a.coMentions.top || [];
    const coTopB = b.coMentions.top || [];
    const hasRegions = (a.regions && a.regions.length) || (b.regions && b.regions.length);
    const regionCol = (entity, variant) => {
      const items = (entity.regions || []).map((r) => ({ name: `${r.region}${r.categoryName ? ` · ${r.categoryName}` : ''}`, rank: r.rank }));
      return `<div class="brand-col">
          <div class="bc-head ${variant}"><span class="dot dot-${variant}" aria-hidden="true"></span>${esc(entity.name)}</div>
          ${listBlock(items, '지역 지수에 오른 기록이 없어요.', (item) => `${item.rank}위`)}
        </div>`;
    };

    const topListHtml = (categoryTop || [])
      .map((row) => {
        const mark = row.isA ? '<span class="top-mark" style="background:var(--a)">A</span>' : row.isB ? '<span class="top-mark" style="background:var(--b)">B</span>' : '';
        return `<li class="top-row${row.isA ? ' is-a' : ''}${row.isB ? ' is-b' : ''}">
            <span class="top-rank">${row.rank}</span>
            <span class="top-name">${esc(row.name)}</span>${mark}
          </li>`;
      })
      .join('');

    const verdictFoot = `${demo ? '미리보기 스냅샷: 2026-51 공개 페이지의 일부 값입니다. ' : ''}GenRank.com 점수는 상한이 없어 같은 카테고리 안에서만 비교할 수 있어요. · <strong>출처: GenRank.com</strong>`;

    el.content.innerHTML = `
      <section class="verdict" aria-labelledby="verdict-title">
        <div class="verdict-top">
          <span class="vchip">카테고리 <strong>${esc(category.name)}</strong></span>
          <span class="vchip">측정 주 <strong>${esc(weekTxt)}</strong></span>
          <span class="vchip">방법론 <strong>${esc(methodologyTxt)}</strong></span>
          ${editionChip}${demoChip}
          <a class="vchip link" href="${esc(meta.categoryUrl || 'https://www.genrank.com/ko-kr')}" target="_blank" rel="noopener">GenRank.com에서 전체 순위 보기 ↗</a>
          <button class="btn btn-on-dark verdict-share" id="shareBtn" type="button">결과 링크 복사</button>
        </div>

        <h2 id="verdict-title" class="sr-only">${esc(a.name)} vs ${esc(b.name)} 개표 결과</h2>
        <div class="scoreboard">
          <div class="side side-a">
            <div class="side-name">${esc(a.name)}</div>
            <span class="side-sub">${a.rank !== null && a.rank !== undefined ? `종합 ${a.rank}위` : '종합 순위권 밖'}</span>
            ${sideATag}
          </div>
          <div class="score-center">
            <span class="score-label">${nSurf}개 AI 중</span>
            <div class="score-num"><span class="n-a">${tally.a}</span><span class="colon">:</span><span class="n-b">${tally.b}</span></div>
            <span class="score-tie">동점 ${tally.tie}곳</span>
          </div>
          <div class="side side-b">
            <div class="side-name">${esc(b.name)}</div>
            <span class="side-sub">${b.rank !== null && b.rank !== undefined ? `종합 ${b.rank}위` : '종합 순위권 밖'}</span>
            ${sideBTag}
          </div>
        </div>
        <p class="verdict-line">${verdictSentence(battle)}</p>
        <div class="rank-strip">
          ${rankCell(a, 'a')}
          ${rankCell(b, 'b')}
        </div>
        <p class="verdict-foot">${verdictFoot}</p>
      </section>

      <section class="panel" aria-labelledby="votes-title">
        <div class="panel-title">
          <h2 id="votes-title">AI 서비스별 표심</h2>
          <div class="votes-legend">
            <span class="legend-item"><span class="legend-swatch a"></span>${esc(a.name)}</span>
            <span class="legend-item"><span class="legend-swatch b"></span>${esc(b.name)}</span>
          </div>
        </div>
        <p class="panel-caption">
          ${window ? `최근 4주(${esc(window)}) 창` : '최근 4주 창'} 동안 <strong>${esc(category.name)}</strong> 질문에 대한 AI 서비스별 답변${trials ? ` ${trials}개` : ''} 중,
          브랜드 이름이 나온 답변 수예요. 한 줄이 AI 서비스 한 곳의 한 표.
        </p>
        <ol class="vote-list">${surfaces.map(voteRow).join('')}</ol>
        <p class="vote-foot">표가 같으면 '동점', 양쪽 모두 0이면 '둘 다 0'으로 세요.</p>
        ${catNote}
      </section>

      <div class="detail-grid">
        <section class="detail-card" aria-labelledby="trend-title">
          <h3 id="trend-title">최근 4주 순위 추이</h3>
          <p class="dc-sub">${esc(category.name)} 카테고리에서의 주차별 순위 (숫자가 작을수록 앞). 최근 에디션 = ${esc(meta.week_start || '—')}.</p>
          ${trendBlock(a, 'a')}
          ${trendBlock(b, 'b')}
        </section>

        <section class="detail-card" aria-labelledby="co-title">
          <h3 id="co-title">함께 불린 브랜드</h3>
          <p class="dc-sub">같은 답변에서 이 브랜드와 함께 언급된 브랜드 (최근 4주, 언급된 답변 수)</p>
          <div class="two-col">
            ${brandColumn(a, 'a', coTopA, '함께 언급된 브랜드 기록이 없어요.', (x) => `${x.answers ?? '-'}개`)}
            ${brandColumn(b, 'b', coTopB, '함께 언급된 브랜드 기록이 없어요.', (x) => `${x.answers ?? '-'}개`)}
          </div>
          ${
            together !== null && together !== undefined
              ? `<p class="together-note">두 브랜드는 같은 답변에서 ${together}번 함께 불렸어요.</p>`
              : ''
          }
        </section>

        <section class="detail-card" aria-labelledby="src-title">
          <h3 id="src-title">AI가 인용한 출처</h3>
          <p class="dc-sub">이 브랜드를 언급한 답변이 근거로 인용한 사이트 (최근 4주, 인용한 답변 수)</p>
          <div class="two-col">
            ${brandColumn(a, 'a', (a.sources || []).map((s) => ({ name: s.domain, answers: s.answers })), '표본에 출처 정보가 없어요.', (x) => `${x.answers ?? '-'}개`)}
            ${brandColumn(b, 'b', (b.sources || []).map((s) => ({ name: s.domain, answers: s.answers })), '표본에 출처 정보가 없어요.', (x) => `${x.answers ?? '-'}개`)}
          </div>
        </section>

        ${
          hasRegions
            ? `<section class="detail-card" aria-labelledby="reg-title">
                <h3 id="reg-title">지역 추천 순위</h3>
                <p class="dc-sub">한국어 지역 지수(‘{지역} {업종}’ 질문)에서의 순위</p>
                <div class="two-col">${regionCol(a, 'a')}${regionCol(b, 'b')}</div>
              </section>`
            : ''
        }

        <section class="detail-card" aria-labelledby="top-title">
          <h3 id="top-title">이 카테고리 상위 5</h3>
          <p class="dc-sub">${esc(category.name)} · ${a.total ?? b.total ?? '?'}개 브랜드 중 상위 5 (GenRank.com 순위)</p>
          ${topListHtml ? `<ol class="top-list">${topListHtml}</ol>` : '<p class="bc-empty">상위 순위 정보가 없어요.</p>'}
        </section>
      </div>

      <p class="source-foot">
        측정 주 <strong>${esc(meta.week_start || '—')}</strong>${meta.week_start ? ` (${weekdayKo(meta.week_start)}) 시작` : ''}
        · 방법론 <strong>${esc(methodologyTxt)}</strong>
        · 데이터 <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com API v2</a>
        · <strong>출처: GenRank.com</strong>
        <span class="sf-disclaimer">
          GenRank.com 점수는 AI가 브랜드를 더 자주·더 앞에서 언급한 정도를 합산한 값이라 상한이 없고, 같은 카테고리 안에서만 비교할 수 있어요.
          AI 추천은 품질이나 판매량 순위가 아니며, 표본이 작으면 한 칸 차이는 우연일 수 있어요.
          ${demo ? ' 지금은 API 키 없이 2026-51 공개 페이지 스냅샷(일부)으로 보여드리는 중입니다.' : ''}
        </span>
      </p>`;

    const shareBtn = $('#shareBtn', el.content);
    if (shareBtn) shareBtn.addEventListener('click', () => copyShare(battle));

    // 바 애니메이션: 초기 flex-grow 0 → 값으로
    requestAnimationFrame(() => {
      $$('.vote-track .bar', el.content).forEach((bar) => {
        const target = bar.style.flexGrow;
        bar.style.flexGrow = '0';
        requestAnimationFrame(() => {
          bar.style.flexGrow = target;
        });
      });
    });
  }

  async function copyShare(battle) {
    const { a, b, tally, category, meta } = battle;
    const text = `AI 6인 심사단 · ${a.name} vs ${b.name}\n${tally.a} : ${tally.b} (동점 ${tally.tie}) · ${category.name}\n측정 주 ${meta.week_start} · 출처: GenRank.com\n${window.location.href}`;
    try {
      await copyText(text);
      toast('결과 요약과 링크를 복사했어요');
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
    el.retryBtn.addEventListener('click', () => {
      if (state.lastRun) runBattle({ category: state.lastRun.category || null });
    });
  }

  function readUrl() {
    const params = new URLSearchParams(window.location.search);
    const a = params.get('a');
    const b = params.get('b');
    const category = params.get('category') || null;
    return { a, b, category };
  }

  async function init() {
    bindEvents();
    await loadStatus();

    const { a, b, category } = readUrl();
    if (a && b && a !== b) {
      state.selections.a = { id: a, slug: null, name: '브랜드 A', categories: [], score_summary: null };
      state.selections.b = { id: b, slug: null, name: '브랜드 B', categories: [], score_summary: null };
      state.lastRun = { aRef: a, bRef: b, category };
      // 공유 링크로 바로 들어온 경우: 자동으로 개표
      await runBattle({ category });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
