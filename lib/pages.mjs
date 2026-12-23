/**
 * AI 면접표 — 개별 페이지 SSR (Cloudflare Pages Functions · Node server.mjs 공용)
 *
 *   /                   홈 — AI 면접표(폼) + 질문별·AI별 되묻기 목록
 *   /q/<question-slug>  질문 면접 — 그 질문에 AI 6곳이 실제로 되물은 것
 *   /ai/<model-slug>    AI 면접관 — 한 AI 서비스의 되묻기 성향 (질문 8개 기준)
 *   /c/<category-key>   카테고리 — 한 카테고리 질문들의 되묻기
 *
 * 첫 HTML에 제목·설명·수치·되묻기 문장·GenRank.com 원본 링크를 모두 넣습니다(빈 JS 껍데기 아님).
 * 라이브 GenRank.com API 호출이 실패(한도·지연)하면 lib/snapshot.mjs 스냅샷으로 그 사실을 밝히며 보여 줍니다.
 */

import {
  ApiError,
  UpstreamError,
  getAllAnalyses,
  getQuestionAnalysis,
  GALLERY,
  CATEGORIES,
  HOME_DEFAULT_SLUG,
} from './genrank.mjs';
import { summarizeQuestions, modelSlugList, GALLERY as QUESTION_GALLERY } from './interview.mjs';
import {
  SITE_NAME,
  renderCategoryPage,
  renderErrorPage,
  renderHomePage,
  renderModelPage,
  renderNotFoundPage,
  renderQuestionPage,
} from '../public/render.mjs';

function decodeSegment(raw) {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

function htmlResponse(html, status = 200) {
  return new Response(html, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': status === 200 ? 'public, max-age=0, s-maxage=600' : 'no-store',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
    },
  });
}

function buildSummary(all) {
  const summary = summarizeQuestions(all.questions, all.week);
  // AI별 대표 문장 — 첫 번째 되묻기 문장
  const sampleQuotes = {};
  for (const q of all.questions || []) {
    for (const r of q.responses || []) {
      if (r.followUp && r.askText && !sampleQuotes[r.modelId]) {
        sampleQuotes[r.modelId] = { text: r.askText, slug: q.slug, questionText: q.text };
      }
    }
  }
  return { ...summary, sampleQuotes };
}

/* ------------------------------------------------------------------ */
/* /                                                                   */
/* ------------------------------------------------------------------ */

async function homeResponse(origin, env) {
  const all = await getAllAnalyses(env);
  const summary = buildSummary(all);
  const html = renderHomePage({ origin, summary, questions: all.questions, notice: all.notice, defaultSlug: HOME_DEFAULT_SLUG });
  return htmlResponse(html);
}

/* ------------------------------------------------------------------ */
/* /q/<slug>                                                           */
/* ------------------------------------------------------------------ */

async function questionResponse(origin, env, slug) {
  const analysis = await getQuestionAnalysis(env, slug);
  const all = await getAllAnalyses(env);
  const summary = buildSummary(all);
  const html = renderQuestionPage({ origin, analysis, summary, notice: analysis.notice || '' });
  return htmlResponse(html);
}

/* ------------------------------------------------------------------ */
/* /ai/<slug>                                                          */
/* ------------------------------------------------------------------ */

async function modelResponse(origin, env, slug) {
  const all = await getAllAnalyses(env);
  const summary = buildSummary(all);
  const model = summary.models.find((m) => m.slug === slug);
  if (!model) {
    return notFoundResponse(origin, {
      title: '그 AI 면접관을 찾지 못했어요',
      message: `${SITE_NAME}이(가) 다루는 AI 면접관은 ${summary.models.map((m) => m.name).join(' · ')} 6곳입니다.`,
      links: [{ href: '/#ais', label: 'AI 면접관 6곳 보기' }],
    });
  }
  const html = renderModelPage({ origin, model, summary, notice: all.notice || '' });
  return htmlResponse(html);
}

/* ------------------------------------------------------------------ */
/* /c/<key>                                                            */
/* ------------------------------------------------------------------ */

