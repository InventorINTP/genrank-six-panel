/**
 * Cloudflare Pages Function — /ai/<model-slug> AI 면접관 페이지 (서버 렌더 HTML)
 * 첫 HTML에 그 AI가 질문 8개 중 몇 번 되물었는지·주로 묻는 것·대표 문장·GenRank.com 출처가 들어갑니다.
 */

import { handlePageRequest } from '../../lib/pages.mjs';

export function onRequest(context) {
  return handlePageRequest(context.request, context.env);
}
