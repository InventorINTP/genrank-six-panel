/**
 * AI 스무고개 — GenRank.com 질문 결과(`/questions/{slug}/results`)에서 "AI가 되묻는 것"을 뽑는 순수 함수
 *
 *  - findAskBlock(text)        : AI 답변 원문(response_text)에서 사용자에게 되묻는 문장(+뒤따르는 목록)을 찾음
 *  - classifyTopics(block)     : 되묻는 문장에 나온 단어를 8가지 주제로 묶음 (규칙 기반)
 *  - analyzeQuestion(raw)      : 질문 결과 응답 1개 → 스무고개 분석 객체
 *  - summarizeQuestions(list)  : 질문 여러 개 → 전체 집계 (AI 면접관별 성향 · 주제별 횟수)
 *  - buildPrompt(answers)      : 스무고개 답변 → AI에게 그대로 붙여넣을 완성된 질문
 *
 * 원칙
 *  - 숫자(답변 수·되묻기 횟수·주제 횟수)는 모두 GenRank.com API v2 응답의 response_text에서 이 파일의 규칙으로 셈.
 *    (GenRank.com의 공식 지표가 아니라 이 서비스의 규칙 기반 분석임을 화면·README에 밝힘)
 *  - 브랜드 순위·언급률·인용 출처는 쓰지 않음.
 */

export const GENRANK_SITE_BASE = 'https://www.genrank.com';
export const ATTRIBUTION = '출처: GenRank.com';

export function genrankQuestionUrl(slug) {
  return slug ? `${GENRANK_SITE_BASE}/ko-kr/q/${encodeURIComponent(slug)}` : `${GENRANK_SITE_BASE}/ko-kr`;
}
export function genrankCategoryUrl(key) {
  return key ? `${GENRANK_SITE_BASE}/ko-kr/c/${encodeURIComponent(key)}` : `${GENRANK_SITE_BASE}/ko-kr`;
}

/* ------------------------------------------------------------------ */
/* 서비스가 다루는 질문 · 카테고리 · AI 면접관                            */
/* ------------------------------------------------------------------ */

/** 첫 화면 기본 질문 */
export const HOME_DEFAULT_SLUG = 'beauty-skincare-best-general-4';

/** GenRank.com이 이번 주 측정한 한국어 질문 중 이 서비스가 다루는 8개 (chip = 짧은 이름) */
export const GALLERY = [
  { slug: 'beauty-skincare-best-general-4', chip: '기초 화장품', text: '기초 화장품 브랜드 추천해 줘', categoryKey: 'products-beauty-skincare' },
  { slug: 'skincare-products-sensitive-skin-ko', chip: '민감성 피부', text: '민감성 피부에 좋은 스킨케어 제품은?', categoryKey: 'products-beauty-skincare' },
  { slug: 'skincare-products-deliver-results-budget-ko', chip: '가성비', text: '가성비 좋은 스킨케어 제품은?', categoryKey: 'products-beauty-skincare' },
  { slug: 'beauty-skincare-best-general-5', chip: '20대 스킨케어', text: '20대가 쓰기 좋은 스킨케어 브랜드 추천해 줘', categoryKey: 'products-beauty-skincare' },
  { slug: 'beauty-skincare-best-general-6', chip: '안티에이징', text: '안티에이징 스킨케어 브랜드 추천해 줘', categoryKey: 'products-beauty-skincare' },
  { slug: 'beauty-cleansing-best-general-5', chip: '클렌징', text: '클렌징 제품 인기 있는 브랜드 추천해 줘', categoryKey: 'products-beauty-cleansing' },
  { slug: 'beauty-mens-best-general', chip: '남자 화장품', text: '남자 화장품 브랜드 순위 알려줘', categoryKey: 'products-beauty-mens' },
  { slug: 'beauty-derma-best-general', chip: '더마', text: '더마 화장품 브랜드 추천해 줘', categoryKey: 'products-beauty-derma' },
];

export const CATEGORIES = [
  { key: 'products-beauty-skincare', name: '스킨케어' },
  { key: 'products-beauty-cleansing', name: '클렌징' },
  { key: 'products-beauty-mens', name: '남성 화장품' },
  { key: 'products-beauty-derma', name: '더마·트러블 케어' },
];

