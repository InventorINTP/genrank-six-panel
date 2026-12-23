/**
 * AI 편향 영수증 — 영수증 계산 (순수 함수만)
 *
 *  - computeQuestionReceipt(questionResults)   : 질문 하나에 대한 '영수증'
 *  - computeCategoryReceipt({matrix, citations, rankings, prevRankings}) : 카테고리(코너) 영수증
 *  - computeBrandReceipt({overview, matrix, categoryKey}) : 브랜드 등장 영수증
 *
 * 원칙
 *  - 화면의 모든 숫자는 GenRank.com API v2 응답 값이거나, 그 값에서 바로 계산한 비율·합계·정렬입니다.
 *    (비율 = 합계 분의 값, 순위 변동 = 지난주 순위 − 이번 주 순위 등) 화면·README에 계산식을 밝힙니다.
 *  - 영수증 번호·발견 문장은 모든 수치를 넘겨받아 렌더에서 만듭니다(이 파일은 데이터만 만듭니다).
 */

export const GENRANK_SITE_BASE = 'https://www.genrank.com';

export function genrankBrandUrl(slug) {
  return slug ? `${GENRANK_SITE_BASE}/ko-kr/e/${encodeURIComponent(slug)}` : `${GENRANK_SITE_BASE}/ko-kr`;
}

export function genrankCategoryUrl(key) {
  return key ? `${GENRANK_SITE_BASE}/ko-kr/c/${encodeURIComponent(key)}` : `${GENRANK_SITE_BASE}/ko-kr`;
}

export function genrankQuestionUrl(slug) {
  return slug ? `${GENRANK_SITE_BASE}/ko-kr/q/${encodeURIComponent(slug)}` : `${GENRANK_SITE_BASE}/ko-kr`;
}

function toNumber(value, fallback = null) {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function pct(part, total, digits = 1) {
  if (!total || part === null || part === undefined) return null;
  const raw = (part / total) * 100;
  const f = 10 ** digits;
  return Math.round(raw * f) / f;
}

/** FNV-1a 32bit — 영수증 번호의 짧은 코드용 (암호·보안 용도 아님). */
function fnv1a(str) {
  let h = 0x811c9dc5;
  const s = String(str);
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function code4(str) {
  return fnv1a(str).toString(16).toUpperCase().padStart(8, '0').slice(0, 4);
}

export function mmddOf(weekStart) {
  const m = /^\d{4}-(\d{2})-(\d{2})/.exec(String(weekStart || ''));
  return m ? `${m[1]}${m[2]}` : '0000';
}

export function receiptNumber({ weekStart, identity, seed = '' }) {
  return `GR-${mmddOf(weekStart)}-${code4(identity)}-${code4(`${weekStart}|${identity}|${seed}`)}`;
}

export function weekdayKo(isoDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoDate || ''));
  if (!m) return '';
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return ['일', '월', '화', '수', '목', '금', '토'][date.getUTCDay()];
}

export function weekLabel(weekStart) {
  if (!weekStart) return '';
  const wd = weekdayKo(weekStart);
  return wd ? `${weekStart}(${wd})` : String(weekStart);
}

export function addDaysIso(iso, days) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/** GenRank.com 한국어 지수는 매주 일요일 00:00 KST에 새 주차가 시작됩니다. */
export function nextEditionInfo(weekStart, now = new Date()) {
  const next = addDaysIso(weekStart, 7);
  if (!next) return null;
  const [y, mo, d] = next.split('-').map(Number);
  const nextStartMs = Date.UTC(y, mo - 1, d, 0, 0, 0) - 9 * 60 * 60 * 1000;
  const daysLeft = Math.max(0, Math.ceil((nextStartMs - now.getTime()) / 86400000));
  return { iso: next, label: weekLabel(next), daysLeft };
}

/** 서비스가 쓰는 카테고리(코너) — GenRank.com 카테고리 key 그대로. */
export const CATEGORIES = [
  { key: 'products-beauty-skincare', name: '스킨케어', short: '스킨케어' },
  { key: 'products-beauty-cleansing', name: '클렌징', short: '클렌징' },
  { key: 'products-beauty-mens', name: '남성 화장품', short: '남성 화장품' },
];

export function categoryMeta(key) {
  return CATEGORIES.find((c) => c.key === key) || null;
}

