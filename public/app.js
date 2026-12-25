/**
 * AI 스무고개 — 브라우저 쪽 동작 (의존성 없음)
 *
 *  - 스무고개 카드(폼)에서 고른 칸 → 완성된 질문을 실시간으로 만들고(public/prompt.mjs의 buildPrompt)
 *    복사 버튼 · ChatGPT/Claude 열기 링크(?q=) · 질문 바꿀 때 '몇 곳이 물었나' 힌트를 갱신합니다.
 *  - 「이럴 때 바로」 프리셋 버튼 → 그 상황에 맞게 6칸을 한 번에 채웁니다.
 *  - 「내 스무고개 카드 링크 복사」 → 고른 6칸을 담은 /card?... 주소를 만듭니다 (저장·공유용).
 *  - 고른 칸은 localStorage에 저장되어 다음에 열 때 그대로 복원됩니다 (/?q=<slug>로 특정 질문을 열 수도 있음).
 */

import { buildPrompt } from '/prompt.mjs';
import { cardHref } from '/card.mjs';

const dataEl = document.getElementById('interviewData');
let data = { questions: [], defaultSlug: '', multi: [], presets: [] };
try {
  data = { ...data, ...JSON.parse(dataEl?.textContent || '{}') };
} catch {
  /* 데이터가 없으면 기본 동작만 */
}

const form = document.getElementById('sheetForm');
if (form) init();

