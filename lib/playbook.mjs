/**
 * AI 진열장 플레이북 — 사각지대(Shelf-Gap)와 역전 우선순위(Flip Priority) 계산
 *
 * 하는 일
 *  - 두 브랜드 비교(battle) 결과에서 '기준 브랜드(도전자)'를 정하고,
 *    AI 서비스 6곳(표면)별 진열장 사각지대와 역전 순서를 계산합니다.
 *  - 한 브랜드의 사각지대 페이지(/b/<slug>)와 카테고리 순위 페이지(/c/<key>)용 계산도 담고 있습니다.
 *
 * 원칙
 *  - 이 파일은 순수 함수만 둡니다(네트워크 호출 없음). Cloudflare Pages Functions와 Node 서버가 같이 씁니다.
 *  - 화면에 나오는 모든 수치는 GenRank.com API 응답(battle·overview·matrix)에 있는 값을 그대로 쓰고,
 *    '필요한 추가 언급 수'처럼 계산으로 나온 값은 계산식을 함께 돌려줍니다. 없는 값을 지어내지 않습니다.
 */

export const GENRANK_SITE_BASE = 'https://www.genrank.com';

export function genrankBrandUrl(slug) {
  return slug ? `${GENRANK_SITE_BASE}/ko-kr/e/${encodeURIComponent(slug)}` : `${GENRANK_SITE_BASE}/ko-kr`;
}

export function genrankCategoryUrl(key) {
  return key ? `${GENRANK_SITE_BASE}/ko-kr/c/${encodeURIComponent(key)}` : `${GENRANK_SITE_BASE}/ko-kr`;
}

/** GenRank.com의 질문 원본 페이지 주소 (예: /ko-kr/q/beauty-skincare-best-general-4) */
export function genrankQuestionUrl(slug) {
  return slug ? `${GENRANK_SITE_BASE}/ko-kr/q/${encodeURIComponent(slug)}` : `${GENRANK_SITE_BASE}/ko-kr`;
}

/** '브랜드·조직·제품' 같은 업종과 무관한 상위 분류는 대표 카테고리에서 뒤로 보냅니다. */
export function isGenericCategory(opt) {
  const key = String(opt?.key || '').toLowerCase();
  const name = String(opt?.name ?? opt?.name_ko ?? opt?.nameEn ?? '').trim();
  if (key === 'products' || key === 'organizations' || key === 'orgs-brands') return true;
  if (key.startsWith('orgs-') || key.startsWith('organizations-')) return true;
  return ['브랜드', '조직', '제품', 'Brands', 'Organizations', 'Products'].includes(name);
}

