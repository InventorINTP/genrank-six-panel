/**
 * 오프라인 미리보기용 스냅샷 (DEMO 모드).
 *
 * API 키 없이 화면을 먼저 확인할 수 있도록, 2026-12-18에 GenRank.com 공개 페이지에서
 * 직접 확인한 2026-51 에디션(에디션 날짜 2026-12-13, 방법론 v7.1) 스킨케어 카테고리의
 * 일부 값만 옮겨 적은 것입니다. 지수의 일부를 다시 배포하려는 목적이 아니며,
 * API 키가 설정된 실제 배포에서는 이 파일을 쓰지 않습니다.
 *
 * 출처: GenRank.com — https://www.genrank.com/ko-kr/c/products-beauty-skincare
 *       https://www.genrank.com/ko-kr/e/aestura-2
 */

export const DEMO_META = {
  week_start: '2026-12-13',
  from_week: '2026-11-22',
  methodology_version: '7.1',
  edition_label: '2026-51 (에디션 2026-12-13)',
  source_url: 'https://www.genrank.com/ko-kr/c/products-beauty-skincare',
  notice:
    'API 키가 연결되지 않아 2026-51 스킨케어 공개 페이지 스냅샷(일부)으로 보여드립니다.',
};

export const DEMO_CATEGORY = {
  key: 'products-beauty-skincare',
  name: '스킨케어',
  name_en: 'Skincare',
  level: 3,
  geo_mode: null,
  total: 284,
  questions: 5,
};

/** AI 서비스 6곳 — 공개 페이지 'AI 서비스별 언급' 표의 열 순서 그대로. */
export const DEMO_SURFACES = [
  { model_id: 'chatgpt', name: 'ChatGPT', role: 'scored', weight: 0.2 },
  { model_id: 'naver-ai-briefing', name: '네이버 AI 브리핑', role: 'scored', weight: 0.15 },
  { model_id: 'claude', name: 'Claude', role: 'scored', weight: 0.18 },
  { model_id: 'gemini', name: 'Gemini', role: 'scored', weight: 0.2 },
  { model_id: 'google-ai-overview', name: '구글 AI 개요', role: 'scored', weight: 0.2 },
  { model_id: 'naver-ai-tab', name: '네이버 AI탭', role: 'scored', weight: 0.07 },
];

/** 4주 창(2026-48 ~ 2026-51) 동안 AI 서비스마다 측정한 답변 수. */
export const DEMO_TRIALS = 20;

export const DEMO_WEEKS = ['2026-11-22', '2026-11-29', '2026-12-06', '2026-12-13'];

/**
 * 스킨케어 상위 15개 브랜드(공개 페이지 'AI 서비스별 언급' 표).
 * cells: DEMO_SURFACES 순서의 '브랜드를 언급한 답변 수'
 * trend: 2026-48 ~ 2026-51 주차별 카테고리 순위 (공개 페이지 '순위 추이' 표)
 * co: 같은 답변에 함께 언급된 브랜드 [이름, 함께 언급된 답변 수]
 * sources: 이 브랜드를 언급한 답변이 인용한 출처 [도메인, 인용 답변 수]
 * mentions_4w: 이 카테고리에서 브랜드를 언급한 답변 수 (공개 페이지 '함께 언급된 브랜드' 표)
 */
