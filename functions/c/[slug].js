/**
 * Cloudflare Pages Function — /c/<category-key> 카테고리 진열장 사각지대 순위 페이지 (서버 렌더 HTML)
 */

import { handlePageRequest } from '../../lib/pages.mjs';

export function onRequest(context) {
  return handlePageRequest(context.request, context.env);
}
