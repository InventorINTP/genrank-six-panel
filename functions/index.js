/**
 * Cloudflare Pages Function — 홈 `/` (서버 렌더 HTML)
 *
 * 첫 HTML에 이번 주 GenRank.com 데이터로 센 'AI 되묻기' 수치와 스무고개 카드(폼),
 * 질문별·AI별 되묻기 목록, GenRank.com 원본 링크를 그대로 넣습니다. JS가 없어도 읽힙니다.
 */

import { handlePageRequest } from '../lib/pages.mjs';

export function onRequest(context) {
  return handlePageRequest(context.request, context.env);
}
