/**
 * AI 스무고개 — 「내 스무고개 카드」 페이지의 작은 동작 (의존성 없음)
 *  - 완성된 질문 복사
 *  - 카드 주소 복사 / 공유(Web Share 가 되면 공유 시트, 아니면 주소 복사)
 */

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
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

function flash(btn, text, ms = 2200) {
  if (!btn) return;
  if (!btn.dataset.label) btn.dataset.label = btn.textContent;
  btn.textContent = text;
  setTimeout(() => {
    btn.textContent = btn.dataset.label;
  }, ms);
}

const out = document.getElementById('promptOut');
const copyBtn = document.getElementById('copyPrompt');
if (copyBtn && out) {
  copyBtn.addEventListener('click', async () => {
    const text = (out.textContent || '').trim();
    if (!text) return;
    const ok = await copyText(text);
    flash(copyBtn, ok ? '복사했어요' : '복사가 막혔어요 — 길게 눌러 복사하세요');
  });
}

const linkBtn = document.getElementById('copyCardLink');
if (linkBtn) {
  linkBtn.addEventListener('click', async () => {
    const ok = await copyText(location.href);
    flash(linkBtn, ok ? '카드 주소를 복사했어요' : '주소를 복사하지 못했어요');
  });
}

const shareBtn = document.getElementById('shareCard');
if (shareBtn) {
  shareBtn.addEventListener('click', async () => {
    const title = document.title;
    const text = 'AI 스무고개 카드 — 화장품 추천 전에 AI가 묻는 질문에 미리 답해 둔 카드';
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url: location.href });
        return;
      } catch {
        /* 공유를 취소하면 주소 복사로 넘어감 */
      }
    }
    const ok = await copyText(location.href);
    flash(shareBtn, ok ? '카드 주소를 복사했어요' : '공유하지 못했어요');
  });
}