function toNumber(value, fallback = null) {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/** 가중치 합을 1로 맞춘 비중. 가중치가 없으면 모든 표면을 똑같이 나눕니다. */
function weightShares(surfaces) {
  const weights = surfaces.map((s) => toNumber(s?.weight, null));
  const sum = weights.reduce((acc, w) => acc + (w && w > 0 ? w : 0), 0);
  return weights.map((w) => (sum > 0 ? (w && w > 0 ? w / sum : 0) : surfaces.length ? 1 / surfaces.length : 0));
}

/**
 * 한 브랜드의 카테고리 목록에서 '대표 카테고리'를 고릅니다.
 * 업종과 무관한 상위 분류를 빼고, 그 브랜드가 가장 높은 순위에 오른 카테고리
 * (순위가 같으면 더 구체적인 하위 분류 → 브랜드 수가 적은 쪽)를 고릅니다.
 */
export function pickFlagshipCategory(categories = []) {
  const ranked = categories
    .filter((c) => c && c.rank !== null && c.rank !== undefined)
    .map((c) => ({
      key: c.key,
      name: c.name || c.name_ko || c.name_en || c.key,
      nameEn: c.name_en || null,
      level: c.level ?? null,
      total: c.total ?? null,
      rank: c.rank,
      generic: isGenericCategory({ key: c.key, name: c.name ?? c.name_ko ?? c.name_en, level: c.level }),
    }));
  const meaningful = ranked.filter((c) => !c.generic);
  const pool = meaningful.length ? meaningful : ranked;
  pool.sort(
    (x, y) =>
      x.rank - y.rank ||
      (y.level ?? 0) - (x.level ?? 0) ||
      (x.total ?? Number.MAX_SAFE_INTEGER) - (y.total ?? Number.MAX_SAFE_INTEGER) ||
      String(x.key).localeCompare(String(y.key)),
  );
  return pool[0] || null;
}

/* ------------------------------------------------------------------ */
/* 두 브랜드 비교 → 역전 플레이북                                       */
/* ------------------------------------------------------------------ */

/** 비교 결과에서 기본 '기준 브랜드(도전자)'를 고릅니다: 표심 열세 → 종합 순위가 낮은 쪽 → 점수가 낮은 쪽. */
export function pickDefaultFocus(battle) {
  const tally = battle?.tally || { a: 0, b: 0, tie: 0 };
  if (tally.a < tally.b) return 'a';
  if (tally.b < tally.a) return 'b';
  const rankA = toNumber(battle?.a?.rank, Number.MAX_SAFE_INTEGER);
  const rankB = toNumber(battle?.b?.rank, Number.MAX_SAFE_INTEGER);
  if (rankA !== rankB) return rankA > rankB ? 'a' : 'b';
  const scoreA = toNumber(battle?.a?.score, -Infinity);
  const scoreB = toNumber(battle?.b?.score, -Infinity);
  if (scoreA !== scoreB) return scoreA < scoreB ? 'a' : 'b';
  return 'b';
}

/**
 * battle 결과에서 기준 브랜드(focusSide)의 역전 플레이북을 계산합니다.
 *
 * - flipPriority: 기준 브랜드가 앞서지 못한 표면(뒤짐·동점·둘 다 0)을
 *     ① 필요한 추가 언급 수가 적을수록(뒤짐: 경쟁사−우리+1, 동점·둘 다 0: 1)
 *     ② GenRank.com AI 서비스 가중치 비중이 클수록
 *   먼저 정렬합니다.
 * - blindSpots: 우리 언급 0개, 경쟁사 언급 1개 이상인 '완전 사각지대'.
 * - categoryFlips: 두 브랜드가 함께 순위에 오른 카테고리 중 기준 브랜드가 뒤진 곳의 순위 격차.
 * - citationGap: 경쟁사에는 인용됐는데 기준 브랜드에는 없는 출처(overview sources).
 * - questionFlips: 두 브랜드의 상위 질문(overview questions) 중 같은 질문에서 뒤진 AI 표면.
 */
export function computePlaybook(battle, { focusSide } = {}) {
  const side = focusSide === 'a' || focusSide === 'b' ? focusSide : pickDefaultFocus(battle);
  const other = side === 'a' ? 'b' : 'a';
  const focus = battle?.[side] || {};
  const rival = battle?.[other] || {};
  const rawSurfaces = Array.isArray(battle?.surfaces) ? battle.surfaces : [];
  const shares = weightShares(rawSurfaces);
  const modelNameById = new Map(rawSurfaces.map((s) => [s.model_id, s.name]));

  const rows = rawSurfaces.map((s, i) => {
    const focusMentions = toNumber(side === 'a' ? s.mentionsA : s.mentionsB, 0);
    const rivalMentions = toNumber(side === 'a' ? s.mentionsB : s.mentionsA, 0);
    const trials = toNumber(s.trials, null);
    let status;
    if (focusMentions > rivalMentions) status = 'lead';
    else if (focusMentions < rivalMentions) status = 'trail';
    else status = focusMentions === 0 ? 'open' : 'level';

    const gap = rivalMentions - focusMentions; // 뒤짐일 때 양수
    const margin = focusMentions - rivalMentions; // 우세일 때 양수
    const needed = status === 'lead' ? 0 : status === 'trail' ? gap + 1 : 1;
    const weightShare = Math.round(shares[i] * 1000) / 1000;
    return {
      model_id: s.model_id,
      name: s.name,
      role: s.role ?? 'scored',
      weight: toNumber(s.weight, null),
      weightShare,
      trials,
      focusMentions,
      rivalMentions,
      status, // 'lead' | 'trail' | 'level' | 'open'
      gap,
      margin,
      needed,
      costPercent: trials && trials > 0 ? Math.round((needed / trials) * 1000) / 10 : null,
      blindSpot: focusMentions === 0 && rivalMentions > 0,
    };
  });

  const sortByPriority = (x, y) =>
    x.needed - y.needed ||
    (y.weightShare ?? -1) - (x.weightShare ?? -1) ||
    (x.costPercent ?? 999) - (y.costPercent ?? 999) ||
    String(x.name).localeCompare(String(y.name), 'ko');

  const flipPriority = rows
    .filter((r) => r.status !== 'lead')
    .sort(sortByPriority)
    .map((r, i) => ({ ...r, priority: i + 1 }));

  const defense = rows
    .filter((r) => r.status === 'lead')
    .sort((x, y) => x.margin - y.margin || (y.weightShare ?? -1) - (x.weightShare ?? -1) || String(x.name).localeCompare(String(y.name), 'ko'))
    .map((r, i) => ({ ...r, defenseRank: i + 1 }));

  const blindSpots = rows
    .filter((r) => r.blindSpot)
    .sort((x, y) => y.rivalMentions - x.rivalMentions || (y.weightShare ?? -1) - (x.weightShare ?? -1));

  // 카테고리별 순위 격차 — 두 브랜드가 함께 순위에 오른 카테고리(options)만 씁니다.
  const options = Array.isArray(battle?.category?.options) ? battle.category.options : [];
  const categoryRows = options
    .filter((o) => o && o.rankA !== null && o.rankA !== undefined && o.rankB !== null && o.rankB !== undefined)
    .map((o) => {
      const focusRank = side === 'a' ? o.rankA : o.rankB;
      const rivalRank = side === 'a' ? o.rankB : o.rankA;
      const ahead = focusRank < rivalRank;
      const rankGap = Math.abs(focusRank - rivalRank);
      return {
        key: o.key,
        name: o.name,
        total: o.total ?? null,
        focusRank,
        rivalRank,
        ahead,
        rankGap,
        isCurrent: o.key === battle?.category?.key,
        generic: isGenericCategory(o),
      };
    });
  const categoryFlips = categoryRows
    .filter((c) => !c.ahead)
    .sort((x, y) => x.generic - y.generic || x.rankGap - y.rankGap || (x.total ?? 1e9) - (y.total ?? 1e9));
  const categoryDefense = categoryRows
    .filter((c) => c.ahead)
    .sort((x, y) => x.generic - y.generic || x.rankGap - y.rankGap || (x.total ?? 1e9) - (y.total ?? 1e9));

  // 인용 출처 격차 (overview sources: domain, answers)
  const focusSources = Array.isArray(focus.sources) ? focus.sources : [];
  const rivalSources = Array.isArray(rival.sources) ? rival.sources : [];
  const focusDomainSet = new Set(focusSources.map((s) => s.domain));
  const rivalDomainSet = new Set(rivalSources.map((s) => s.domain));
  const byAnswers = (x, y) => toNumber(y.answers, 0) - toNumber(x.answers, 0) || String(x.domain).localeCompare(String(y.domain));
  const hostOf = (url) => {
    const s = String(url || '').trim();
    if (!s) return null;
    try {
      return new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`).hostname.replace(/^www\./i, '').toLowerCase();
    } catch {
      return null;
    }
  };
  const isOwnHost = (domain, website) => {
    const host = hostOf(website);
    if (!host || !domain) return false;
    const d = String(domain).toLowerCase();
    return d === host || d.endsWith(`.${host}`);
  };
  const rivalOnlySources = rivalSources.filter((s) => !focusDomainSet.has(s.domain)).sort(byAnswers);
  const focusOnlySources = focusSources.filter((s) => !rivalDomainSet.has(s.domain)).sort(byAnswers);
  const sharedSources = focusSources
    .filter((s) => rivalDomainSet.has(s.domain))
    .map((s) => {
      const match = rivalSources.find((r) => r.domain === s.domain);
      return {
        domain: s.domain,
        focusAnswers: toNumber(s.answers, null),
        rivalAnswers: toNumber(match?.answers, null),
      };
    })
    .sort(byAnswers);

  // 동반 언급: '상위 3개' 목록끼리만 비교합니다(overview에서 받은 상위 목록 기준).
  const focusCo = Array.isArray(focus.coMentions?.top) ? focus.coMentions.top : [];
  const rivalCo = Array.isArray(rival.coMentions?.top) ? rival.coMentions.top : [];
  const focusCoNames = new Set(focusCo.map((x) => x.name));
  // 경쟁사 목록에 기준 브랜드 자신이 들어 있는 경우는 뺍니다.
  const rivalCoOnly = rivalCo
    .filter((x) => x.name !== focus.name && !(x.slug && focus.slug && x.slug === focus.slug) && !focusCoNames.has(x.name))
    .slice(0, 4);

  // 질문별 격차 — 두 브랜드 모두에 들어 있는 같은 질문(slug)만 비교합니다.
  const focusQuestions = Array.isArray(focus.questions) ? focus.questions : [];
  const rivalQuestions = Array.isArray(rival.questions) ? rival.questions : [];
  const rivalQuestionBySlug = new Map(rivalQuestions.map((q) => [q.slug, q]));
  const questionFlips = [];
  for (const q of focusQuestions) {
    const rq = rivalQuestionBySlug.get(q.slug);
    if (!rq) continue;
    const rModels = new Map((rq.models || []).map((m) => [m.model_id, m]));
    const behind = [];
    for (const m of q.models || []) {
      if (!modelNameById.has(m.model_id)) continue; // 이 화면이 다루는 AI 서비스 표면(6곳)만
      const rm = rModels.get(m.model_id);
      if (!rm) continue;
      const fM = toNumber(m.mentions, 0);
      const rM = toNumber(rm.mentions, 0);
      if (fM < rM) {
        behind.push({
          model_id: m.model_id,
          name: modelNameById.get(m.model_id) || m.model_id,
          focusMentions: fM,
          rivalMentions: rM,
          gap: rM - fM,
          needed: rM - fM + 1,
          trials: toNumber(m.trials, toNumber(rm.trials, null)),
        });
      }
    }
    if (behind.length) {
      behind.sort((x, y) => x.needed - y.needed || String(x.name).localeCompare(String(y.name), 'ko'));
      questionFlips.push({
        slug: q.slug,
        text: q.text || q.slug,
        focusInclusion: toNumber(q.inclusionRate, null),
        rivalInclusion: toNumber(rq.inclusionRate, null),
        behind,
      });
    }
  }
  questionFlips.sort(
    (x, y) =>
      y.behind.length - x.behind.length ||
      x.behind[0].needed - y.behind[0].needed ||
      String(x.text).localeCompare(String(y.text), 'ko'),
  );

  return {
    focusSide: side,
    focusName: focus.name || side.toUpperCase(),
    rivalName: rival.name || other.toUpperCase(),
    focus: {
      side,
      name: focus.name || '',
      slug: focus.slug ?? null,
      rank: toNumber(focus.rank, null),
      total: toNumber(focus.total, null),
      score: toNumber(focus.score, null),
      mentions4w: toNumber(focus.mentions4w, null),
      trendChange: toNumber(focus.trend?.change, null),
      genrankUrl: focus.genrankUrl || genrankBrandUrl(focus.slug),
    },
    rival: {
      side: other,
      name: rival.name || '',
      slug: rival.slug ?? null,
      rank: toNumber(rival.rank, null),
      total: toNumber(rival.total, null),
      score: toNumber(rival.score, null),
      mentions4w: toNumber(rival.mentions4w, null),
      trendChange: toNumber(rival.trend?.change, null),
      genrankUrl: rival.genrankUrl || genrankBrandUrl(rival.slug),
    },
    tally: battle?.tally || { a: 0, b: 0, tie: 0 },
    winner: battle?.winner || 'tie',
    focusAhead: battle?.winner === side,
    categoryKey: battle?.category?.key ?? null,
    categoryName: battle?.category?.name ?? null,
    categoryUrl: battle?.meta?.categoryUrl || genrankCategoryUrl(battle?.category?.key),
    surfaces: rows,
    flipPriority,
    defense,
    blindSpots,
    counts: {
      total: rows.length,
      lead: rows.filter((r) => r.status === 'lead').length,
      trail: rows.filter((r) => r.status === 'trail').length,
      level: rows.filter((r) => r.status === 'level').length,
      open: rows.filter((r) => r.status === 'open').length,
      blind: blindSpots.length,
    },
    categoryRows,
    categoryFlips,
    categoryDefense,
    flagshipCategory: options[0]
      ? { key: options[0].key, name: options[0].name, total: options[0].total ?? null }
      : null,
    citationGap: {
      rivalOnly: rivalOnlySources.map((s) => ({
        domain: s.domain,
        answers: toNumber(s.answers, null),
        type: s.type ?? null,
        ownSite: isOwnHost(s.domain, rival.website),
      })),
      focusOnly: focusOnlySources.map((s) => ({
        domain: s.domain,
        answers: toNumber(s.answers, null),
        type: s.type ?? null,
        ownSite: isOwnHost(s.domain, focus.website),
      })),
      shared: sharedSources,
    },
    coMentionGap: { rivalOnly: rivalCoOnly },
    questionFlips: questionFlips.slice(0, 5),
    weekStart: battle?.meta?.week_start ?? null,
    methodology: battle?.meta?.methodology_version ?? null,
    window: battle?.meta?.window ?? null,
    mode: battle?.mode ?? 'live',
    attribution: battle?.meta?.attribution || '출처: GenRank.com',
  };
}

/** battle에 양쪽 기준의 플레이북을 붙입니다. 기본은 pickDefaultFocus 쪽. */
export function attachPlaybooks(battle) {
  if (!battle || typeof battle !== 'object') return battle;
  const a = computePlaybook(battle, { focusSide: 'a' });
  const b = computePlaybook(battle, { focusSide: 'b' });
  const defaultFocus = pickDefaultFocus(battle);
  battle.defaultFocus = defaultFocus;
  battle.playbooks = { a, b };
  battle.playbook = battle.playbooks[defaultFocus];
  return battle;
}

/* ------------------------------------------------------------------ */
/* 한 브랜드 → 사각지대 페이지 데이터                                  */
/* ------------------------------------------------------------------ */

const STATUS_RANK = { blind: 0, trail: 1, open: 2, lead: 3 };

export function computeBrandGap({ overview, matrix, categoryKey, mode = 'live' }) {
  const entity = overview?.entity || {};
  const meta = overview?.meta || {};
  const matrixMeta = matrix?.meta || {};
  const categories = (overview?.categories || []).map((c) => ({
    key: c.key,
    name: c.name_ko || c.name_en || c.key,
    nameEn: c.name_en || null,
    level: c.level ?? null,
    total: toNumber(c.total, null),
    rank: toNumber(c.rank, null),
    score: toNumber(c.score, null),
    mentions4w: toNumber(c.mentions_4w, null),
    questions: toNumber(c.questions, null),
    generic: isGenericCategory({ key: c.key, name: c.name_ko || c.name_en || c.key, level: c.level }),
    genrankUrl: genrankCategoryUrl(c.key),
    localUrl: `/c/${encodeURIComponent(c.key)}`,
  }));
  const flagship = pickFlagshipCategory(categories);
  const cat =
    categories.find((c) => c.key === categoryKey) ||
    flagship ||
    categories.find((c) => c.key === matrix?.category?.key) || {
      key: matrix?.category?.key || null,
      name: matrix?.category?.name_ko || matrix?.category?.name_en || null,
      rank: null,
      total: null,
      score: null,
    };
  const matrixCategory = matrix?.category || {};
  const catKey = cat.key || matrixCategory.key || null;
  const catName = cat.name || matrixCategory.name_ko || matrixCategory.name_en || catKey || '카테고리';

  const rawSurfaces = Array.isArray(matrix?.surfaces) ? matrix.surfaces : [];
  const shares = weightShares(rawSurfaces);
  const modelNameById = new Map(rawSurfaces.map((s) => [s.model_id, s.name]));
  const rows = Array.isArray(matrix?.rows) ? matrix.rows : [];
  const brandRow =
    rows.find((r) => r.id === entity.id) || rows.find((r) => entity.slug && r.slug === entity.slug) || null;
  const others = rows
    .filter((r) => r !== brandRow && r.rank !== null && r.rank !== undefined)
    .sort((x, y) => x.rank - y.rank);
  const aboveRow = brandRow && brandRow.rank != null ? [...others].filter((r) => r.rank < brandRow.rank).sort((x, y) => y.rank - x.rank)[0] || null : null;

  const surfaces = rawSurfaces.map((s, i) => {
    const brandCell = (brandRow?.cells || []).find((c) => c.model_id === s.model_id);
    const brandMentions = toNumber(brandCell?.mentions, 0);
    const trials = toNumber(brandCell?.trials, null);
    let bestOther = null;
    for (const r of others) {
      const cell = (r.cells || []).find((c) => c.model_id === s.model_id);
      const mentions = toNumber(cell?.mentions, 0);
      if (!bestOther || mentions > bestOther.mentions) {
        bestOther = { name: r.name, slug: r.slug ?? null, rank: r.rank ?? null, mentions };
      }
    }
    let status;
    if (brandMentions === 0 && (!bestOther || bestOther.mentions === 0)) status = 'open';
    else if (brandMentions === 0) status = 'blind';
    else if (bestOther && brandMentions < bestOther.mentions) status = 'trail';
    else if (bestOther && brandMentions === bestOther.mentions) status = 'level'; // 공동 선두
    else status = 'lead';
    const gap = bestOther ? Math.max(0, bestOther.mentions - brandMentions) : 0;
    const margin = bestOther ? Math.max(0, brandMentions - bestOther.mentions) : brandMentions;
    const needed = status === 'lead' ? 0 : status === 'open' || status === 'level' ? 1 : gap + 1;
    return {
      model_id: s.model_id,
      name: s.name,
      role: s.role ?? 'scored',
      weight: toNumber(s.weight, null),
      weightShare: Math.round(shares[i] * 1000) / 1000,
      trials,
      brandMentions,
      bestOther,
      gap,
      margin,
      needed,
      status,
      blindSpot: status === 'blind',
      costPercent: trials && trials > 0 ? Math.round((needed / trials) * 1000) / 10 : null,
    };
  });

  const flipPriority = surfaces
    .filter((s) => s.status !== 'lead')
    .sort(
      (x, y) =>
        x.needed - y.needed ||
        (y.weightShare ?? -1) - (x.weightShare ?? -1) ||
        (x.costPercent ?? 999) - (y.costPercent ?? 999) ||
        String(x.name).localeCompare(String(y.name), 'ko'),
    )
    .map((s, i) => ({ ...s, priority: i + 1 }));
  const defense = surfaces
    .filter((s) => s.status === 'lead')
    .sort((x, y) => x.margin - y.margin || (y.weightShare ?? -1) - (x.weightShare ?? -1))
    .map((s, i) => ({ ...s, defenseRank: i + 1 }));
  const blindSpots = surfaces
    .filter((s) => s.blindSpot)
    .sort((a, b) => (b.bestOther?.mentions ?? 0) - (a.bestOther?.mentions ?? 0) || (b.weightShare ?? 0) - (a.weightShare ?? 0));

  // 4주 추이(대표 카테고리)
  const trendRaw = (overview?.trend || []).find((t) => t?.category?.key === catKey) || null;
  const trendPoints = Array.isArray(trendRaw?.points)
    ? [...trendRaw.points]
        .sort((x, y) => String(x.week_start).localeCompare(String(y.week_start)))
        .map((p) => ({ week_start: p.week_start, rank: toNumber(p.rank, null), total: toNumber(p.total, null) }))
    : [];
  const lastPoint = trendPoints[trendPoints.length - 1] || null;
  const prevPoint = trendPoints.length > 1 ? trendPoints[trendPoints.length - 2] : null;
  const trendChange = lastPoint && prevPoint ? toNumber(prevPoint.rank, null) !== null && lastPoint.rank !== null ? prevPoint.rank - lastPoint.rank : null : null;

  // 질문별 사각지대 (overview의 상위 질문 최대 10개) — 이 화면이 다루는 AI 서비스 표면(6곳)만
  const questions = (overview?.questions || []).map((q) => {
    const models = (q.models || [])
      .filter((m) => modelNameById.has(m.model_id))
      .map((m) => ({
        model_id: m.model_id,
        name: modelNameById.get(m.model_id) || m.model_id,
        trials: toNumber(m.trials, null),
        mentions: toNumber(m.mentions, 0),
      }));
    return {
      slug: q.slug,
      text: q.text || q.slug,
      inclusionRate: toNumber(q.inclusion_rate_4w, null),
      meanRank: toNumber(q.mean_rank, null),
      models,
      missingModels: models.filter((m) => m.mentions === 0 && (m.trials === null || m.trials > 0)),
    };
  });
  const questionGaps = questions
    .filter((q) => q.missingModels.length > 0 && q.models.length > 0)
    .sort((x, y) => y.missingModels.length - x.missingModels.length || (toNumber(x.inclusionRate, 1) - toNumber(y.inclusionRate, 1)))
    .slice(0, 6);

  const ownHost = (() => {
    const s = String(entity.website || '').trim();
    if (!s) return null;
    try {
      return new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`).hostname.replace(/^www\./i, '').toLowerCase();
    } catch {
      return null;
    }
  })();
  const sources = (overview?.sources || []).slice(0, 6).map((s) => ({
    domain: s.domain,
    type: s.type ?? null,
    answers: toNumber(s.answers, null),
    questions: toNumber(s.questions, null),
    ownSite: Boolean(ownHost && s.domain && (s.domain.toLowerCase() === ownHost || s.domain.toLowerCase().endsWith(`.${ownHost}`))),
  }));
  const coMentions = (overview?.co_mentions || []).slice(0, 6).map((c) => ({
    id: c.id ?? null,
    slug: c.slug ?? null,
    name: c.name,
    answers: toNumber(c.answers, null),
    questions: toNumber(c.questions, null),
    surfaces: toNumber(c.surfaces, null),
    vsUrl: c.slug && entity.slug ? `/vs/${encodeURIComponent(entity.slug)}-vs-${encodeURIComponent(c.slug)}` : null,
  }));

  return {
    ok: true,
    mode,
    entity: {
      id: entity.id ?? null,
      slug: entity.slug ?? null,
      name: entity.name || '',
      type: entity.type ?? null,
      website: entity.website ?? null,
      genrankUrl: genrankBrandUrl(entity.slug),
      scoreSummary: entity.score_summary || null,
    },
    category: {
      key: catKey,
      name: catName,
      nameEn: cat.nameEn || matrixCategory.name_en || null,
      rank: toNumber(brandRow?.rank ?? cat.rank ?? null, null),
      total: toNumber(cat.total ?? matrixCategory.total ?? null, null),
      score: toNumber(cat.score, null),
      mentions4w: toNumber(cat.mentions4w, null),
      questions: toNumber(cat.questions, null),
      isFlagship: Boolean(flagship && flagship.key === catKey),
      genrankUrl: genrankCategoryUrl(catKey),
      localUrl: catKey ? `/c/${encodeURIComponent(catKey)}` : null,
      selectedBy: categoryKey ? 'request' : 'flagship',
    },
    flagship,
    categories,
    surfaces,
    flipPriority,
    defense,
    blindSpots,
    counts: {
      total: surfaces.length,
      lead: surfaces.filter((s) => s.status === 'lead').length,
      trail: surfaces.filter((s) => s.status === 'trail').length,
      open: surfaces.filter((s) => s.status === 'open').length,
      blind: blindSpots.length,
    },
    above: aboveRow
      ? {
          name: aboveRow.name,
          slug: aboveRow.slug ?? null,
          rank: aboveRow.rank,
          mentions: toNumber(aboveRow.total?.mentions, null),
          rankGap: brandRow.rank - aboveRow.rank,
          mentionGap:
            toNumber(aboveRow.total?.mentions, null) !== null && toNumber(brandRow.total?.mentions, null) !== null
              ? Math.max(0, aboveRow.total.mentions - brandRow.total.mentions)
              : null,
        }
      : null,
    leaderboard: [...rows]
      .filter((r) => r.rank !== null && r.rank !== undefined)
      .sort((x, y) => x.rank - y.rank)
      .slice(0, 5)
      .map((r) => ({
        rank: r.rank,
        name: r.name,
        slug: r.slug ?? null,
        mentions: toNumber(r.total?.mentions, null),
        trials: toNumber(r.total?.trials, null),
        isThis: r === brandRow,
      })),
    trend: { points: trendPoints, change: trendChange, categoryKey: catKey },
    questions: questionGaps,
    questionCount: questions.length,
    sources,
    coMentions,
    meta: {
      week_start: matrixMeta.week_start ?? meta.week_start ?? null,
      methodology_version: matrixMeta.methodology_version ?? meta.methodology_version ?? null,
      window: matrix?.window ?? null,
      attribution: '출처: GenRank.com',
      categoryUrl: genrankCategoryUrl(catKey),
    },
  };
}

