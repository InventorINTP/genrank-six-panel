/**
 * Cloudflare Pages Function — /q/<question-slug> 질문 영수증 (서버 렌더 HTML)
 * 첫 HTML에 질문·AI별 1등·인용 출처·최근 4주·GenRank.com 원본 링크가 들어갑니다.
 */

import { handlePageRequest } from '../../lib/pages.mjs';

export function onRequest(context) {
  return handlePageRequest(context.request, context.env);
}