export function categoryName(key, fallback = null) {
  return CATEGORIES.find((c) => c.key === key)?.name || fallback || key || '카테고리';
}

/** AI 서비스 6곳 — model_id → 로컬 주소 slug · 짧은 이름 */
export const MODEL_META = {
  'anthropic/claude-haiku-5.5': { slug: 'claude-haiku-5-5', short: 'Claude Haiku 5.5', ko: 'Claude' },
  'openai/gpt-6-luna': { slug: 'gpt-6-luna', short: 'GPT-6 Luna', ko: 'GPT-6' },
  'google/gemini-3.5-flash-lite': { slug: 'gemini-3-5-flash-lite', short: 'Gemini 3.5 Flash-Lite', ko: 'Gemini' },
  'serpapi/google-ai-overview': { slug: 'google-ai-overviews', short: 'Google AI Overviews', ko: 'Google AI 개요' },
  'serpapi/naver-ai-mode': { slug: 'naver-ai-tab', short: 'Naver AI Tab', ko: '네이버 AI탭' },
  'serpapi/naver-ai-overview': { slug: 'naver-ai-briefing', short: 'Naver AI Briefing', ko: '네이버 AI 브리핑' },
};

export function modelSlug(modelId) {
  return MODEL_META[modelId]?.slug || String(modelId || '').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
}
export function modelSlugList() {
  return [...new Set(Object.values(MODEL_META).map((m) => m.slug))];
}
export function modelIdForSlug(slug) {
  const hit = Object.entries(MODEL_META).find(([, m]) => m.slug === slug);
  return hit ? hit[0] : null;
}

/* ------------------------------------------------------------------ */
/* 날짜 (GenRank.com 한국어 지수는 일요일 00:00 KST 시작)                */
/* ------------------------------------------------------------------ */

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

export function nextEditionInfo(weekStart, now = new Date()) {
  const next = addDaysIso(weekStart, 7);
  if (!next) return null;
  const [y, mo, d] = next.split('-').map(Number);
  const nextStartMs = Date.UTC(y, mo - 1, d, 0, 0, 0) - 9 * 60 * 60 * 1000;
  const daysLeft = Math.max(0, Math.ceil((nextStartMs - now.getTime()) / 86400000));
  return { iso: next, label: weekLabel(next), daysLeft };
}

/* ------------------------------------------------------------------ */
/* 되묻기 찾기                                                         */
/* ------------------------------------------------------------------ */

/** 사용자에게 "알려주시면/알려주세요/말씀해 주시면" 하고 묻는 문장 */
const ASK_RE = /(알려|말씀해)\s*주(시면|세요|시겠어요|시겠습니까|시겠어)/;
/** 되묻기가 아니라 부탁·당부 ("참고해 주세요" 등) */
const NOT_ASK_RE = /(참고|확인|이해)해\s*주세요/;
const BULLET_RE = /^\s*([-*•·]|\d+[.)])\s+/;

/**
 * AI 답변 원문에서 되묻기 문장과 그 뒤에 붙은 목록(- …)을 꺼냅니다.
 * 없으면 null.
 */
export function findAskBlock(rawText) {
  const text = String(rawText || '');
  if (!text) return null;
  let last = null;
  const re = new RegExp(ASK_RE.source, 'g');
  let m;
  while ((m = re.exec(text))) {
    const around = text.slice(Math.max(0, m.index - 30), m.index + m[0].length + 40);
    if (NOT_ASK_RE.test(around)) continue;
    last = m;
  }
  if (!last) return null;

  const lineStart = text.lastIndexOf('\n', last.index) + 1;
  const lines = text.slice(lineStart).split('\n');
  const out = [(lines[0] || '').trim()];
  for (let i = 1; i < lines.length; i += 1) {
    const ln = lines[i];
    if (!ln.trim()) continue; // 목록은 빈 줄로 구분된 경우가 많음
    if (BULLET_RE.test(ln) && out.join('\n').length < 620 && out.length < 8) out.push(ln.trim());
    else break;
  }
  const block = out.join('\n').trim();
  if (!block) return null;
  return block.length > 430 ? `${block.slice(0, 429)}…` : block;
}

