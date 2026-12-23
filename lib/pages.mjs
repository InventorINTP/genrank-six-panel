/**
 * AI 편향 영수증 — 개별 페이지 SSR (Cloudflare Pages Functions · Node server.mjs 공용)
 *
 *   /                     홈 — 영수증 발급기 (대표 질문 영수증을 첫 HTML에 서버 렌더)
 *   /q/<question-slug>    질문 영수증 (/questions/{slug}/results 응답)
 *   /c/<category-key>     카테고리 영수증 (matrix + citations + rankings)
 *   /b/<brand-slug>       브랜드 영수증 (overview + matrix)
 *
 * 첫 HTML에 제목·설명·표·수치·GenRank.com 원본 링크를 모두 넣습니다(빈 JS 껍데기 아님).
 * 라이브 GenRank.com API 호출이 실패(한도·지연)하면 lib/demo-data.mjs 스냅샷이 있는 페이지는
 * 그 사실을 화면에 밝히며 미리보기로 보여 줍니다.
 */

import { ApiError, UpstreamError, GALLERY, CATEGORY_LINKS, getQuestionReceipt, getCategoryReceipt, getBrandReceipt } from './genrank.mjs';
import { nextEditionInfo, weekLabel } from './receipt.mjs';
import {
  SITE_NAME,
  clampText,
  esc,
  nextEditionText,
  renderBrandReceipt,
  renderCategoryReceipt,
  renderHomePage,
  renderNotFoundPage,
  renderQuestionReceipt,
  renderShell,
  shortModel,
} from '../public/render.mjs';
import { ogImageFor } from './og.mjs';

/** 홈 첫 화면에 서버에서 바로 발급해 보여 주는 기본 질문 (이번 주 스킨케어 질문) */
export const HOME_DEFAULT_SLUG = 'beauty-skincare-best-general-4';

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

function noticeHtml(rec) {
  if (rec.fallbackNotice) return `<p class="notice notice-fallback" role="status">${esc(rec.fallbackNotice)}</p>`;
  if (rec.mode === 'demo' && rec.demoNotice) return `<p class="notice notice-demo" role="status">${esc(rec.demoNotice)}</p>`;
  return '';
}

function galleryChips(excludeSlug = null) {
  return GALLERY.filter((g) => g.slug !== excludeSlug)
    .map((g) => `<a class="chip" href="/q/${encodeURIComponent(g.slug)}"><span class="chip-main">${esc(g.chip)}</span><span class="chip-q">${esc(clampText(g.text, 30))}</span></a>`)
    .join('\n      ');
}

/* ------------------------------------------------------------------ */
/* /q/<slug>                                                           */
/* ------------------------------------------------------------------ */

function questionTitle(rec) {
  return `“${rec.question.text}” — AI 편향 영수증 | AI 6곳이 1등으로 꼽은 곳과 인용 출처`;
}

function questionDescription(rec) {
  const votes = rec.firstVotes
    .slice(0, 3)
    .map((v) => `${v.name} ${v.count}곳`)
    .join('·');
  const sink = rec.citations.sinks[0];
  const head =
    rec.distinctFirst >= 2
      ? `AI ${rec.answers.filter((a) => a.topEntity).length}곳 중 ${rec.distinctFirst}곳이 서로 다른 1등을 꼽았습니다: ${votes}.`
      : rec.firstVotes[0]
        ? `AI ${rec.answers.filter((a) => a.topEntity).length}곳 모두 ${rec.firstVotes[0].name}를 1등으로 꼽았습니다.`
        : '';
  const tail = sink ? ` ${shortModel(sink.modelName)}가 가져온 근거 ${sink.total}건 중 ${sink.count}건은 ${sink.domain}.` : '';
  return clampText(`“${rec.question.text}” 이번 주 AI 답변 영수증. ${head}${tail} 측정 주 ${rec.week} · 출처: GenRank.com`, 300);
}

