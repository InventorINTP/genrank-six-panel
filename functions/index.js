/**
 * Cloudflare Pages Function — 홈 `/` (서버 렌더 HTML)
 *
 * 첫 HTML에 이번 주 대표 질문 영수증(기본: “기초 화장품 브랜드 추천해 줘”)을
 * 실데이터·수치·GenRank.com 원본 링크와 함께 그대로 넣습니다. JS가 없어도 영수증이 보입니다.
 */

import { handlePageRequest } from '../lib/pages.mjs';

export async function onRequest(context) {
  return handlePageRequest(context.request, context.env);
}