/* ------------------------------------------------------------------ */
/* 카테고리 → 진열장 사각지대 순위 페이지 데이터                        */
/* ------------------------------------------------------------------ */

export function computeCategoryGap({ matrix, mode = 'live' }) {
  const meta = matrix?.meta || {};
  const category = matrix?.category || {};
  const rawSurfaces = Array.isArray(matrix?.surfaces) ? matrix.surfaces : [];
  const shares = weightShares(rawSurfaces);
  const surfaces = rawSurfaces.map((s, i) => ({
    model_id: s.model_id,
    name: s.name,
    role: s.role ?? 'scored',
    weight: toNumber(s.weight, null),
    weightShare: Math.round(shares[i] * 1000) / 1000,
  }));
  const modelNameById = new Map(surfaces.map((s) => [s.model_id, s.name]));

  const rows = (matrix?.rows || [])
    .filter((r) => r.rank !== null && r.rank !== undefined)
    .sort((x, y) => x.rank - y.rank)
    .map((r) => {
      const cells = surfaces.map((s) => {
        const cell = (r.cells || []).find((c) => c.model_id === s.model_id);
        return {
          model_id: s.model_id,
          name: s.name,
          mentions: toNumber(cell?.mentions, 0),
          trials: toNumber(cell?.trials, null),
        };
      });
      const totalMentions = toNumber(r.total?.mentions, cells.reduce((acc, c) => acc + c.mentions, 0));
      const totalTrials = toNumber(r.total?.trials, null);
      const absent = cells.filter((c) => c.mentions === 0).map((c) => ({ model_id: c.model_id, name: c.name }));
      return {
        rank: r.rank,
        id: r.id,
        slug: r.slug ?? null,
        name: r.name,
        cells,
        totalMentions,
        totalTrials,
        absent,
        presentCount: surfaces.length - absent.length,
        localUrl: r.slug ? `/b/${encodeURIComponent(r.slug)}` : null,
        genrankUrl: genrankBrandUrl(r.slug),
      };
    });

  // 표면별 포화도: 상위 브랜드 중 몇 곳이 이 표면에서 언급됐는지 (적을수록 비어 있는 진열대)
  const surfaceStats = surfaces
    .map((s) => {
      const mentionsList = rows.map((r) => r.cells.find((c) => c.model_id === s.model_id)?.mentions ?? 0);
      const presentBrands = mentionsList.filter((m) => m > 0).length;
      const total = mentionsList.reduce((acc, m) => acc + m, 0);
      let leader = null;
      rows.forEach((r) => {
        const m = r.cells.find((c) => c.model_id === s.model_id)?.mentions ?? 0;
        if (!leader || m > leader.mentions) leader = { name: r.name, slug: r.slug ?? null, rank: r.rank, mentions: m };
      });
      return {
        model_id: s.model_id,
        name: s.name,
        weightShare: s.weightShare,
        presentBrands,
        absentBrands: rows.length - presentBrands,
        avgMentions: rows.length ? Math.round((total / rows.length) * 10) / 10 : 0,
        leader: leader && leader.mentions > 0 ? leader : null,
      };
    })
    .sort((a, b) => a.presentBrands - b.presentBrands || (b.weightShare ?? 0) - (a.weightShare ?? 0) || String(a.name).localeCompare(String(b.name), 'ko'));

  const surfaceLeaderMentions = new Map(surfaceStats.map((s) => [s.model_id, s.leader?.mentions ?? 0]));
  rows.forEach((row, i) => {
    const above = i > 0 ? rows[i - 1] : null;
    row.gapToAboveMentions = above ? Math.max(0, above.totalMentions - row.totalMentions) : null;
    row.justAbove = above ? { rank: above.rank, name: above.name, totalMentions: above.totalMentions } : null;
    row.surfaceGaps = row.cells
      .map((c) => ({
        model_id: c.model_id,
        name: c.name,
        mentions: c.mentions,
        leaderMentions: surfaceLeaderMentions.get(c.model_id) ?? c.mentions,
        gap: Math.max(0, (surfaceLeaderMentions.get(c.model_id) ?? c.mentions) - c.mentions),
      }))
      .filter((g) => g.gap > 0)
      .sort((a, b) => b.gap - a.gap || b.leaderMentions - a.leaderMentions)
      .slice(0, 3);
    row.biggestGap = row.surfaceGaps[0] || null;
  });

  const categoryKey = category.key || null;
  return {
    ok: true,
    mode,
    category: {
      key: categoryKey,
      name: category.name_ko || category.name_en || categoryKey || '카테고리',
      nameEn: category.name_en || null,
      level: category.level ?? null,
      geoMode: category.geo_mode ?? null,
      genrankUrl: genrankCategoryUrl(categoryKey),
    },
    surfaces,
    surfaceStats,
    rows,
    meta: {
      week_start: meta.week_start ?? null,
      methodology_version: meta.methodology_version ?? null,
      generated_at: meta.generated_at ?? null,
      measured_at: meta.measured_at ?? null,
      window: matrix?.window ?? null,
      attribution: '출처: GenRank.com',
    },
  };
}