function init() {
  const out = document.getElementById('promptOut');
  const count = document.getElementById('promptCount');
  const copyBtn = document.getElementById('copyPrompt');
  const saveBtn = document.getElementById('saveSheet');
  const resetBtn = document.getElementById('resetSheet');
  const shareCardBtn = document.getElementById('shareCard');
  const viewCardLink = document.getElementById('viewCard');
  const gptLink = document.getElementById('openChatGPT');
  const claudeLink = document.getElementById('openClaude');
  const noteLink = document.getElementById('promptNoteLink');
  const progressEl = document.getElementById('sheetProgress');
  const sheetEl = document.getElementById('sheet');
  const ticks = [...document.querySelectorAll('#sheet .tick')];
  const exampleNote = document.getElementById('sheetExampleNote');
  const EMPTY_TEXT =
    out?.dataset.emptyText ||
    '아직 고른 칸이 없어요. 위 스무고개 카드에서 칸을 고르면 AI에게 그대로 붙여넣을 질문이 여기에 나옵니다.';
  const STORAGE_KEY = 'ai-interview-sheet-v1';
  const hideExampleNote = () => {
    if (exampleNote) exampleNote.hidden = true;
  };
  const multi = Array.isArray(data.multi) ? data.multi : [];
  const presets = Array.isArray(data.presets) ? data.presets : [];

  /* ---- 읽기 ---- */

  function selectedQuestionSlug() {
    const el = form.querySelector('input[name="questionSlug"]:checked');
    return el?.value || data.defaultSlug || data.questions[0]?.slug || '';
  }

  function questionOf(slug) {
    return data.questions.find((q) => q.slug === slug) || null;
  }

  function readAnswers() {
    const one = (name) => form.querySelector(`input[name="${name}"]:checked`)?.value || '';
    const many = (name) => [...form.querySelectorAll(`input[name="${name}"]:checked`)].map((i) => i.value);
    const q = questionOf(selectedQuestionSlug());
    return {
      questionSlug: q?.slug || '',
      questionText: q?.text || '',
      skinType: one('skinType'),
      concerns: many('concerns'),
      budget: one('budget'),
      products: many('products'),
      uses: many('uses'),
    };
  }

  function cssEscape(value) {
    if (typeof CSS !== 'undefined' && CSS.escape) return CSS.escape(String(value));
    return String(value).replace(/["\\]/g, '\\$&');
  }

  /* ---- 쓰기 ---- */

  function enforceMax() {
    for (const f of multi) {
      const boxes = [...form.querySelectorAll(`input[name="${f.key}"]`)];
      const checked = boxes.filter((b) => b.checked).length;
      boxes.forEach((b) => {
        b.disabled = !b.checked && checked >= f.max;
      });
    }
  }

  function updateHints() {
    const q = questionOf(selectedQuestionSlug());
    document.querySelectorAll('[data-hint-for]').forEach((el) => {
      const key = el.getAttribute('data-hint-for');
      const c = q?.topics?.[key] || 0;
      el.textContent = c > 0 ? `이 질문에 AI 6곳 중 ${c}곳이 물었어요` : '이 질문에서는 아무도 묻지 않았어요';
    });
    if (noteLink && q) {
      noteLink.href = `/q/${encodeURIComponent(q.slug)}`;
      noteLink.textContent = `이 질문에 AI 6곳 중 ${q.followUpCount}곳이 되물은 것 보기 →`;
    }
  }

  function saveDraft(answers) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...answers, savedAt: new Date().toISOString() }));
    } catch {
      /* 저장 공간을 못 쓰면 그냥 넘어감 */
    }
  }

  function restoreDraft() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function applyAnswers(a) {
    if (!a) return;
    const check = (name, value) => {
      const el = form.querySelector(`input[name="${name}"][value="${cssEscape(value)}"]`);
      if (el) el.checked = true;
    };
    if (a.questionSlug && questionOf(a.questionSlug)) {
      const el = form.querySelector(`input[name="questionSlug"][value="${cssEscape(a.questionSlug)}"]`);
      if (el) el.checked = true;
    }
    if (a.skinType) check('skinType', a.skinType);
    if (a.budget) check('budget', a.budget);
    for (const v of a.concerns || []) check('concerns', v);
    for (const v of a.products || []) check('products', v);
    for (const v of a.uses || []) check('uses', v);
  }

  /* ---- 다시 그리기 ---- */

  function render({ persist = true } = {}) {
    const answers = readAnswers();
    const prompt = buildPrompt(answers);
    if (out) {
      out.textContent = prompt || EMPTY_TEXT;
      out.classList.toggle('is-empty', !prompt);
    }
    // 6칸 = 01 질문(항상 하나 고름) + 다섯 칸 (칸마다 하나로 센다)
    const answered =
      1 +
      (answers.skinType ? 1 : 0) +
      (answers.concerns.length ? 1 : 0) +
      (answers.budget ? 1 : 0) +
      (answers.products.length ? 1 : 0) +
      (answers.uses.length ? 1 : 0);
    if (count) count.textContent = prompt ? `${answered} / 6칸 · ${prompt.length}자` : '';
    if (progressEl) progressEl.textContent = `${answered} / 6칸`;
    ticks.forEach((t, i) => t.classList.toggle('is-on', i < answered));
    if (sheetEl) sheetEl.classList.toggle('is-complete', answered === 6);

    const enc = encodeURIComponent(prompt);
    if (gptLink) gptLink.href = prompt ? `https://chatgpt.com/?q=${enc}` : 'https://chatgpt.com/';
    if (claudeLink) claudeLink.href = prompt ? `https://claude.ai/new?q=${enc}` : 'https://claude.ai/new';
    if (viewCardLink) viewCardLink.href = cardHref(answers);
    for (const btn of [copyBtn, saveBtn]) {
      if (btn) btn.setAttribute('aria-disabled', prompt ? 'false' : 'true');
    }
    enforceMax();
    updateHints();
    if (persist) saveDraft(answers);
  }

  /* ---- 이벤트 ---- */

  form.addEventListener('change', () => {
    hideExampleNote();
    if (saveBtn) saveBtn.textContent = '내 스무고개 저장';
    render();
  });

  form.addEventListener('submit', (e) => e.preventDefault());

  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const text = buildPrompt(readAnswers());
      if (!text) return;
      let ok = false;
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        try {
          ok = document.execCommand('copy');
        } catch {
          ok = false;
        }
        ta.remove();
      }
      copyBtn.textContent = ok ? '복사했어요' : '복사가 막혔어요 — 길게 눌러 복사하세요';
      setTimeout(() => {
        copyBtn.textContent = '완성된 질문 복사';
      }, 2200);
    });
  }

  if (shareCardBtn) {
    shareCardBtn.addEventListener('click', async () => {
      const answers = readAnswers();
      const url = `${location.origin}${cardHref(answers)}`;
      let ok = false;
      try {
        await navigator.clipboard.writeText(url);
        ok = true;
      } catch {
        ok = false;
      }
      const before = shareCardBtn.textContent;
      shareCardBtn.textContent = ok ? '카드 링크를 복사했어요' : '링크를 복사하지 못했어요';
      setTimeout(() => {
        shareCardBtn.textContent = before;
      }, 2400);
    });
  }

  if (saveBtn) {
    saveBtn.addEventListener('click', () => {
      const answers = readAnswers();
      if (!buildPrompt(answers)) return;
      saveDraft(answers);
      saveBtn.textContent = '저장됨 — 다음에 열면 그대로 있어요';
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      hideExampleNote();
      for (const el of form.querySelectorAll('input')) el.checked = false;
      const first = form.querySelector(`input[name="questionSlug"][value="${cssEscape(data.defaultSlug || data.questions[0]?.slug || '')}"]`);
      if (first) first.checked = true;
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        /* 무시 */
      }
      if (saveBtn) saveBtn.textContent = '내 스무고개 저장';
      render({ persist: false });
    });
  }

  for (const btn of document.querySelectorAll('[data-preset]')) {
    btn.addEventListener('click', () => {
      const preset = presets[Number(btn.getAttribute('data-preset'))];
      if (!preset) return;
      hideExampleNote();
      for (const el of form.querySelectorAll('input')) el.checked = false;
      applyAnswers(preset.answers);
      if (saveBtn) saveBtn.textContent = '내 스무고개 저장';
      render();
      sheetEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      btn.classList.add('is-used');
      setTimeout(() => btn.classList.remove('is-used'), 900);
    });
  }

  /* ---- 처음 상태 ---- */

  const params = new URLSearchParams(location.search);
  const qParam = params.get('q');
  if (qParam && questionOf(qParam)) {
    const el = form.querySelector(`input[name="questionSlug"][value="${cssEscape(qParam)}"]`);
    if (el) el.checked = true;
  } else {
    const draft = restoreDraft();
    if (draft) {
      // 저장된 답이 있으면 서버가 채워 둔 예시 선택을 지우고 저장값만 복원한다.
      hideExampleNote();
      for (const el of form.querySelectorAll('input')) el.checked = false;
      applyAnswers(draft);
    }
  }
  render({ persist: false });
}
