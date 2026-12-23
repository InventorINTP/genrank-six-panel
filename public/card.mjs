/**
 * AI 스무고개 — 「내 스무고개 카드」 주소 만들기 (브라우저 쪽, 의존성 없음)
 *
 * 카드 주소는 고른 6칸을 쿼리 문자열에 그대로 담습니다.
 *   /card?q=<질문-slug>&skin=<피부 타입>&concern=<고민1,고민2>&budget=<예산>&product=<품목1,품목2>&use=<용도>
 * 서버(lib/pages.mjs)는 이 값을 SHEET_FIELDS·GALLERY의 선택지와 대조해 아는 값만 받아 다시 렌더합니다.
 * 카드를 저장하거나 공유하면 같은 답이 그대로 다시 열립니다.
 */

export const CARD_PARAM = {
  questionSlug: 'q',
  skinType: 'skin',
  concerns: 'concern',
  budget: 'budget',
  products: 'product',
  uses: 'use',
};

function list(v) {
  if (Array.isArray(v)) return v.filter(Boolean);
  return v ? [v] : [];
}

/** 고른 답 → 쿼리 문자열 (비어 있으면 '') */
export function encodeCardQuery(answers = {}) {
  const a = answers || {};
  const p = new URLSearchParams();
  if (a.questionSlug) p.set(CARD_PARAM.questionSlug, a.questionSlug);
  if (a.skinType) p.set(CARD_PARAM.skinType, a.skinType);
  if (list(a.concerns).length) p.set(CARD_PARAM.concerns, list(a.concerns).join(','));
  if (a.budget) p.set(CARD_PARAM.budget, a.budget);
  if (list(a.products).length) p.set(CARD_PARAM.products, list(a.products).join(','));
  if (list(a.uses).length) p.set(CARD_PARAM.uses, list(a.uses).join(','));
  return p.toString();
}

/** 고른 답 → 카드 경로 ('/card?...') */
export function cardHref(answers = {}) {
  const q = encodeCardQuery(answers);
  return q ? `/card?${q}` : '/card';
}

/** 고른 답 → 공유·저장용 절대 주소 */
export function cardAbsoluteUrl(answers = {}, origin = '') {
  const base = String(origin || '').replace(/\/$/, '');
  return `${base}${cardHref(answers)}`;
}
