/**
 * Cloudflare Pages Function — /c/<category-key> 카테고리 영수증 (서버 렌더 HTML)
 * 첫 HTML에 순위·AI별 1등·인용 출처·주간 변동·GenRank.com 원본 링크가 들어갑니다.
 */

import { handlePageRequest } from '../../lib/pages.mjs';

export function onRequest(context) {
  return handlePageRequest(context.request, context.env);
}
