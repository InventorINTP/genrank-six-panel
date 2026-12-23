/**
 * AI 진열장 플레이북 — 개별 페이지 SSR (Cloudflare Pages Functions · Node server.mjs 공용)
 *
 *   /b/<slug>                     브랜드 사각지대 페이지
 *   /vs/<a-slug>-vs-<b-slug>      두 브랜드 역전 플레이북 페이지 (?category=<key>, ?me=a|b)
 *   /c/<category-key>             카테고리 진열장 사각지대 순위 페이지
 *
 * 첫 HTML에 제목·설명·표·수치·GenRank.com 원본 링크를 모두 넣습니다(빈 JS 껍데기 아님).
 * 라이브 GenRank.com API 호출이 실패(한도·지연)하면 lib/demo-snapshot.mjs 스냅샷에 있는
 * 조합만 미리보기로 보여주고, 그 사실을 화면에 밝힙니다.
 */

import {
  ApiError,
  UpstreamError,
  getBattleDataWithFallback,
  getBrandDataWithFallback,
  getCategoryDataWithFallback,
} from './genrank.mjs';
import {
  josa,
  renderBattlePlaybook,
  renderBrandGap,
  renderCategoryGap,
  renderHomePage,
  renderNotFoundPage,
  renderPageShell,
} from '../public/render.mjs';
import { ogImageFor } from './og.mjs';

const SITE_NAME = 'AI 진열장 플레이북';

/** 홈 첫 화면에 서버에서 바로 계산해 보여 주는 기본 비교 (이번 주 스킨케어 1·2위). */
export const HOME_DEFAULT_PAIR = { aRef: 'aestura-2', bRef: '토리든' };

const HOME_EXAMPLES = [
  { label: 'Aestura vs 토리든', a: 'aestura-2', b: '토리든' },
  { label: '토리든 vs 라운드랩', a: '토리든', b: '라운드랩' },
  { label: '설화수 vs IOPE', a: '설화수', b: 'iope' },
  { label: 'Dr.G vs 이니스프리', a: 'dr-g', b: '이니스프리' },
];

function decodeSegment(raw) {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

function htmlResponse(html, status = 200, { cache = null } = {}) {
  return new Response(html, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': cache || (status === 200 ? 'public, max-age=0, s-maxage=600' : 'no-store'),
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
    },
  });
}

function weekLabel(weekStart) {
  if (!weekStart) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(weekStart));
  if (!m) return String(weekStart);
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  const wd = ['일', '월', '화', '수', '목', '금', '토'][date.getUTCDay()];
  return `${weekStart}(${wd})`;
}

