/**
 * Cloudflare Pages Function — 홈 `/` (서버 렌더 HTML)
 *
 * 첫 HTML에 이번 주 실제 비교 결과(기본: 스킨케어 Aestura vs 토리든의 역전 우선순위·
 * AI 표면별 사각지대·인용 출처·질문별 격차·이번 주 액션 플랜)를 표·수치·GenRank.com
 * 원본 링크와 함께 그대로 넣습니다. JS가 없어도 결과가 보입니다.
 */

import { handlePageRequest } from '../lib/pages.mjs';

export async function onRequest(context) {
  return handlePageRequest(context.request, context.env);
}