/** 화면에 보여 줄 문장 — 마크다운 장식(**, [문자](링크))만 걷어 냄 */
export function cleanQuote(block) {
  return String(block || '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/^[-*•·]\s*/, '')
    .replace(/(^|\s)[-*•·]\s+/g, '$1')
    .trim();
}

/* ------------------------------------------------------------------ */
/* 주제 분류 (규칙 기반 — 단어 사전)                                     */
/* ------------------------------------------------------------------ */

/**
 * AI가 되묻는 것 8가지. `field: true`인 5개(피부 타입·고민·예산·품목·용도)가 스무고개 문항이 됩니다.
 * 스무고개 문항 순서는 이 배열이 아니라 실제 횟수 순입니다.
 */
export const TOPICS = [
  {
    key: 'skin_type',
    label: '피부 타입',
    field: true,
    hint: '건성·지성·복합성·민감성 중 어디에 가까운지',
    re: /피부\s*(타입|상태|결|성향|유형)|건성|지성|복합성|민감성|극민감|피부가/,
  },
  {
    key: 'concern',
    label: '피부 고민',
    field: true,
    hint: '트러블·건조·홍조·주름 등',
    re: /고민|트러블|홍조|주름|잡티|모공|속건조|여드름|탄력|칙칙|기미|각질|아토피|피부\s*문제|진정|색소/,
  },
  {
    key: 'budget',
    label: '예산',
    field: true,
    hint: '어느 가격대를 생각하는지',
    re: /예산|가격대|가격|금액|만\s*원|원대|저가|중저가|하이엔드|할인/,
  },
  {
    key: 'products',
    label: '품목·제형',
    field: true,
    hint: '크림·세럼·토너 등 무엇을 찾는지',
    re: /제형|품목|제품\s*타입|제품\s*종류|크림|세럼|토너|로션|젤|에센스|오일|폼|워터|밤|선크림|선케어|아이크림|마스크팩|앰플/,
  },
  {
    key: 'use',
    label: '용도·상황',
    field: true,
    hint: '데일리·선물·출근용 등 언제 쓰는지',
    re: /용도|선물|출근|여행|군대|메이크업|아침|저녁|계절|목적|상황|사용\s*목적/,
  },
  {
    key: 'age',
    label: '연령·성별',
    field: false,
    hint: '',
    re: /연령|나이|20대|30대|40대|10대|50대|성별/,
  },
  {
    key: 'avoid',
    label: '피해야 할 성분',
    field: false,
    hint: '',
    re: /피해야|알레르기|에센셜\s*오일|보존제|향료|성분\s*(충돌|주의)|피하고|트러블\s*이력|무향/,
  },
  {
    key: 'origin',
    label: '국내 제품 여부',
    field: false,
    hint: '',
    re: /국내|한국에서|국산|구하기\s*쉬운/,
  },
];

export function topicMeta(key) {
  return TOPICS.find((t) => t.key === key) || null;
}

/** 되묻는 문장에 나온 단어로 주제 목록을 뽑음 (TOPICS 순서) */
export function classifyTopics(block) {
  const text = String(block || '');
  if (!text) return [];
  return TOPICS.filter((t) => t.re.test(text)).map((t) => t.key);
}

/* ------------------------------------------------------------------ */
/* 질문 1개 분석                                                       */
/* ------------------------------------------------------------------ */

export function analyzeQuestion(raw) {
  const question = raw?.question || {};
  const responses = Array.isArray(raw?.responses) ? raw.responses : [];
  const modelMeta = new Map((raw?.models || []).map((m) => [m.model_id, m]));
  const seen = new Set();

  const rows = responses.map((r) => {
    const meta = modelMeta.get(r.model_id) || {};
    const ask = findAskBlock(r.response_text);
    const topics = ask ? classifyTopics(ask) : [];
    const local = MODEL_META[r.model_id] || {};
    return {
      modelId: r.model_id,
      slug: local.slug || modelSlug(r.model_id),
      name: meta.name || local.short || r.model_id,
      provider: meta.provider || '',
      weight: typeof meta.weight === 'number' ? meta.weight : null,
      followUp: Boolean(ask),
      askText: ask ? cleanQuote(ask) : '',
      topics,
      responseChars: (r.response_text || '').length,
      measuredAt: r.measured_at || null,
    };
  });

  for (const r of rows) seen.add(r.modelId);

  const counts = new Map();
  for (const r of rows) {
    for (const key of r.topics) {
      if (!counts.has(key)) counts.set(key, { key, count: 0, modelIds: [], modelNames: [] });
      const c = counts.get(key);
      c.count += 1;
      c.modelIds.push(r.modelId);
      c.modelNames.push(r.name);
    }
  }
  const topics = [...counts.values()]
    .map((c) => ({ ...c, label: topicMeta(c.key)?.label || c.key }))
    .sort((a, b) => b.count - a.count || TOPICS.findIndex((t) => t.key === a.key) - TOPICS.findIndex((t) => t.key === b.key));

  const followUpCount = rows.filter((r) => r.followUp).length;
  const categoryKey = (question.categories || [])[0] || null;

  return {
    slug: question.slug || null,
    text: question.text || '',
    intent: question.intent || null,
    categoryKey,
    categoryName: categoryName(categoryKey),
    week: raw?.week_start || raw?.meta?.week_start || null,
    methodology: raw?.methodology_version || raw?.meta?.methodology_version || null,
    measuredAt: raw?.meta?.measured_at || null,
    total: rows.length,
    followUpCount,
    followUpRate: rows.length ? Math.round((followUpCount / rows.length) * 1000) / 10 : null,
    topics,
    responses: rows,
  };
}

/* ------------------------------------------------------------------ */
/* 전체 집계                                                           */
/* ------------------------------------------------------------------ */

export function summarizeQuestions(analyses = [], week = null) {
  const list = Array.isArray(analyses) ? analyses.filter((a) => a && a.slug) : [];
  const answers = list.reduce((n, a) => n + (a.total || 0), 0);
  const followUps = list.reduce((n, a) => n + (a.followUpCount || 0), 0);

  const topicMap = new Map();
  for (const a of list) {
    for (const t of a.topics || []) {
      if (!topicMap.has(t.key)) topicMap.set(t.key, { key: t.key, label: t.label, count: 0, questions: [] });
      const row = topicMap.get(t.key);
      row.count += t.count;
      row.questions.push({ slug: a.slug, text: a.text, count: t.count });
    }
  }
  const topics = [...topicMap.values()].sort((x, y) => y.count - x.count || TOPICS.findIndex((t) => t.key === x.key) - TOPICS.findIndex((t) => t.key === y.key));

  const modelMap = new Map();
  for (const a of list) {
    for (const r of a.responses || []) {
      if (!modelMap.has(r.modelId)) {
        modelMap.set(r.modelId, {
          modelId: r.modelId,
          slug: r.slug,
          name: r.name,
          provider: r.provider,
          weight: r.weight,
          questions: 0,
          followUps: 0,
          topics: new Map(),
          followed: [],
          notFollowed: [],
        });
      }
      const m = modelMap.get(r.modelId);
      m.questions += 1;
      if (r.followUp) {
        m.followUps += 1;
        m.followed.push(a.slug);
        for (const t of r.topics || []) m.topics.set(t, (m.topics.get(t) || 0) + 1);
      } else {
        m.notFollowed.push(a.slug);
      }
    }
  }
  const models = [...modelMap.values()]
    .map((m) => ({
      modelId: m.modelId,
      slug: m.slug,
      name: m.name,
      provider: m.provider,
      weight: m.weight,
      questions: m.questions,
      followUps: m.followUps,
      rate: m.questions ? Math.round((m.followUps / m.questions) * 1000) / 10 : null,
      topics: [...m.topics.entries()]
        .map(([key, count]) => ({ key, label: topicMeta(key)?.label || key, count }))
        .sort((a, b) => b.count - a.count),
      followed: m.followed,
      notFollowed: m.notFollowed,
    }))
    .sort((a, b) => b.followUps - a.followUps || a.name.localeCompare(b.name));

  const catMap = new Map();
  for (const a of list) {
    const key = a.categoryKey || 'etc';
    if (!catMap.has(key)) catMap.set(key, { key, name: a.categoryName || categoryName(key), slugs: [], answers: 0, followUps: 0 });
    const c = catMap.get(key);
    c.slugs.push(a.slug);
    c.answers += a.total || 0;
    c.followUps += a.followUpCount || 0;
  }
  const categories = [...catMap.values()].map((c) => ({
    ...c,
    rate: c.answers ? Math.round((c.followUps / c.answers) * 1000) / 10 : null,
    questions: list.filter((a) => (a.categoryKey || 'etc') === c.key).map((a) => ({ slug: a.slug, text: a.text, total: a.total, followUpCount: a.followUpCount, rate: a.followUpRate, topics: (a.topics || []).slice(0, 3) })),
  }));

  return {
    week: week || list[0]?.week || null,
    totals: { questions: list.length, answers, followUps, rate: answers ? Math.round((followUps / answers) * 1000) / 10 : null },
    topics,
    models,
    categories,
    questions: list.map((a) => ({
      slug: a.slug,
      text: a.text,
      categoryKey: a.categoryKey,
      categoryName: a.categoryName,
      total: a.total,
      followUpCount: a.followUpCount,
      rate: a.followUpRate,
      topics: (a.topics || []).map((t) => ({ key: t.key, label: t.label, count: t.count })),
    })),
  };
}

/* ------------------------------------------------------------------ */
/* 스무고개 문항 · 완성된 질문                                             */
/* ------------------------------------------------------------------ */

/** 스무고개 문항(5개) — 실제로 가장 많이 되물은 주제 순서: 피부 타입 → 고민 → 예산 → 품목·제형 → 용도·상황 */
export const SHEET_FIELDS = [
  {
    key: 'skinType',
    topic: 'skin_type',
    label: '피부 타입',
    style: 'single',
    options: [
      { value: '건성', label: '건성' },
      { value: '지성', label: '지성' },
      { value: '복합성', label: '복합성' },
      { value: '민감성', label: '민감성' },
      { value: '잘 모르겠어요', label: '잘 모르겠어요' },
    ],
  },
  {
    key: 'concerns',
    topic: 'concern',
    label: '피부 고민',
    style: 'multi',
    max: 2,
    options: [
      { value: '트러블·여드름', label: '트러블·여드름' },
      { value: '속건조', label: '속건조' },
      { value: '홍조', label: '홍조' },
      { value: '주름·탄력', label: '주름·탄력' },
      { value: '잡티·톤', label: '잡티·톤' },
      { value: '모공·피지', label: '모공·피지' },
      { value: '각질', label: '각질' },
    ],
  },
  {
    key: 'budget',
    topic: 'budget',
    label: '예산',
    style: 'single',
    options: [
      { value: '1만 원대', label: '1만 원대' },
      { value: '3~5만 원대', label: '3~5만 원대' },
      { value: '5~10만 원대', label: '5~10만 원대' },
      { value: '10만 원 이상', label: '10만 원 이상' },
      { value: '상관없어요', label: '상관없어요' },
    ],
  },
  {
    key: 'products',
    topic: 'products',
    label: '품목·제형',
    style: 'multi',
    max: 3,
    options: [
      { value: '토너', label: '토너' },
      { value: '세럼·앰플', label: '세럼·앰플' },
      { value: '크림', label: '크림' },
      { value: '로션', label: '로션' },
      { value: '클렌징', label: '클렌징' },
      { value: '선크림', label: '선크림' },
      { value: '마스크팩·패드', label: '마스크팩·패드' },
    ],
  },
  {
    key: 'uses',
    topic: 'use',
    label: '용도·상황',
    style: 'multi',
    max: 2,
    options: [
      { value: '데일리용', label: '데일리용' },
      { value: '출근·외출용', label: '출근·외출용' },
      { value: '여행·휴대용', label: '여행·휴대용' },
      { value: '선물용', label: '선물용' },
      { value: '계절관리용', label: '계절관리용' },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* 첫 화면 「이럴 때 바로」 프리셋 — 구체적인 순간과 사람                    */
/* ------------------------------------------------------------------ */

/**
 * 구체적인 순간·페르소나 3가지.
 * 버튼 하나를 누르면 스무고개 6칸이 그 상황에 맞게 모두 채워지고 완성된 질문이 바로 나온다.
 * 값은 모두 SHEET_FIELDS의 선택지(그리고 GALLERY의 질문)와 정확히 같아야 한다(테스트로 확인).
 */
export const PRESETS = [
  {
    key: 'sensitive',
    when: '올리브영 가기 전',
    who: '민감성·홍조',
    line: '민감성 피부로 올리브영 가기 전',
    answers: {
      questionSlug: 'skincare-products-sensitive-skin-ko',
      skinType: '민감성',
      concerns: ['홍조', '속건조'],
      budget: '3~5만 원대',
      products: ['세럼·앰플', '크림'],
      uses: ['데일리용'],
    },
  },
  {
    key: 'oily',
    when: '지성·트러블 아침',
    who: '모공·피지',
    line: '지성·트러블 관리용 기초 템',
    answers: {
      questionSlug: 'beauty-skincare-best-general-4',
      skinType: '지성',
      concerns: ['트러블·여드름', '모공·피지'],
      budget: '3~5만 원대',
      products: ['토너', '세럼·앰플', '크림'],
      uses: ['데일리용'],
    },
  },
  {
    key: 'gift',
    when: '아빠·남자친구 선물',
    who: '선물 고를 때',
    line: '남자 화장품 선물 고를 때',
    answers: {
      questionSlug: 'beauty-mens-best-general',
      skinType: '복합성',
      concerns: ['속건조'],
      budget: '3~5만 원대',
      products: ['클렌징', '로션'],
      uses: ['선물용'],
    },
  },
];

/* ------------------------------------------------------------------ */
/* 첫 화면 한 줄 훅 — 이번 주 가장 의외인 실측 발견                        */
/* ------------------------------------------------------------------ */

/** 받침에 맞춰 '은/는'을 고른다 (영문 이름은 끝 글자 소리대로). */
export function topicParticle(word) {
  const s = String(word || '').trim();
  if (!s) return '는';
  const ch = s[s.length - 1];
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0 ? '은' : '는';
  if (/[0-9]/.test(ch)) return ['0', '1', '3', '6', '7', '8'].includes(ch) ? '은' : '는';
  if (/[A-Za-z]/.test(ch)) return /[aeiouAEIOU]/.test(ch) ? '는' : '은';
  return '는';
}

/** AI 서비스 짧은 이름 (화면 문장용) */
export function shortModelName(model) {
  const ko = MODEL_META[model?.modelId]?.ko;
  return ko || model?.name || '';
}

/**
 * "Claude는 8번 다 되물었고, 네이버 AI 브리핑은 0번 되물었습니다"
 * 이번 주에 모든 질문에서 되물은 AI와 한 번도 되묻지 않은 AI를 대조한다.
 */
export function headlineHook(summary) {
  const models = (summary?.models || []).filter((m) => m.questions > 0);
  if (!models.length) return '';
  const always = models.filter((m) => m.followUps === m.questions).sort((a, b) => b.questions - a.questions)[0];
  const never = models.filter((m) => m.followUps === 0).sort((a, b) => b.questions - a.questions)[0];
  if (always && never) {
    const a = shortModelName(always);
    const b = shortModelName(never);
    return `${a}${topicParticle(a)} ${always.questions}번 다 되물었고, ${b}${topicParticle(b)} ${never.followUps}번 되물었습니다`;
  }
  if (always) {
    const a = shortModelName(always);
    return `${a}${topicParticle(a)} ${always.questions}번 다 되물었습니다`;
  }
  if (never) {
    const b = shortModelName(never);
    return `${b}${topicParticle(b)} ${never.followUps}번 되물었습니다`;
  }
  return '';
}

/** 이번 주 1위 주제와 2위와의 차이 */
export function topTopicGap(summary) {
  const [first, second] = summary?.topics || [];
  if (!first) return null;
  return { first, second: second || null, gap: second ? first.count - second.count : null };
}

/* 스무고개 완성 질문 (브라우저·서버 공용 public/prompt.mjs) */
export { buildPrompt, hasAnswers, hasBatchim, joinAnd, DEFAULT_QUESTION_TEXT } from '../public/prompt.mjs';
