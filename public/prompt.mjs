/**
 * 스무고개 답변 → AI에게 그대로 붙여넣을 "완성된 질문" (브라우저·서버 공용, 의존성 없음)
 *
 * answers: { questionText, skinType, concerns[], budget, products[], uses[] }
 * 아무것도 고르지 않았으면 ''.
 */

export const DEFAULT_QUESTION_TEXT = '기초 화장품 브랜드 추천해 줘';

export function hasBatchim(value) {
  const s = String(value || '').trim();
  if (!s) return false;
  const ch = s[s.length - 1];
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  if (/[0-9]/.test(ch)) return ['0', '1', '3', '6', '7', '8'].includes(ch);
  if (/[A-Za-z]/.test(ch)) return true;
  return false;
}

function josa(word, afterConsonant, afterVowel) {
  return hasBatchim(word) ? afterConsonant : afterVowel;
}

/** "A", "A와 B", "A, B과 C" */
export function joinAnd(list) {
  const arr = (list || []).filter(Boolean);
  if (arr.length === 0) return '';
  if (arr.length === 1) return arr[0];
  const head = arr.slice(0, -2);
  const prev = arr[arr.length - 2];
  const last = arr[arr.length - 1];
  return [...head, `${prev}${josa(prev, '과', '와')} ${last}`].join(', ');
}

function arr(v) {
  if (Array.isArray(v)) return v.filter(Boolean);
  return v ? [v] : [];
}

export function hasAnswers(answers = {}) {
  const a = answers || {};
  return Boolean(a.skinType || arr(a.concerns).length || a.budget || arr(a.products).length || arr(a.uses).length);
}

export function buildPrompt(answers = {}) {
  const a = answers || {};
  const skin = a.skinType || '';
  const concerns = arr(a.concerns);
  const budget = a.budget || '';
  const products = arr(a.products);
  const uses = arr(a.uses);
  if (!hasAnswers(a)) return '';

  const sentences = [];

  // 1) 피부 타입 + 고민
  const first = [];
  if (skin && skin !== '잘 모르겠어요') first.push(concerns.length ? `저는 ${skin} 피부이고` : `저는 ${skin} 피부예요`);
  if (skin === '잘 모르겠어요') first.push(concerns.length ? '제 피부 타입은 아직 잘 모르겠고' : '제 피부 타입은 아직 잘 모르겠어요');
  if (concerns.length) first.push(`${joinAnd(concerns)}${josa(concerns[concerns.length - 1], '이', '가')} 고민이에요`);
  if (first.length) sentences.push(`${first.join(', ')}.`);

  // 2) 예산 + 품목
  const second = [];
  if (budget) second.push(budget === '상관없어요' ? '예산은 상관없어요' : `예산은 ${budget}면 좋겠어요`);
  if (products.length) second.push(`찾는 제품은 ${joinAnd(products)}${josa(products[products.length - 1], '이에요', '예요')}`);
  if (second.length) sentences.push(second.map((x) => `${x}.`).join(' '));

  // 3) 용도·상황
  if (uses.length) sentences.push(`주로 ${joinAnd(uses)} 찾고 있어요.`);

  const questionText = a.questionText || DEFAULT_QUESTION_TEXT;
  return `${sentences.join(' ')}\n\n${questionText}\n\n위 조건에 맞는 브랜드와 제품을 추천해 주세요.`;
}
