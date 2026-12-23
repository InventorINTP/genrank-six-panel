/**
 * Cloudflare Pages Function — /card 「내 스무고개 카드」 (서버 렌더 HTML)
 *
 * /card?q=<질문>&skin=<피부 타입>&concern=...&budget=...&product=...&use=...
 * 쿼리에 담긴 고른 6칸을 SHEET_FIELDS·GALLERY의 선택지와 대조해 아는 값만 받아
 * 완성된 질문·되묻기 수·GenRank.com 원본 링크가 든 카드로 렌더합니다. (noindex)
 */

import { handlePageRequest } from '../lib/pages.mjs';

export function onRequest(context) {
  return handlePageRequest(context.request, context.env);
}