export const DEMO_ENTITIES = [
  {
    slug: 'aestura-2',
    name: 'Aestura',
    rank: 1,
    score: 123.4,
    mentions_4w: 42,
    cells: [10, 5, 6, 8, 7, 1],
    trend: [1, 1, 1, 1],
    co: [['토리든', 35], ['라운드랩', 33], ['Dr.G', 20]],
    sources: [
      ['blog.naver.com', 32, 'portal'],
      ['hwahae.co.kr', 31, 'media'],
      ['oliveyoung.co.kr', 21, 'shopping'],
      ['glowpick.com', 21, 'media'],
    ],
  },
  {
    slug: '토리든',
    name: '토리든',
    rank: 2,
    score: 123.0,
    mentions_4w: 41,
    cells: [6, 8, 5, 8, 7, 2],
    trend: [2, 2, 2, 2],
    co: [['Aestura', 35], ['라운드랩', 33], ['Dr.G', 22]],
    sources: [
      ['hwahae.co.kr', 17, 'media'],
      ['glowpick.com', 13, 'media'],
      ['blog.naver.com', 13, 'portal'],
    ],
  },
  {
    slug: '라운드랩',
    name: '라운드랩',
    rank: 3,
    score: 108.2,
    mentions_4w: 37,
    cells: [7, 8, 3, 8, 6, 1],
    trend: [3, 3, 3, 3],
    co: [['Aestura', 33], ['토리든', 33], ['Dr.G', 20]],
    sources: [
      ['hwahae.co.kr', 16, 'media'],
      ['glowpick.com', 13, 'media'],
      ['blog.naver.com', 12, 'portal'],
    ],
  },
  {
    slug: '설화수',
    name: '설화수',
    rank: 4,
    score: 67.3,
    mentions_4w: 26,
    cells: [3, 3, 6, 4, 3, 5],
    trend: [4, 5, 5, 4],
    co: [['IOPE', 18], ['COSRX', 7], ['Aestura', 6]],
    sources: [['hwahae.co.kr', 11, 'media']],
  },
  {
    slug: 'dr-g',
    name: 'Dr.G',
    rank: 5,
    score: 62.8,
    mentions_4w: 26,
    cells: [4, 4, 6, 5, 1, 3],
    trend: [5, 6, 4, 5],
    co: [['토리든', 22], ['Aestura', 20], ['라운드랩', 20]],
    sources: [],
  },
  {
    slug: 'aestura-atobarrier-365-cream-2',
    name: 'Aestura Atobarrier 365 Cream',
    rank: 6,
    score: 59.0,
    mentions_4w: 21,
    cells: [4, 0, 5, 7, 2, 1],
    trend: [6, 4, 6, 6],
    co: [
      ['에스네이처 아쿠아 스쿠알란 수분크림', 7],
      ['독도 토너 (라운드랩)', 7],
      ['비플레인 녹두 약산성 클렌징폼', 7],
    ],
    sources: [],
  },
  {
    slug: 'iope',
    name: 'IOPE',
    rank: 7,
    score: 57.5,
    mentions_4w: 21,
    cells: [4, 2, 1, 5, 3, 5],
    trend: [7, 7, 7, 7],
    co: [['설화수', 18], ['Aestura', 5], ['COSRX', 5]],
    sources: [],
  },
  {
    slug: '아누아',
    name: '아누아',
    rank: 8,
    score: 46.0,
    mentions_4w: 22,
    cells: [0, 5, 5, 4, 3, 2],
    trend: [11, 10, 10, 8],
    co: [['토리든', 19], ['라운드랩', 16], ['Aestura', 15]],
    sources: [['hwahae.co.kr', 11, 'media']],
  },
  {
    slug: '독도-토너-라운드랩',
    name: '독도 토너 (라운드랩)',
    rank: 9,
    score: 43.0,
    mentions_4w: 18,
    cells: [1, 2, 4, 5, 0, 0],
    trend: [9, 8, 8, 9],
    co: [
      ['토리든 다이브인 저분자 히알루론산 세럼', 10],
      ['Aestura Atobarrier 365 Cream', 7],
      ['일리윤 세라마이드 아토 집중 크림', 6],
    ],
    sources: [],
  },
  {
    slug: '일리윤',
    name: '일리윤',
    rank: 10,
    score: 36.5,
    mentions_4w: 16,
    cells: [4, 1, 2, 5, 2, 1],
    trend: [14, 11, 11, 10],
    co: [['Aestura', 14], ['라운드랩', 13], ['토리든', 13]],
    sources: [],
  },
  {
    slug: '일리윤-세라마이드-아토-집중-크림',
    name: '일리윤 세라마이드 아토 집중 크림',
    rank: 11,
    score: 35.3,
    mentions_4w: 11,
    cells: [5, 0, 0, 3, 1, 0],
    trend: [12, 12, 9, 11],
    co: [
      ['독도 토너 (라운드랩)', 6],
      ['토리든 다이브인 저분자 히알루론산 세럼', 5],
      ['Aestura Atobarrier 365 Cream', 4],
    ],
    sources: [],
  },
  {
    slug: 'la-roche-posay-2',
    name: 'La Roche-Posay',
    rank: 12,
    score: 33.5,
    mentions_4w: 19,
    cells: [0, 2, 9, 0, 2, 3],
    trend: [10, 13, 12, 12],
    co: [['토리든', 12], ['Dr.G', 10], ['아누아', 10]],
    sources: [],
  },
  {
    slug: '일리윤-세라마이드-아토-로션',
    name: '일리윤 세라마이드 아토 로션',
    rank: 13,
    score: 29.3,
    mentions_4w: 9,
    cells: [0, 2, 3, 3, 1, 0],
    trend: null,
    co: [
      ['Aestura Atobarrier 365 Cream', 6],
      ['독도 토너 (라운드랩)', 5],
      ['토리든 다이브인 저분자 히알루론산 세럼', 4],
    ],
    sources: [],
  },
  {
    slug: '폴라초이스',
    name: '폴라초이스',
    rank: 14,
    score: 28.0,
    mentions_4w: 9,
    cells: [2, 1, 5, 0, 1, 0],
    trend: null,
    co: [['SkinCeuticals', 6], ['La Roche-Posay', 5], ['설화수', 4]],
    sources: [],
  },
  {
    slug: '이니스프리',
    name: '이니스프리',
    rank: 15,
    score: 27.9,
    mentions_4w: 13,
    cells: [1, 0, 8, 0, 1, 0],
    trend: [8, 9, 13, 15],
    co: [['Dr.G', 8], ['Aestura', 8], ['라네즈 (Laneige)', 8]],
    sources: [],
  },
];

/** 첫 화면의 '바로 해 보기' 예시 — 모두 위 스냅샷 안의 브랜드. */
export const DEMO_EXAMPLES = [
  { label: 'Aestura vs 토리든', a: 'aestura-2', b: '토리든' },
  { label: '토리든 vs 라운드랩', a: '토리든', b: '라운드랩' },
  { label: '라운드랩 vs 설화수', a: '라운드랩', b: '설화수' },
  { label: '설화수 vs 아누아', a: '설화수', b: '아누아' },
];

/** 실제 배포(라이브)에서도 첫 화면에 보여 줄 대표 브랜드 쌍 — overview가 id 또는 slug를 받으므로 slug로 바로 부릅니다. */
export const LIVE_EXAMPLES = [
  { label: 'Aestura vs 토리든', a: 'aestura-2', b: '토리든' },
  { label: '토리든 vs 라운드랩', a: '토리든', b: '라운드랩' },
  { label: '설화수 vs IOPE', a: '설화수', b: 'iope' },
  { label: 'Dr.G vs 이니스프리', a: 'dr-g', b: '이니스프리' },
];
