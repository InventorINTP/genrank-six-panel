/**
 * Cloudflare Pages Function — /q/<question-slug> 질문 면접 (서버 렌더 HTML)
 * 첫 HTML에 질문·되묻은 AI 수·주제별 횟수·AI가 실제로 쓴 되묻기 문장·GenRank.com 원본 링크가 들어갑니다.
 */

import { handlePageRequest } from '../../lib/pages.mjs';

export function onRequest(context) {
  return handlePageRequest(context.request, context.env);
}