function clampText(value, max = 300) {
  const s = String(value || '').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function splitPairs(pair) {
  const s = String(pair || '');
  const lower = s.toLowerCase();
  const out = [];
  let from = 0;
  while (from < lower.length) {
    const idx = lower.indexOf('-vs-', from);
    if (idx === -1) break;
    const a = s.slice(0, idx);
    const b = s.slice(idx + 4);
    if (a && b) out.push({ a, b });
    from = idx + 1;
  }
  return out;
}

export function parseVsPair(pair) {
  return splitPairs(pair);
}

function notFoundResponse(origin, { title, message, links } = {}, status = 404) {
  const html = renderNotFoundPage({ origin, title, message, links });
  return htmlResponse(html, status);
}

function errorPageResponse(origin, err) {
  if (err instanceof UpstreamError && err.status === 404) {
    return notFoundResponse(
      origin,
      {
        title: '그 브랜드·카테고리를 찾지 못했어요',
        message: 'GenRank.com 지수에서 요청한 브랜드나 카테고리를 찾지 못했습니다. 주소의 브랜드 slug를 확인하거나 홈에서 브랜드를 검색해 보세요.',
        links: [
          { href: '/', label: '홈에서 브랜드 검색하기' },
          { href: '/c/products-beauty-skincare', label: '스킨케어 카테고리 진열장 순위 보기' },
        ],
      },
      404,
    );
  }
  if (err instanceof ApiError) {
    return notFoundResponse(
      origin,
      {
        title: '이 페이지를 열 수 없어요',
        message: err.message || '요청한 브랜드나 카테고리를 찾지 못했습니다.',
        links: [
          { href: '/', label: '홈에서 브랜드 검색하기' },
          { href: '/c/products-beauty-skincare', label: '스킨케어 카테고리 진열장 순위 보기' },
        ],
      },
      err.status && err.status >= 400 && err.status < 500 ? err.status : 404,
    );
  }
  const isUpstream = err instanceof UpstreamError;
  const message = isUpstream
    ? err.status === 429
      ? 'GenRank.com API 호출이 잠시 몰렸거나 한도를 다 썼습니다. 몇 초~몇 분 뒤 새로고침하면 라이브 값으로 열립니다.'
      : 'GenRank.com API가 잠시 응답하지 않습니다. 잠시 뒤 새로고침해 주세요.'
    : '페이지를 만드는 중 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요.';
  const html = renderPageShell({
    title: `데이터를 불러오지 못했어요 | ${SITE_NAME}`,
    description: message,
    canonical: `${origin}/`,
    origin,
    noindex: true,
    body: `<article class="playbook not-found">
      <p class="kicker">${isUpstream ? '일시 오류' : '오류'}</p>
      <h1 class="pb-title">데이터를 불러오지 못했어요</h1>
      <p class="pb-summary">${message}</p>
      <p class="cta-row"><a class="btn" href="/">홈으로 가기</a></p>
    </article>`,
  });
  return htmlResponse(html, isUpstream ? 503 : 500);
}

/* ------------------------------------------------------------------ */
/* /b/<slug>                                                           */
/* ------------------------------------------------------------------ */

async function brandResponse(origin, env, slug) {
  const data = await getBrandDataWithFallback(env, slug);
  const e = data.entity;
  const c = data.category;
  const topFlip = data.flipPriority[0] || null;
  const description = clampText(
    `${c.name} 기준 ${e.name}${josa(e.name, '은', '는')} GenRank.com ${c.rank != null ? `${c.rank}위` : '순위권 밖'}. AI 표면 ${data.counts.total}곳 중 ${data.counts.blind}곳이 완전 사각지대${
      topFlip ? `, 역전 1순위 ${topFlip.name}(+${topFlip.needed}개 답변)` : ''
    }. 측정 주 ${data.meta.week_start || ''} · 출처: GenRank.com`,
  );
  const title = `${e.name} AI 진열장 사각지대 — ${c.name} 역전 순서 | ${SITE_NAME}`;
  const canonical = `${origin}/b/${encodeURIComponent(e.slug || slug)}`;
  const crumbs = `<nav class="crumbs" aria-label="위치"><a href="/">홈</a> <span aria-hidden="true">/</span> <a href="/c/${encodeURIComponent(c.key)}">${c.name}</a> <span aria-hidden="true">/</span> <span>${e.name}</span></nav>`;
  const html = renderPageShell({
    title,
    description,
    canonical,
    origin,
    ogImage: `${origin}${ogImageFor('b', e.slug || slug)}`,
    body: `${crumbs}\n${renderBrandGap(data)}`,
  });
  return htmlResponse(html);
}

/* ------------------------------------------------------------------ */
/* /c/<key>                                                            */
/* ------------------------------------------------------------------ */

async function categoryResponse(origin, env, key) {
  const data = await getCategoryDataWithFallback(env, key);
  const c = data.category;
  const emptiest = data.surfaceStats[0] || null;
  const description = clampText(
    `GenRank.com ${c.name} 상위 ${data.rows.length}개 브랜드의 AI 진열장 사각지대 순위.${
      emptiest ? ` 가장 비어 있는 AI 표면은 ${emptiest.name}(${data.rows.length}개 중 ${emptiest.presentBrands}개 브랜드만 언급).` : ''
    } 브랜드별 0개 답변 표면과 언급 격차. 측정 주 ${data.meta.week_start || ''} · 출처: GenRank.com`,
  );
  const title = `${c.name} AI 진열장 사각지대 순위 — GenRank.com 상위 ${data.rows.length}개 브랜드 | ${SITE_NAME}`;
  const canonical = `${origin}/c/${encodeURIComponent(c.key || key)}`;
  const crumbs = `<nav class="crumbs" aria-label="위치"><a href="/">홈</a> <span aria-hidden="true">/</span> <span>${c.name}</span></nav>`;
  const html = renderPageShell({
    title,
    description,
    canonical,
    origin,
    ogImage: `${origin}${ogImageFor('c', c.key || key)}`,
    body: `${crumbs}\n${renderCategoryGap(data)}`,
  });
  return htmlResponse(html);
}

/* ------------------------------------------------------------------ */
/* /vs/<a>-vs-<b>                                                      */
/* ------------------------------------------------------------------ */

async function vsResponse(origin, env, pairParam, searchParams) {
  const candidates = splitPairs(pairParam);
  if (!candidates.length) {
    return notFoundResponse(origin, {
      title: '비교 주소를 읽지 못했어요',
      message: '/vs/브랜드A-slug-vs-브랜드B-slug 형식이어야 합니다. 홈에서 두 브랜드를 검색해 고르면 같은 주소를 만들어 드립니다.',
    });
  }

  const categoryParam = (searchParams.get('category') || '').trim() || undefined;
  let battle = null;
  let lastError = null;
  for (const cand of candidates) {
    try {
      battle = await getBattleDataWithFallback(env, { aRef: cand.a, bRef: cand.b, categoryKey: categoryParam });
      break;
    } catch (err) {
      lastError = err;
      // 다른 '-' 위치에서 다시 시도해 볼 수 있게 404는 계속, 그 밖의 오류는 바로 멈춥니다.
      if (!(err instanceof ApiError) || err.status !== 404) throw err;
    }
  }
  if (!battle) {
    if (lastError) throw lastError;
    return notFoundResponse(origin, { title: '비교할 브랜드를 찾지 못했어요' });
  }

  const meParam = (searchParams.get('me') || '').toLowerCase();
  const defaultFocus = battle.defaultFocus === 'a' ? 'a' : 'b';
  const focusSide = meParam === 'a' || meParam === 'b' ? meParam : defaultFocus;
  const pb = battle.playbooks?.[focusSide] || battle.playbook;
  const focusName = battle[focusSide]?.name || '기준 브랜드';
  const rivalName = battle[focusSide === 'a' ? 'b' : 'a']?.name || '경쟁 브랜드';
  const topFlip = pb?.flipPriority?.[0] || null;

  const aSlug = battle.a.slug || candidates[0].a;
  const bSlug = battle.b.slug || candidates[0].b;
  const basePath = `/vs/${encodeURIComponent(aSlug)}-vs-${encodeURIComponent(bSlug)}`;
  const canonical =
    categoryParam && battle.category?.key === categoryParam
      ? `${origin}${basePath}?category=${encodeURIComponent(categoryParam)}`
      : `${origin}${basePath}`;

  const description = clampText(
    `${battle.category.name}: ${battle.a.name} ${battle.a.rank != null ? `${battle.a.rank}위` : '순위권 밖'} vs ${battle.b.name} ${battle.b.rank != null ? `${battle.b.rank}위` : '순위권 밖'}. ${
      pb ? `${focusName} 기준 완전 사각지대 ${pb.counts.blind}곳` : ''
    }${topFlip ? `, 역전 1순위 ${topFlip.name}(+${topFlip.needed}개 답변)` : ''}. 측정 주 ${battle.meta.week_start || ''} · 출처: GenRank.com`,
  );
  const title = `${battle.a.name} vs ${battle.b.name} — AI 진열장 사각지대와 역전 순서 (${battle.category.name}) | ${SITE_NAME}`;

  const perspectiveHref = (side) => {
    const p = new URLSearchParams();
    if (categoryParam && battle.category?.key) p.set('category', battle.category.key);
    p.set('me', side);
    return `?${p.toString()}`;
  };

  const crumbs = `<nav class="crumbs" aria-label="위치"><a href="/">홈</a> <span aria-hidden="true">/</span> <a href="/c/${encodeURIComponent(battle.category.key)}">${battle.category.name}</a> <span aria-hidden="true">/</span> <a href="/b/${encodeURIComponent(aSlug)}">${battle.a.name}</a> vs <a href="/b/${encodeURIComponent(bSlug)}">${battle.b.name}</a></nav>`;
  const body = `${crumbs}\n${renderBattlePlaybook(battle, {
    focusSide,
    perspectiveMode: 'link',
    perspectiveHref,
    headingTag: 'h1',
  })}`;

  const html = renderPageShell({
    title,
    description,
    canonical,
    origin,
    ogImage: `${origin}${ogImageFor('vs', `${aSlug}-vs-${bSlug}`)}`,
    body,
  });
  return htmlResponse(html);
}

/* ------------------------------------------------------------------ */
/* / — 홈 (기본 비교 결과를 첫 HTML에 서버 렌더)                        */
/* ------------------------------------------------------------------ */

async function homeResponse(origin, env) {
  const battle = await getBattleDataWithFallback(env, HOME_DEFAULT_PAIR);
  const html = renderHomePage({ origin, battle, examples: HOME_EXAMPLES });
  return htmlResponse(html);
}

/* ------------------------------------------------------------------ */
/* 공용 진입점                                                          */
/* ------------------------------------------------------------------ */

export async function handlePageRequest(request, env = {}) {
  const url = new URL(request.url);
  const origin = url.origin;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: { 'content-type': 'text/plain; charset=utf-8', allow: 'GET, HEAD' },
    });
  }
  const pathname = url.pathname.replace(/\/+$/, '') || '/';

  try {
    let m;
    if (pathname === '/' || pathname === '') {
      return await homeResponse(origin, env);
    }
    if ((m = /^\/b\/(.+)$/.exec(pathname))) {
      const slug = decodeSegment(m[1].split('/').pop());
      if (!slug) return notFoundResponse(origin, { title: '브랜드 주소를 읽지 못했어요' });
      return await brandResponse(origin, env, slug);
    }
    if ((m = /^\/c\/(.+)$/.exec(pathname))) {
      const key = decodeSegment(m[1].split('/').pop());
      if (!key) return notFoundResponse(origin, { title: '카테고리 주소를 읽지 못했어요' });
      return await categoryResponse(origin, env, key);
    }
    if ((m = /^\/vs\/(.+)$/.exec(pathname))) {
      const pair = decodeSegment(m[1]);
      if (!pair) return notFoundResponse(origin, { title: '비교 주소를 읽지 못했어요' });
      return await vsResponse(origin, env, pair, url.searchParams);
    }
    return new Response('Not Found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  } catch (err) {
    if (!(err instanceof ApiError) && !(err instanceof UpstreamError)) {
      console.error('[genrank-six-panel] page error:', err?.message || err);
    }
    return errorPageResponse(origin, err);
  }
}