async function questionResponse(origin, env, slug) {
  const rec = await getQuestionReceipt(env, slug);
  const next = nextEditionInfo(rec.week);
  const canonical = `${origin}/q/${encodeURIComponent(rec.question.slug || slug)}`;
  const ogHref = ogImageFor('q', rec.question.slug || slug);
  const catLink = rec.category ? `<a href="/c/${encodeURIComponent(rec.category.key)}">${esc(rec.category.name)}</a>` : '';
  const crumbs = `<nav class="crumbs" aria-label="위치"><a href="/">홈</a> <span aria-hidden="true">/</span> ${catLink ? `${catLink} <span aria-hidden="true">/</span> ` : ''}<span aria-current="page">질문 영수증</span></nav>`;

  const body = `${crumbs}
    <header class="page-head">
      <p class="kicker">질문 영수증${rec.category ? ` · ${esc(rec.category.name)}` : ''} · 측정 주 <strong>${esc(weekLabel(rec.week))}</strong>${next ? ` · ${esc(nextEditionText(rec.week))}` : ''}</p>
      <h1 class="page-title">“${esc(rec.question.text)}”</h1>
      <p class="page-lede">이 질문 그대로 이번 주에 AI 6곳에 물었을 때 — 1등으로 꼽은 곳, 가져온 근거, 서로 다른 답을 영수증으로 뽑았습니다.</p>
    </header>
    ${noticeHtml(rec)}
    <section class="receipt-wrap" aria-label="질문 영수증">
      ${renderQuestionReceipt(rec, { origin, canonical, ogHref, ogName: `ai-bias-receipt-${rec.question.slug || 'question'}.png`, next })}
    </section>
    <section class="more" aria-labelledby="moreTitle">
      <h2 class="more-title" id="moreTitle">다른 고민으로도 뽑아 보세요</h2>
      <div class="chips">
      ${galleryChips(rec.question.slug)}
      </div>
      <p class="more-cat">카테고리 한 판으로 보기: ${CATEGORY_LINKS.map((c) => `<a href="${esc(c.href)}">${esc(c.name)}</a>`).join(' · ')}</p>
    </section>`;

  const html = renderShell({
    title: questionTitle(rec),
    description: questionDescription(rec),
    canonical,
    origin,
    ogImage: `${origin}${ogHref}`,
    ogAlt: `AI 편향 영수증 — ${rec.question.text}: AI 6곳이 1등으로 꼽은 곳과 가져온 근거`,
    body,
  });
  return htmlResponse(html);
}

/* ------------------------------------------------------------------ */
/* /c/<key>                                                            */
/* ------------------------------------------------------------------ */

function categoryTitle(rec) {
  return `${rec.category.name} AI 편향 영수증 — 이번 주 AI 6곳이 가장 많이 부른 브랜드와 인용 출처`;
}

function categoryDescription(rec) {
  const lead = rec.leaders[0];
  const upset = (rec.surfaceChampions || []).find((c) => c.upset);
  const cite = rec.citations;
  const head = lead ? `${rec.category.name} 이번 주 AI 6곳 영수증: ${lead.name} ${lead.mentions}표(${lead.share}%)로 1위.` : `${rec.category.name} 이번 주 AI 6곳 영수증.`;
  const mid = upset ? ` ${shortModel(upset.modelName)} 1등은 전체 ${upset.brandRank}위 ${upset.brandName}(${upset.mentions}표).` : '';
  const tail = cite ? ` 이번 주 인용 ${cite.domainResponses}건 중 언론사 ${(cite.types.find((t) => t.type === 'media') || { responses: 0 }).responses}건·공공기관 ${(cite.types.find((t) => t.type === 'public') || { responses: 0 }).responses}건.` : '';
  return clampText(`${head}${mid}${tail} 측정 주 ${rec.week} · 출처: GenRank.com`, 300);
}

