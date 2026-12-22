/**
 * Cloudflare Pages Function — /b/<slug> 브랜드 사각지대 페이지 (서버 렌더 HTML)
 * 첫 HTML에 제목·설명·표·수치·GenRank.com 원본 링크가 들어갑니다.
 */

import { handlePageRequest } from '../../lib/pages.mjs';

export function onRequest(context) {
  return handlePageRequest(context.request, context.env);
}