export function categoryName(key, fallback = null) {
  return categoryMeta(key)?.name || fallback || key || '카테고리';
}

/* ------------------------------------------------------------------ */
/* 질문 영수증                                                          */
/* ------------------------------------------------------------------ */

function responseCitationDomains(response) {
  const counts = new Map();
  for (const c of response?.citations || []) {
    const domain = String(c?.domain || '').trim();
    if (!domain) continue;
    counts.set(domain, (counts.get(domain) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([domain, count]) => ({ domain, count }))
    .sort((x, y) => y.count - x.count || x.domain.localeCompare(y.domain));
}

/**
 * /questions/{slug}/results 응답 → 질문 영수증 데이터.
 *
 * 화면 숫자
 *  - AI 6곳이 1등으로 꼽은 곳 = 각 응답의 entities[0](그 AI 답변이 가장 앞세운 엔티티)
 *  - 근거 = 각 응답의 citations (같은 도메인 여러 링크는 링크 수로 셈)
 *  - 최근 4주 = cells_4w (질문 1개 × 주 4회, 패널 AI 6곳만 합산)
 */
export function computeQuestionReceipt(raw) {
  const q = raw?.question || {};
  const week = raw?.week_start || raw?.meta?.week_start || null;
  const panelIds = new Set((raw?.models || []).map((m) => m.model_id));
  const modelMeta = new Map((raw?.models || []).map((m) => [m.model_id, m]));
  const weightSum = (raw?.models || []).reduce((acc, m) => acc + (toNumber(m.weight, 0) || 0), 0);

  const models = (raw?.models || [])
    .map((m) => ({
      model_id: m.model_id,
      name: m.name || m.model_id,
      weight: toNumber(m.weight, null),
      weightShare: weightSum > 0 ? Math.round((toNumber(m.weight, 0) / weightSum) * 1000) / 1000 : null,
    }))
    .sort((x, y) => (y.weight ?? -1) - (x.weight ?? -1) || String(x.name).localeCompare(String(y.name), 'ko'));

  const entityBySlug = new Map();
  for (const e of raw?.entities || []) entityBySlug.set(e.id, e);

  const answers = [];
  const voteMap = new Map();
  const domainMap = new Map();
  let citationTotal = 0;

  for (const r of raw?.responses || []) {
    const meta = modelMeta.get(r.model_id);
    const name = meta?.name || r.model_id;
    const ents = Array.isArray(r.entities) ? r.entities : [];
    const top = ents[0] ? { name: ents[0].name, slug: ents[0].slug ?? null } : null;
    const domains = responseCitationDomains(r);
    const citationCount = domains.reduce((acc, d) => acc + d.count, 0);
    citationTotal += citationCount;
    answers.push({
      model_id: r.model_id,
      name,
      status: r.status || 'ok',
      topEntity: top,
      entityCount: ents.length,
      citationCount,
      domainCount: domains.length,
      domains: domains.slice(0, 5),
      topDomain: domains[0] || null,
    });
    if (top) {
      const key = top.slug || top.name;
      if (!voteMap.has(key)) voteMap.set(key, { name: top.name, slug: top.slug ?? null, models: [], modelIds: [], count: 0 });
      const v = voteMap.get(key);
      v.models.push(name);
      v.modelIds.push(r.model_id);
      v.count += 1;
    }
    for (const d of domains) {
      if (!domainMap.has(d.domain)) domainMap.set(d.domain, { domain: d.domain, count: 0, models: [] });
      const row = domainMap.get(d.domain);
      row.count += d.count;
      if (!row.models.includes(name)) row.models.push(name);
    }
  }

  // 모델 순서를 패널(가중치) 순서로 맞춥니다.
  const order = new Map(models.map((m, i) => [m.model_id, i]));
  answers.sort((x, y) => (order.get(x.model_id) ?? 99) - (order.get(y.model_id) ?? 99));

  const firstVotes = [...voteMap.values()].sort((x, y) => y.count - x.count || String(x.name).localeCompare(String(y.name), 'ko'));
  const distinctFirst = firstVotes.length;
  const unanimous = distinctFirst === 1 && answers.some((a) => a.topEntity);

  const domains = [...domainMap.values()].sort((x, y) => y.count - x.count || String(x.domain).localeCompare(String(y.domain)));
  const sharedDomains = domains.filter((d) => d.models.length >= 2);

  // citations가 가장 쏠린 AI (한 도메인에 근거가 몰린 곳)
  const citeSinks = answers
    .filter((a) => a.citationCount > 0 && a.topDomain)
    .map((a) => ({
      model_id: a.model_id,
      modelName: a.name,
      domain: a.topDomain.domain,
      count: a.topDomain.count,
      total: a.citationCount,
      share: pct(a.topDomain.count, a.citationCount, 1),
    }))
    .filter((s) => s.count >= 2 && s.share !== null && s.share >= 50)
    .sort((x, y) => y.share - x.share || y.count - x.count || y.total - x.total);

  // 최근 4주(질문 1개 × 4주) — 패널 AI 6곳만 합산
  const fourCells = raw?.cells_4w?.cells || [];
  const agg = new Map();
  for (const c of fourCells) {
    if (!panelIds.has(c.model_id)) continue;
    if (!agg.has(c.entity_id)) agg.set(c.entity_id, { entity_id: c.entity_id, total: 0, byModel: [], trials: {} });
    const row = agg.get(c.entity_id);
    const m = toNumber(c.mentions, 0);
    row.total += m;
    row.trials[c.model_id] = toNumber(c.trials, null);
    if (m > 0) row.byModel.push({ model_id: c.model_id, name: modelMeta.get(c.model_id)?.name || c.model_id, mentions: m });
  }
  const fourWeekEntities = [...agg.values()]
    .filter((r) => r.total > 0)
    .sort((x, y) => y.total - x.total || String(entityBySlug.get(x.entity_id)?.name || '').localeCompare(String(entityBySlug.get(y.entity_id)?.name || ''), 'ko'))
    .slice(0, 6)
    .map((r) => {
      const e = entityBySlug.get(r.entity_id) || {};
      return {
        id: r.entity_id,
        slug: e.slug ?? null,
        name: e.name || '(이름 없음)',
        total: r.total,
        byModel: models
          .map((m) => ({ name: m.name, model_id: m.model_id, mentions: r.byModel.find((b) => b.model_id === m.model_id)?.mentions || 0 }))
          .filter((b) => b.mentions > 0),
      };
    });
  const fourWeek = {
    from: raw?.cells_4w?.from_week ?? null,
    to: raw?.cells_4w?.to_week ?? week,
    entityCount: agg.size,
    maxPerModel: null,
    entities: fourWeekEntities,
  };
  // 한 AI가 4주 동안 이 질문에 답한 횟수(최대치) — 화면의 "n/4회" 표기용
  const trialsSeen = fourCells.length ? toNumber(fourCells[0].trials, null) : null;
  fourWeek.maxPerModel = trialsSeen;

  const categories = Array.isArray(q.categories) ? q.categories : [];
  const categoryKey = categories[0] || null;

  const seed = [
    answers.map((a) => `${a.model_id}:${a.citationCount}:${a.topEntity?.slug || a.topEntity?.name || ''}`).join(','),
    fourWeekEntities.map((e) => `${e.slug || e.name}:${e.total}`).join(','),
  ].join('|');

  return {
    ok: true,
    type: 'question',
    receiptNo: receiptNumber({ weekStart: week, identity: `q:${q.slug}`, seed }),
    week,
    window: fourWeek.from ? { from_week: fourWeek.from, to_week: fourWeek.to } : null,
    methodology: raw?.methodology_version || raw?.meta?.methodology_version || null,
    question: {
      slug: q.slug || null,
      text: q.text || q.slug || '',
      status: q.status || null,
      intent: q.intent || null,
      categories,
      genrankUrl: genrankQuestionUrl(q.slug),
    },
    category: categoryKey
      ? { key: categoryKey, name: categoryName(categoryKey, raw?.question?.category_name || null), genrankUrl: genrankCategoryUrl(categoryKey), localUrl: `/c/${encodeURIComponent(categoryKey)}` }
      : null,
    models,
    answers,
    firstVotes,
    distinctFirst,
    unanimous,
    citations: {
      total: citationTotal,
      distinctDomains: domains.length,
      domains: domains.slice(0, 8),
      sharedCount: sharedDomains.length,
      shared: sharedDomains.slice(0, 5),
      byModel: answers.map((a) => ({
        model_id: a.model_id,
        name: a.name,
        total: a.citationCount,
        distinctDomains: a.domainCount,
        topDomain: a.topDomain,
      })),
      sinks: citeSinks,
    },
    fourWeek,
    mode: 'live',
    attribution: '출처: GenRank.com',
  };
}

/* ------------------------------------------------------------------ */
/* 카테고리 영수증                                                       */
/* ------------------------------------------------------------------ */

/**
 * 카테고리(코너) 영수증 — 이번 주 카테고리 matrix(최근 4주) + citations(이번 주 1주) + rankings(지난주 대비).
 *
 *  - matrix: AI 서비스 6곳 × 상위 15개 브랜드의 언급 답변 수(trials 20~24)
 *  - citations: 이번 주 그 카테고리 답변이 인용한 도메인·유형 통계
 *  - rankings: 이번 주 순위와 지난주 순위(previous_rank) → 순위 변동·Top 50 입출
 */
export function computeCategoryReceipt({ matrix, citations = null, rankings = null, prevRankings = null }) {
  const cat = matrix?.category || {};
  const meta = matrix?.meta || {};
  const week = meta.week_start || null;
  const rawSurfaces = Array.isArray(matrix?.surfaces) ? matrix.surfaces : [];
  const weightSum = rawSurfaces.reduce((acc, s) => acc + (toNumber(s.weight, 0) || 0), 0);
  const surfaces = rawSurfaces.map((s) => ({
    model_id: s.model_id,
    name: s.name,
    role: s.role ?? 'scored',
    weight: toNumber(s.weight, null),
    weightShare: weightSum > 0 ? Math.round((toNumber(s.weight, 0) / weightSum) * 1000) / 1000 : null,
  }));

  const rawRows = (matrix?.rows || []).filter((r) => r.rank !== null && r.rank !== undefined);
  const totalTrials = rawRows.length && rawRows[0]?.total?.trials ? toNumber(rawRows[0].total.trials, null) : null;
  const rows = rawRows
    .slice()
    .sort((x, y) => x.rank - y.rank)
    .map((r) => {
      const cells = surfaces.map((s) => {
        const cell = (r.cells || []).find((c) => c.model_id === s.model_id);
        return { model_id: s.model_id, name: s.name, mentions: toNumber(cell?.mentions, 0), trials: toNumber(cell?.trials, null) };
      });
      const mentions = toNumber(r.total?.mentions, cells.reduce((acc, c) => acc + c.mentions, 0));
      const trials = toNumber(r.total?.trials, null);
      const favorite = cells.slice().sort((a, b) => b.mentions - a.mentions || String(a.name).localeCompare(String(b.name), 'ko'))[0];
      const zeroOn = cells.filter((c) => c.mentions === 0).map((c) => c.name);
      return {
        rank: r.rank,
        id: r.id,
        slug: r.slug ?? null,
        name: r.name,
        mentions,
        trials,
        share: pct(mentions, trials, 1),
        cells,
        favorite: favorite && favorite.mentions > 0 ? { name: favorite.name, model_id: favorite.model_id, mentions: favorite.mentions, share: pct(favorite.mentions, mentions, 1) } : null,
        zeroOn,
        genrankUrl: genrankBrandUrl(r.slug),
        localUrl: r.slug ? `/b/${encodeURIComponent(r.slug)}` : null,
      };
    });

  // AI 서비스별 1등(가장 많이 부른 브랜드) — 전체 1위가 아닌 곳 = '반전'
  const surfaceChampions = surfaces
    .map((s) => {
      let best = null;
      for (const r of rows) {
        const c = r.cells.find((x) => x.model_id === s.model_id);
        if (!c) continue;
        if (!best || c.mentions > best.mentions) best = { ...c, brand: r };
      }
      if (!best || best.mentions === 0) return null;
      const tied = rows.filter((r) => (r.cells.find((x) => x.model_id === s.model_id)?.mentions || 0) === best.mentions).map((r) => r.name);
      return {
        model_id: s.model_id,
        modelName: s.name,
        weightShare: s.weightShare,
        brandName: best.brand.name,
        brandSlug: best.brand.slug,
        brandRank: best.brand.rank,
        brandUrl: best.brand.genrankUrl,
        brandLocalUrl: best.brand.localUrl,
        mentions: best.mentions,
        trials: best.trials,
        tied,
        upset: best.brand.rank !== 1,
      };
    })
    .filter(Boolean)
    .sort((x, y) => (y.upset ? 1 : 0) - (x.upset ? 1 : 0) || (y.mentions || 0) - (x.mentions || 0));

  // 한 AI에서만 유독 많이 불린 브랜드 (편식) — 최다 AI 비중 ≥ 45% & 전체 8표 이상
  const monoBrands = rows
    .filter((r) => r.mentions >= 8 && r.favorite && r.favorite.share !== null && r.favorite.share >= 45)
    .map((r) => ({
      name: r.name,
      slug: r.slug,
      rank: r.rank,
      total: r.mentions,
      favoriteModel: r.favorite.name,
      favoriteMentions: r.favorite.mentions,
      share: r.favorite.share,
      zeroOn: r.zeroOn,
      brandUrl: r.genrankUrl,
      localUrl: r.localUrl,
    }))
    .sort((x, y) => y.share - x.share || y.total - x.total)
    .slice(0, 4);

  // 이번 주 순위 변동 (rankings: 이번 주 vs previous_rank)
  let movers = null;
  if (rankings?.rankings?.length) {
    const items = rankings.rankings
      .filter((r) => r.previous_rank !== null && r.previous_rank !== undefined)
      .map((r) => ({
        rank: r.rank,
        slug: r.slug ?? null,
        name: r.name,
        previousRank: r.previous_rank,
        delta: r.previous_rank - r.rank, // 양수 = 상승
        genrankUrl: genrankBrandUrl(r.slug),
      }));
    const gainers = items.filter((x) => x.delta > 0).sort((x, y) => y.delta - x.delta || x.rank - y.rank).slice(0, 3);
    const losers = items.filter((x) => x.delta < 0).sort((x, y) => x.delta - y.delta || x.rank - y.rank).slice(0, 3);
    let entrants = [];
    let dropouts = [];
    if (prevRankings?.rankings?.length) {
      const curSlugs = new Set(rankings.rankings.map((r) => r.slug));
      const prevSlugs = new Set(prevRankings.rankings.map((r) => r.slug));
      entrants = rankings.rankings.filter((r) => !prevSlugs.has(r.slug)).map((r) => ({ rank: r.rank, name: r.name, slug: r.slug ?? null, genrankUrl: genrankBrandUrl(r.slug) }));
      dropouts = prevRankings.rankings.filter((r) => !curSlugs.has(r.slug)).map((r) => ({ previousRank: r.rank, name: r.name, slug: r.slug ?? null, genrankUrl: genrankBrandUrl(r.slug) }));
    }
    movers = {
      week: rankings.week_start || week,
      previousWeek: rankings.previous_week || null,
      topN: rankings.rankings.length,
      totalRanked: rankings.total ?? null,
      gainers,
      losers,
      entrants,
      dropouts,
      hasPrevList: Boolean(prevRankings?.rankings?.length),
    };
  }

  // 이번 주 인용 출처 (citations: 카테고리 + 하위 질문, 이번 주 1주)
  let cite = null;
  if (citations?.domains?.length || citations?.answers?.length) {
    const answers = citations.answers || [];
    const answersTotal = answers.reduce((acc, a) => acc + (toNumber(a.answers, 0) || 0), 0);
    const citedTotal = answers.reduce((acc, a) => acc + (toNumber(a.cited_answers, 0) || 0), 0);
    const domains = citations.domains.map((d) => ({
      domain: d.domain,
      type: d.type ?? null,
      responses: toNumber(d.responses, 0),
      questions: toNumber(d.questions, 0),
      models: toNumber(d.models, 0),
      share: pct(toNumber(d.responses, 0), citedTotal, 1),
      byModel: (d.by_model || []).map((m) => ({ model_id: m.model_id, responses: toNumber(m.responses, 0), answers: toNumber(m.answers, null) })),
      urls: (d.urls || []).slice(0, 2).map((u) => ({ url: u.url, title: u.title || u.url, responses: toNumber(u.responses, null) })),
    }));
    const domainResponses = domains.reduce((acc, d) => acc + d.responses, 0);
    const typeTotals = (citations.types || [])
      .map((t) => {
        const byModel = (t.by_model || []).map((m) => ({ model_id: m.model_id, responses: toNumber(m.responses, 0), answers: toNumber(m.answers, null) }));
        return { type: t.type, responses: byModel.reduce((acc, m) => acc + m.responses, 0), byModel };
      })
      .sort((x, y) => y.responses - x.responses);
    const typeResponses = typeTotals.reduce((acc, t) => acc + t.responses, 0);
    const modelMeta = new Map(rawSurfaces.map((s) => [s.model_id, s.name]));
    const byModel = answers.map((a) => {
      const name = modelMeta.get(a.model_id) || a.model_id;
      const topType = typeTotals
        .map((t) => ({ type: t.type, responses: t.byModel.find((m) => m.model_id === a.model_id)?.responses || 0 }))
        .sort((x, y) => y.responses - x.responses)[0];
      const topDomains = domains
        .map((d) => ({ domain: d.domain, responses: d.byModel.find((m) => m.model_id === a.model_id)?.responses || 0 }))
        .filter((x) => x.responses > 0)
        .sort((x, y) => y.responses - x.responses);
      const topDomain = topDomains[0] || null;
      const cited = toNumber(a.cited_answers, null);
      return {
        model_id: a.model_id,
        name,
        answers: toNumber(a.answers, null),
        citedAnswers: cited,
        topType: topType && topType.responses > 0 ? { type: topType.type, responses: topType.responses, share: pct(topType.responses, cited, 1) } : null,
        topDomain: topDomain ? { domain: topDomain.domain, responses: topDomain.responses, share: pct(topDomain.responses, cited, 1) } : null,
      };
    });
    cite = {
      week: citations.week_start || week,
      answersTotal,
      citedTotal,
      domainCount: domains.length,
      domainResponses,
      perAnswer: citedTotal ? Math.round((domainResponses / citedTotal) * 10) / 10 : null,
      domains: domains.slice(0, 10),
      types: typeTotals.map((t) => ({ ...t, share: pct(t.responses, typeResponses, 1) })),
      typeResponses,
      byModel,
    };
  }

  const seed = [
    rows.map((r) => `${r.slug || r.name}:${r.mentions}`).join(','),
    cite ? `${cite.citedTotal}:${cite.domainCount}:${cite.domainResponses}` : '',
    movers ? movers.entrants.length + ':' + movers.dropouts.length : '',
  ].join('|');

  const key = cat.key || null;
  return {
    ok: true,
    type: 'category',
    receiptNo: receiptNumber({ weekStart: week, identity: `c:${key}`, seed }),
    week,
    window: matrix?.window ?? null,
    methodology: meta.methodology_version || null,
    category: {
      key,
      name: cat.name_ko || cat.name_en || categoryName(key),
      nameEn: cat.name_en || null,
      totalRanked: rows.length,
      totalBrands: rankings?.total ?? null,
      genrankUrl: genrankCategoryUrl(key),
      localUrl: key ? `/c/${encodeURIComponent(key)}` : null,
    },
    surfaces,
    totalTrials,
    rows,
    leaders: rows.slice(0, 5),
    surfaceChampions,
    monoBrands,
    movers,
    citations: cite,
    mode: 'live',
    attribution: '출처: GenRank.com',
  };
}

/* ------------------------------------------------------------------ */
/* 브랜드 영수증                                                         */
/* ------------------------------------------------------------------ */

export function computeBrandReceipt({ overview, matrix, categoryKey = null }) {
  const entity = overview?.entity || {};
  const cats = overview?.categories || [];
  const pickKey = categoryKey || cats[0]?.key || matrix?.category?.key || null;
  const catRow = cats.find((c) => c.key === pickKey) || null;
  const cat = matrix?.category || {};
  const week = matrix?.meta?.week_start || overview?.meta?.week_start || null;
  const surfaces = (matrix?.surfaces || []).map((s) => ({ model_id: s.model_id, name: s.name, weight: toNumber(s.weight, null) }));
  const row =
    (matrix?.rows || []).find((r) => r.id === entity.id) || (matrix?.rows || []).find((r) => entity.slug && r.slug === entity.slug) || null;

  const cells = surfaces.map((s) => {
    const c = (row?.cells || []).find((x) => x.model_id === s.model_id);
    return { model_id: s.model_id, name: s.name, mentions: toNumber(c?.mentions, 0), trials: toNumber(c?.trials, null) };
  });
  const mentions = toNumber(row?.total?.mentions, cells.reduce((acc, c) => acc + c.mentions, 0));
  const trials = toNumber(row?.total?.trials, null);
  const zeroOn = cells.filter((c) => c.mentions === 0).map((c) => c.name);

  const trendRaw = (overview?.trend || []).find((t) => t?.category?.key === pickKey) || (overview?.trend || [])[0] || null;
  const points = Array.isArray(trendRaw?.points)
    ? [...trendRaw.points].sort((x, y) => String(x.week_start).localeCompare(String(y.week_start))).map((p) => ({ week_start: p.week_start, rank: toNumber(p.rank, null), total: toNumber(p.total, null) }))
    : [];
  const last = points[points.length - 1] || null;
  const prev = points.length > 1 ? points[points.length - 2] : null;
  const change = last && prev && last.rank !== null && prev.rank !== null ? prev.rank - last.rank : null;

  const sources = (overview?.sources || []).slice(0, 6).map((s) => ({ domain: s.domain, type: s.type ?? null, answers: toNumber(s.answers, null), questions: toNumber(s.questions, null) }));

  const modelNameById = new Map(surfaces.map((s) => [s.model_id, s.name]));
  const questions = (overview?.questions || []).slice(0, 6).map((q) => {
    const models = (q.models || [])
      .filter((m) => modelNameById.has(m.model_id))
      .map((m) => ({ model_id: m.model_id, name: modelNameById.get(m.model_id), trials: toNumber(m.trials, null), mentions: toNumber(m.mentions, 0) }))
      .filter((m) => m.trials && m.trials > 0);
    const rates = models.map((m) => m.mentions / m.trials);
    const spread = rates.length ? Math.round((Math.max(...rates) - Math.min(...rates)) * 100) : null;
    const bestModel = models.slice().sort((a, b) => b.mentions / (b.trials || 1) - a.mentions / (a.trials || 1))[0] || null;
    const worstModel = models.slice().sort((a, b) => a.mentions / (a.trials || 1) - b.mentions / (b.trials || 1))[0] || null;
    return {
      slug: q.slug,
      text: q.text || q.slug,
      inclusionRate: toNumber(q.inclusion_rate_4w, null),
      meanRank: toNumber(q.mean_rank, null),
      models,
      spreadPct: spread,
      bestModel,
      worstModel,
      genrankUrl: genrankQuestionUrl(q.slug),
      localUrl: q.slug ? `/q/${encodeURIComponent(q.slug)}` : null,
    };
  });

  const coMentions = (overview?.co_mentions || []).slice(0, 4).map((c) => ({ name: c.name, slug: c.slug ?? null, answers: toNumber(c.answers, null), genrankUrl: genrankBrandUrl(c.slug), localUrl: c.slug ? `/b/${encodeURIComponent(c.slug)}` : null }));

  const seed = [`${mentions}:${trials}`, cells.map((c) => c.mentions).join(','), points.map((p) => p.rank).join(',')].join('|');

  return {
    ok: true,
    type: 'brand',
    receiptNo: receiptNumber({ weekStart: week, identity: `b:${entity.slug || entity.name}`, seed }),
    week,
    window: matrix?.window ?? null,
    methodology: matrix?.meta?.methodology_version || overview?.meta?.methodology_version || null,
    entity: {
      id: entity.id ?? null,
      slug: entity.slug ?? null,
      name: entity.name || '',
      website: entity.website ?? null,
      genrankUrl: genrankBrandUrl(entity.slug),
    },
    category: {
      key: pickKey,
      name: catRow?.name_ko || cat.name_ko || categoryName(pickKey),
      rank: catRow?.rank ?? row?.rank ?? null,
      total: catRow?.total ?? null,
      genrankUrl: genrankCategoryUrl(pickKey),
      localUrl: pickKey ? `/c/${encodeURIComponent(pickKey)}` : null,
    },
    rank: row?.rank ?? catRow?.rank ?? null,
    mentions,
    trials,
    share: pct(mentions, trials, 1),
    cells,
    favorite: cells.slice().sort((a, b) => b.mentions - a.mentions)[0] || null,
    zeroOn,
    trend: { points, change },
    sources,
    questions,
    coMentions,
    mode: 'live',
    attribution: '출처: GenRank.com',
  };
}