async function categoryResponse(origin, env, key) {
  const rec = await getCategoryReceipt(env, key);
  const next = nextEditionInfo(rec.week);
  const canonical = `${origin}/c/${encodeURIComponent(rec.category.key || key)}`;
  const ogHref = ogImageFor('c', rec.category.key || key);
  const crumbs = `<nav class="crumbs" aria-label="위치"><a href="/">홈</a> <span aria-hidden="true">/</span> <span aria-current="page">카테고리 영수증</span></nav>`;

  const body = `${crumbs}
    <header class="page-head">
      <p class="kicker">카테고리 영수증 · ${esc(rec.category.name)} · 측정 주 <strong>${esc(weekLabel(rec.week))}</strong>${next ? ` · ${esc(nextEditionText(rec.week))}` : ''}</p>
      <h1 class="page-title">${esc(rec.category.name)} — 이번 주 AI 6곳이 가장 많이 부른 브랜드</h1>
      <p class="page-lede">한 카테고리(코너) 전체를 한 판으로 뽑은 영수증입니다. 최근 4주 언급 ${rec.totalTrials ? rec.totalTrials : '—'}개 답변, 이번 주 인용 출처, 지난주 대비 순위 변동까지 담았습니다.</p>
    </header>
    ${noticeHtml(rec)}
    <section class="receipt-wrap" aria-label="카테고리 영수증">
      ${renderCategoryReceipt(rec, { origin, canonical, ogHref, ogName: `ai-bias-receipt-${rec.category.key || 'category'}.png`, next })}
    </section>
    <section class="more" aria-labelledby="moreTitle">
      <h2 class="more-title" id="moreTitle">질문 하나만 골라서 뽑기</h2>
      <div class="chips">
      ${galleryChips()}
      </div>
      <p class="more-cat">다른 카테고리: ${CATEGORY_LINKS.filter((c) => c.key !== rec.category.key)
        .map((c) => `<a href="${esc(c.href)}">${esc(c.name)}</a>`)
        .join(' · ')}</p>
    </section>`;

  const html = renderShell({
    title: categoryTitle(rec),
    description: categoryDescription(rec),
    canonical,
    origin,
    ogImage: `${origin}${ogHref}`,
    ogAlt: `AI 편향 영수증 — ${rec.category.name}: 이번 주 AI 6곳이 가장 많이 부른 브랜드`,
    body,
  });
  return htmlResponse(html);
}

/* ------------------------------------------------------------------ */
/* /b/<slug>                                                           */
/* ------------------------------------------------------------------ */

function brandTitle(rec) {
  return `${rec.entity.name} — 이번 주 AI 6곳이 부른 방식 | AI 편향 영수증`;
}

function brandDescription(rec) {
  return clampText(
    `${rec.entity.name} — 이번 주 ${rec.category.name} 답변 ${rec.trials ?? '-'}개 중 ${rec.mentions}개에서 불림(${rec.share}%), ${rec.rank ? `${rec.rank}위` : '순위권 밖'}. ${rec.cells
      .slice()
      .sort((a, b) => b.mentions - a.mentions)
      .slice(0, 2)
      .map((c) => `${shortModel(c.name)} ${c.mentions}회`)
      .join(' · ')}. 측정 주 ${rec.week} · 출처: GenRank.com`,
    300,
  );
}

async function brandResponse(origin, env, slug) {
  const rec = await getBrandReceipt(env, slug);
  const next = nextEditionInfo(rec.week);
  const canonical = `${origin}/b/${encodeURIComponent(rec.entity.slug || slug)}`;
  const ogHref = ogImageFor('b', rec.entity.slug || slug);
  const crumbs = `<nav class="crumbs" aria-label="위치"><a href="/">홈</a> <span aria-hidden="true">/</span> ${
    rec.category.localUrl ? `<a href="${esc(rec.category.localUrl)}">${esc(rec.category.name)}</a> <span aria-hidden="true">/</span> ` : ''
  }<span aria-current="page">브랜드 영수증</span></nav>`;

  const body = `${crumbs}
    <header class="page-head">
      <p class="kicker">브랜드 영수증 · ${esc(rec.category.name)} · 측정 주 <strong>${esc(weekLabel(rec.week))}</strong>${next ? ` · ${esc(nextEditionText(rec.week))}` : ''}</p>
      <h1 class="page-title">${esc(rec.entity.name)} — 이번 주 AI 6곳이 부른 방식</h1>
      <p class="page-lede">이 브랜드가 어느 AI에서 몇 번, 어느 질문에서, 어떤 출처와 함께 불렸는지 영수증으로 뽑았습니다.</p>
    </header>
    ${noticeHtml(rec)}
    <section class="receipt-wrap" aria-label="브랜드 영수증">
      ${renderBrandReceipt(rec, { origin, canonical, ogHref, ogName: `ai-bias-receipt-${rec.entity.slug || 'brand'}.png`, next })}
    </section>
    <section class="more" aria-labelledby="moreTitle">
      <h2 class="more-title" id="moreTitle">질문 하나만 골라서 뽑기</h2>
      <div class="chips">
      ${galleryChips()}
      </div>
      <p class="more-cat">카테고리 한 판으로 보기: ${CATEGORY_LINKS.map((c) => `<a href="${esc(c.href)}">${esc(c.name)}</a>`).join(' · ')}</p>
    </section>`;

  const html = renderShell({
    title: brandTitle(rec),
    description: brandDescription(rec),
    canonical,
    origin,
    ogImage: `${origin}${ogHref}`,
    ogAlt: `AI 편향 영수증 — ${rec.entity.name}: 이번 주 AI 6곳이 부른 방식`,
    body,
  });
  return htmlResponse(html);
}

