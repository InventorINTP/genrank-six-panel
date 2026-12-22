/**
 * Cloudflare Pages Functions — /api/* 를 lib/genrank.mjs 로 넘깁니다.
 *
 * Cloudflare Pages 프로젝트 설정(Settings → Variables and Secrets)에
 *   GENRANK_API_KEY = grk_...   (Secret)
 * 를 넣으면 라이브 모드로, 없으면 미리보기(스냅샷) 모드로 동작합니다.
 */

import { handleApiRequest } from '../../lib/genrank.mjs';

export async function onRequest(context) {
  return handleApiRequest(context.request, context.env);
}