async function categoryResponse(origin, env, key) {
  const all = await getAllAnalyses(env);
  const summary = buildSummary(all);
  const category = summary.categories.find((c) => c.key === key);
  if (!category) {
    return notFoundResponse(origin, {
      title: '그 카테고리를 찾지 못했어요',
      message: `${SITE_NAME}이(가) 다루는 카테고리는 ${CATEGORIES.map((c) => c.name).join(' · ')}입니다.`,
      links: [{ href: '/#questions', label: '질문 목록 보기' }],
    });
  }
  const html = renderCategoryPage({ origin, category, summary, notice: all.notice || '' });
  return htmlResponse(html);
}

/* ------------------------------------------------------------------ */
/* 오류                                                                */
/* ------------------------------------------------------------------ */

function notFoundResponse(origin, { title, message, links } = {}, status = 404) {
  return htmlResponse(renderNotFoundPage({ origin, title, message, links }), status);
}

function errorPageResponse(origin, err) {
  if (err instanceof ApiError) {
    if (err.status === 404) {
      return notFoundResponse(origin, {
        title: '그 질문을 찾지 못했어요',
        message: 'GenRank.com 지수에서 요청한 질문을 찾지 못했거나 이 서비스가 다루지 않는 질문입니다. 홈에서 질문 8개 중 하나를 골라 보세요.',
        links: [{ href: '/#questions', label: '질문 목록 보기' }],
      });
    }
    return notFoundResponse(origin, { title: '이 페이지를 열 수 없어요', message: err.message || '요청한 페이지를 찾지 못했습니다.', links: [{ href: '/', label: '면접표(홈)로 가기' }] }, err.status && err.status >= 400 && err.status < 500 ? err.status : 404);
  }
  const isUpstream = err instanceof UpstreamError;
  const message = isUpstream
    ? err.status === 429
      ? 'GenRank.com API 호출이 잠시 몰렸거나 한도를 다 썼습니다. 몇 초~몇 분 뒤 새로고침하면 라이브 값으로 열립니다.'
      : 'GenRank.com API가 잠시 응답하지 않습니다. 잠시 뒤 새로고침해 주세요.'
    : '페이지를 만드는 중 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요.';
  return htmlResponse(renderErrorPage({ origin, message }), isUpstream ? 503 : 500);
}

/* ------------------------------------------------------------------ */
/* 공용 진입점                                                          */
/* ------------------------------------------------------------------ */

export async function handlePageRequest(request, env = {}) {
  const url = new URL(request.url);
  const origin = url.origin;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405, headers: { 'content-type': 'text/plain; charset=utf-8', allow: 'GET, HEAD' } });
  }
  const pathname = url.pathname.replace(/\/+$/, '') || '/';

  try {
    let m;
    if (pathname === '/' || pathname === '') return await homeResponse(origin, env);
    if ((m = /^\/q\/(.+)$/.exec(pathname))) {
      const slug = decodeSegment(m[1].split('/').pop());
      if (!slug) return notFoundResponse(origin, { title: '질문 주소를 읽지 못했어요' });
      return await questionResponse(origin, env, slug);
    }
    if ((m = /^\/ai\/(.+)$/.exec(pathname))) {
      const slug = decodeSegment(m[1].split('/').pop());
      if (!slug) return notFoundResponse(origin, { title: 'AI 주소를 읽지 못했어요' });
      return await modelResponse(origin, env, slug);
    }
    if ((m = /^\/c\/(.+)$/.exec(pathname))) {
      const key = decodeSegment(m[1].split('/').pop());
      if (!key) return notFoundResponse(origin, { title: '카테고리 주소를 읽지 못했어요' });
      return await categoryResponse(origin, env, key);
    }
    return notFoundResponse(origin, { title: '페이지를 찾을 수 없어요' });
  } catch (err) {
    if (!(err instanceof ApiError) && !(err instanceof UpstreamError)) {
      console.error('[ai-interview] page error:', err?.message || err);
    }
    return errorPageResponse(origin, err);
  }
}

export { GALLERY, QUESTION_GALLERY, modelSlugList };