/* ------------------------------------------------------------------ */
/* 오류                                                                */
/* ------------------------------------------------------------------ */

function notFoundResponse(origin, { title, message, links } = {}, status = 404) {
  const html = renderNotFoundPage({ origin, title, message, links });
  return htmlResponse(html, status);
}

function errorPageResponse(origin, err) {
  if (err instanceof UpstreamError && err.status === 404) {
    return notFoundResponse(origin, {
      title: '그 질문·브랜드·카테고리를 찾지 못했어요',
      message: 'GenRank.com 지수에서 요청한 질문·브랜드·카테고리를 찾지 못했습니다. 주소를 확인하거나 홈에서 다시 골라 보세요.',
      links: [
        { href: '/', label: '영수증 발급기(홈)로 가기' },
        { href: '/c/products-beauty-skincare', label: '스킨케어 카테고리 영수증 보기' },
      ],
    });
  }
  if (err instanceof ApiError) {
    return notFoundResponse(
      origin,
      {
        title: err.status === 404 ? '그 질문·브랜드·카테고리를 찾지 못했어요' : '이 페이지를 열 수 없어요',
        message: err.message || '요청한 페이지를 찾지 못했습니다.',
        links: [{ href: '/', label: '영수증 발급기(홈)로 가기' }],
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
  const html = renderShell({
    title: `데이터를 불러오지 못했어요 | ${SITE_NAME}`,
    description: message,
    canonical: `${origin}/`,
    origin,
    noindex: true,
    body: `<article class="not-found">
      <p class="kicker">${isUpstream ? '일시 오류' : '오류'}</p>
      <h1 class="nf-title">데이터를 불러오지 못했어요</h1>
      <p class="nf-lede">${esc(message)}</p>
      <p class="cta-row"><a class="btn btn-primary" href="/">홈으로 가기</a></p>
    </article>`,
  });
  return htmlResponse(html, isUpstream ? 503 : 500);
}

/* ------------------------------------------------------------------ */
/* 공용 진입점                                                          */
/* ------------------------------------------------------------------ */

async function homeResponse(origin, env) {
  const rec = await getQuestionReceipt(env, HOME_DEFAULT_SLUG);
  const html = renderHomePage({ origin, receipt: rec, gallery: GALLERY, categories: CATEGORY_LINKS, noticeHtml: noticeHtml(rec) });
  return htmlResponse(html);
}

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
    if ((m = /^\/c\/(.+)$/.exec(pathname))) {
      const key = decodeSegment(m[1].split('/').pop());
      if (!key) return notFoundResponse(origin, { title: '카테고리 주소를 읽지 못했어요' });
      return await categoryResponse(origin, env, key);
    }
    if ((m = /^\/b\/(.+)$/.exec(pathname))) {
      const slug = decodeSegment(m[1].split('/').pop());
      if (!slug) return notFoundResponse(origin, { title: '브랜드 주소를 읽지 못했어요' });
      return await brandResponse(origin, env, slug);
    }
    return new Response('Not Found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  } catch (err) {
    if (!(err instanceof ApiError) && !(err instanceof UpstreamError)) {
      console.error('[genrank-six-panel] page error:', err?.message || err);
    }
    return errorPageResponse(origin, err);
  }
}
