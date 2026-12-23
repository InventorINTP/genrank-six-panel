/**
 * Cloudflare Pages Function — /b/<brand-slug> 브랜드 영수증 (서버 렌더 HTML)
 * 첫 HTML에 브랜드 순위·AI별 등장 횟수·질문별 등장·인용 출처·GenRank.com 원본 링크가 들어갑니다.
 */

import { handlePageRequest } from '../../lib/pages.mjs';

export function onRequest(context) {
  return handlePageRequest(context.request, context.env);
}
