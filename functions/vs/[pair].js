/**
 * Cloudflare Pages Function — /vs/<a-slug>-vs-<b-slug> 두 브랜드 역전 플레이북 페이지 (서버 렌더 HTML)
 * ?category=<key> 로 카테고리를 바꾸고, ?me=a|b 로 기준 브랜드를 바꿉니다.
 */

import { handlePageRequest } from '../../lib/pages.mjs';

export function onRequest(context) {
  return handlePageRequest(context.request, context.env);
}
