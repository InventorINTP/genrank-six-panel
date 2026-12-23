/**
 * Cloudflare Pages Function — /c/<category-key> 카테고리 페이지 (서버 렌더 HTML)
 * 첫 HTML에 카테고리의 질문 목록·되묻기 수·GenRank.com 카테고리 원본 링크가 들어갑니다.
 */

import { handlePageRequest } from '../../lib/pages.mjs';

export function onRequest(context) {
  return handlePageRequest(context.request, context.env);
}
