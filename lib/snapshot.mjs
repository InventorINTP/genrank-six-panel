/**
 * GenRank.com API v2 오프라인 스냅샷 (자동 생성 — scripts/build-snapshot.mjs)
 *
 * 원본: GenRank.com API v2 `GET /questions/{slug}/results?language=ko` — 측정 주 2026-12-20
 * 라이브 API를 부르지 못할 때만 쓰는 대체 데이터입니다. 브랜드 순위·언급 수는 담지 않았습니다.
 */

export const SNAPSHOT_WEEK = "2026-12-20";
export const SNAPSHOT_QUESTION_COUNT = 8;
export const SNAPSHOT_QUESTIONS = [
 {
  "slug": "beauty-skincare-best-general-4",
  "text": "기초 화장품 브랜드 추천해 줘",
  "intent": "best",
  "categoryKey": "products-beauty-skincare",
  "categoryName": "스킨케어",
  "week": "2026-12-20",
  "methodology": "7.2",
  "measuredAt": "2026-12-19T15:52:58.631+00:00",
  "total": 6,
  "followUpCount": 4,
  "followUpRate": 66.7,
  "topics": [
   {
    "key": "skin_type",
    "count": 4,
    "modelIds": [
     "anthropic/claude-haiku-5.5",
     "google/gemini-3.5-flash-lite",
     "openai/gpt-6-luna",
     "serpapi/naver-ai-mode"
    ],
    "modelNames": [
     "Claude Haiku 5.5",
     "Gemini 3.5 Flash-Lite",
     "GPT-6 Luna",
     "Naver AI Tab"
    ],
    "label": "피부 타입"
   },
   {
    "key": "concern",
    "count": 3,
    "modelIds": [
     "anthropic/claude-haiku-5.5",
     "google/gemini-3.5-flash-lite",
     "serpapi/naver-ai-mode"
    ],
    "modelNames": [
     "Claude Haiku 5.5",
     "Gemini 3.5 Flash-Lite",
     "Naver AI Tab"
    ],
    "label": "피부 고민"
   },
   {
    "key": "budget",
    "count": 2,
    "modelIds": [
     "anthropic/claude-haiku-5.5",
     "openai/gpt-6-luna"
    ],
    "modelNames": [
     "Claude Haiku 5.5",
     "GPT-6 Luna"
    ],
    "label": "예산"
   },
   {
    "key": "products",
    "count": 1,
    "modelIds": [
     "google/gemini-3.5-flash-lite"
    ],
    "modelNames": [
     "Gemini 3.5 Flash-Lite"
    ],
    "label": "품목·제형"
   }
  ],
  "responses": [
   {
    "modelId": "anthropic/claude-haiku-5.5",
    "slug": "claude-haiku-5-5",
    "name": "Claude Haiku 5.5",
    "provider": "Anthropic",
    "weight": 0.19,
    "followUp": true,
    "askText": "피부 타입(건성, 지성, 민감성 등)이나 예산, 고민(트러블·건조·미백 등)을 알려주시면 더 좁혀서 추천해 드릴게요.",
    "topics": [
     "skin_type",
     "concern",
     "budget"
    ],
    "responseChars": 1176,
    "measuredAt": "2026-12-19T15:51:57.491+00:00"
   },
   {
    "modelId": "google/gemini-3.5-flash-lite",
    "slug": "gemini-3-5-flash-lite",
    "name": "Gemini 3.5 Flash-Lite",
    "provider": "Google",
    "weight": 0.16,
    "followUp": true,
    "askText": "혹시 현재 겪고 계신 피부 고민(예: 트러블, 극심한 건성, 홍조, 주름 등)이나 선호하는 제형(가벼운 젤 vs 리치한 크림)을 알려주시면 더 알맞은 브랜드를콕 집어 추천해 드릴게요!",
    "topics": [
     "skin_type",
     "concern",
     "products"
    ],
    "responseChars": 1586,
    "measuredAt": "2026-12-19T15:52:58.631+00:00"
   },
   {
    "modelId": "openai/gpt-6-luna",
    "slug": "gpt-6-luna",
    "name": "GPT-6 Luna",
    "provider": "OpenAI",
    "weight": 0.25,
    "followUp": true,
    "askText": "피부가 건성·지성·복합성·민감성 중 어디에 가까운지, 예산은 어느 정도인지 알려주시면 제품까지 더 좁혀서 추천해 드릴게요.",
    "topics": [
     "skin_type",
     "budget"
    ],
    "responseChars": 1040,
    "measuredAt": "2026-12-19T15:51:36.451+00:00"
   },
   {
    "modelId": "serpapi/google-ai-overview",
    "slug": "google-ai-overviews",
    "name": "Google AI Overviews",
    "provider": "Google",
    "weight": 0.09,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 827,
    "measuredAt": "2026-12-19T15:51:38.066+00:00"
   },
   {
    "modelId": "serpapi/naver-ai-mode",
    "slug": "naver-ai-tab",
    "name": "Naver AI Tab",
    "provider": "Naver",
    "weight": 0.08,
    "followUp": true,
    "askText": "피부 타입이 어떻게 되시나요? (건성, 지성, 복합성) 피부 상태와 주로 고민하시는 부위를 알려주시면 더 잘 맞는 브랜드로 추천해 드릴게요.",
    "topics": [
     "skin_type",
     "concern"
    ],
    "responseChars": 3756,
    "measuredAt": "2026-12-19T15:51:33.79+00:00"
   },
   {
    "modelId": "serpapi/naver-ai-overview",
    "slug": "naver-ai-briefing",
    "name": "Naver AI Briefing",
    "provider": "Naver",
    "weight": 0.23,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 778,
    "measuredAt": "2026-12-19T15:51:40.345+00:00"
   }
  ]
 },
 {
  "slug": "skincare-products-sensitive-skin-ko",
  "text": "민감성 피부에 좋은 스킨케어 제품은?",
  "intent": null,
  "categoryKey": "products-beauty-skincare",
  "categoryName": "스킨케어",
  "week": "2026-12-20",
  "methodology": "7.2",
  "measuredAt": "2026-12-19T16:19:47.634+00:00",
  "total": 6,
  "followUpCount": 4,
  "followUpRate": 66.7,
  "topics": [
   {
    "key": "concern",
    "count": 4,
    "modelIds": [
     "anthropic/claude-haiku-5.5",
     "openai/gpt-6-luna",
     "serpapi/google-ai-overview",
     "serpapi/naver-ai-mode"
    ],
    "modelNames": [
     "Claude Haiku 5.5",
     "GPT-6 Luna",
     "Google AI Overviews",
     "Naver AI Tab"
    ],
    "label": "피부 고민"
   },
   {
    "key": "skin_type",
    "count": 3,
    "modelIds": [
     "anthropic/claude-haiku-5.5",
     "openai/gpt-6-luna",
     "serpapi/google-ai-overview"
    ],
    "modelNames": [
     "Claude Haiku 5.5",
     "GPT-6 Luna",
     "Google AI Overviews"
    ],
    "label": "피부 타입"
   },
   {
    "key": "budget",
    "count": 1,
    "modelIds": [
     "serpapi/google-ai-overview"
    ],
    "modelNames": [
     "Google AI Overviews"
    ],
    "label": "예산"
   },
   {
    "key": "products",
    "count": 1,
    "modelIds": [
     "serpapi/google-ai-overview"
    ],
    "modelNames": [
     "Google AI Overviews"
    ],
    "label": "품목·제형"
   },
   {
    "key": "age",
    "count": 1,
    "modelIds": [
     "serpapi/naver-ai-mode"
    ],
    "modelNames": [
     "Naver AI Tab"
    ],
    "label": "연령·성별"
   },
   {
    "key": "avoid",
    "count": 1,
    "modelIds": [
     "serpapi/google-ai-overview"
    ],
    "modelNames": [
     "Google AI Overviews"
    ],
    "label": "피해야 할 성분"
   }
  ],
  "responses": [
   {
    "modelId": "anthropic/claude-haiku-5.5",
    "slug": "claude-haiku-5-5",
    "name": "Claude Haiku 5.5",
    "provider": "Anthropic",
    "weight": 0.19,
    "followUp": true,
    "askText": "특정 피부 상태(아토피, 지루성 피부염, 습진 등)가 있다면 제품 선택 전에 피부과 전문의와 상의하는 것이 가장 안전합니다. 피부 상태를 알려주시면 더 구체적으로 골라 드릴 수 있습니다.",
    "topics": [
     "skin_type",
     "concern"
    ],
    "responseChars": 1577,
    "measuredAt": "2026-12-19T16:19:47.634+00:00"
   },
   {
    "modelId": "google/gemini-3.5-flash-lite",
    "slug": "gemini-3-5-flash-lite",
    "name": "Gemini 3.5 Flash-Lite",
    "provider": "Google",
    "weight": 0.16,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 1679,
    "measuredAt": "2026-12-19T16:19:18.934+00:00"
   },
   {
    "modelId": "openai/gpt-6-luna",
    "slug": "gpt-6-luna",
    "name": "GPT-6 Luna",
    "provider": "OpenAI",
    "weight": 0.25,
    "followUp": true,
    "askText": "가려움·붉은기·따가움이 계속되거나 발진이 생기면 화장품을 바꿔가며 버티기보다 피부과 진료를 받아보세요. 건성인지 지성인지, 여드름도 있는지 알려주시면 더 좁혀서 추천해드릴게요.",
    "topics": [
     "skin_type",
     "concern"
    ],
    "responseChars": 1144,
    "measuredAt": "2026-12-19T16:19:19.122+00:00"
   },
   {
    "modelId": "serpapi/google-ai-overview",
    "slug": "google-ai-overviews",
    "name": "Google AI Overviews",
    "provider": "Google",
    "weight": 0.09,
    "followUp": true,
    "askText": "더 잘 맞는 제품을 추리려면 아래 내용을 알려주세요: 피부 타입과 고민 (속건조, 유분·트러블 동반, 홍조 등) 선호 제형 및 예산대 (가벼운 로션·젤 vs 리치한 크림, 올리브영/약국 접근성) 피해야 할 성분 (에센셜 오일, 특정 보존제 등 과거 트러블 이력)",
    "topics": [
     "skin_type",
     "concern",
     "budget",
     "products",
     "avoid"
    ],
    "responseChars": 949,
    "measuredAt": "2026-12-19T16:19:37.8+00:00"
   },
   {
    "modelId": "serpapi/naver-ai-mode",
    "slug": "naver-ai-tab",
    "name": "Naver AI Tab",
    "provider": "Naver",
    "weight": 0.08,
    "followUp": true,
    "askText": "어떤 분의 피부인가요? (20대, 30대, 40대) 연령대와 고민되는 부위를 알려주시면 더 적합한 제품으로 추천해 드릴게요.",
    "topics": [
     "concern",
     "age"
    ],
    "responseChars": 3860,
    "measuredAt": "2026-12-19T16:19:28.507+00:00"
   },
   {
    "modelId": "serpapi/naver-ai-overview",
    "slug": "naver-ai-briefing",
    "name": "Naver AI Briefing",
    "provider": "Naver",
    "weight": 0.23,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 810,
    "measuredAt": "2026-12-19T16:19:12.881+00:00"
   }
  ]
 },
 {
  "slug": "skincare-products-deliver-results-budget-ko",
  "text": "가성비 좋은 스킨케어 제품은?",
  "intent": null,
  "categoryKey": "products-beauty-skincare",
  "categoryName": "스킨케어",
  "week": "2026-12-20",
  "methodology": "7.2",
  "measuredAt": "2026-12-19T15:57:56.024+00:00",
  "total": 6,
  "followUpCount": 4,
  "followUpRate": 66.7,
  "topics": [
   {
    "key": "skin_type",
    "count": 4,
    "modelIds": [
     "anthropic/claude-haiku-5.5",
     "openai/gpt-6-luna",
     "serpapi/google-ai-overview",
     "serpapi/naver-ai-mode"
    ],
    "modelNames": [
     "Claude Haiku 5.5",
     "GPT-6 Luna",
     "Google AI Overviews",
     "Naver AI Tab"
    ],
    "label": "피부 타입"
   },
   {
    "key": "concern",
    "count": 3,
    "modelIds": [
     "openai/gpt-6-luna",
     "serpapi/google-ai-overview",
     "serpapi/naver-ai-mode"
    ],
    "modelNames": [
     "GPT-6 Luna",
     "Google AI Overviews",
     "Naver AI Tab"
    ],
    "label": "피부 고민"
   },
   {
    "key": "budget",
    "count": 3,
    "modelIds": [
     "anthropic/claude-haiku-5.5",
     "openai/gpt-6-luna",
     "serpapi/google-ai-overview"
    ],
    "modelNames": [
     "Claude Haiku 5.5",
     "GPT-6 Luna",
     "Google AI Overviews"
    ],
    "label": "예산"
   },
   {
    "key": "products",
    "count": 2,
    "modelIds": [
     "openai/gpt-6-luna",
     "serpapi/google-ai-overview"
    ],
    "modelNames": [
     "GPT-6 Luna",
     "Google AI Overviews"
    ],
    "label": "품목·제형"
   }
  ],
  "responses": [
   {
    "modelId": "anthropic/claude-haiku-5.5",
    "slug": "claude-haiku-5-5",
    "name": "Claude Haiku 5.5",
    "provider": "Anthropic",
    "weight": 0.19,
    "followUp": true,
    "askText": "피부 타입(건성/지성/민감성)이나 예산을 알려주시면 그에 맞춰 더 좁혀서 추천해 드릴게요.",
    "topics": [
     "skin_type",
     "budget"
    ],
    "responseChars": 1172,
    "measuredAt": "2026-12-19T15:56:02.635+00:00"
   },
   {
    "modelId": "google/gemini-3.5-flash-lite",
    "slug": "gemini-3-5-flash-lite",
    "name": "Gemini 3.5 Flash-Lite",
    "provider": "Google",
    "weight": 0.16,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 1648,
    "measuredAt": "2026-12-19T15:57:18.067+00:00"
   },
   {
    "modelId": "openai/gpt-6-luna",
    "slug": "gpt-6-luna",
    "name": "GPT-6 Luna",
    "provider": "OpenAI",
    "weight": 0.25,
    "followUp": true,
    "askText": "최소 구성은 보습제 + 선크림이면 충분해요. 할인가는 바뀔 수 있고, 피부 타입·고민(여드름, 민감성, 건조함 등)을 알려주시면 더 딱 맞게 골라드릴게요.",
    "topics": [
     "skin_type",
     "concern",
     "budget",
     "products"
    ],
    "responseChars": 1348,
    "measuredAt": "2026-12-19T15:55:36.52+00:00"
   },
   {
    "modelId": "serpapi/google-ai-overview",
    "slug": "google-ai-overviews",
    "name": "Google AI Overviews",
    "provider": "Google",
    "weight": 0.09,
    "followUp": true,
    "askText": "피부 타입과 예산을 알려주시면 루틴 조합과 우선 구매 품목을 더 좁혀드릴게요: 피부 타입 (건성, 지성, 복합성, 민감성) 예산대 (예: 1만 원대 초저가, 3~5만 원대 세트) 집중 고민 (속건조, 모공·피지, 잡티, 선케어)",
    "topics": [
     "skin_type",
     "concern",
     "budget",
     "products"
    ],
    "responseChars": 951,
    "measuredAt": "2026-12-19T15:57:56.024+00:00"
   },
   {
    "modelId": "serpapi/naver-ai-mode",
    "slug": "naver-ai-tab",
    "name": "Naver AI Tab",
    "provider": "Naver",
    "weight": 0.08,
    "followUp": true,
    "askText": "피부 타입이 어떻게 되시나요? (건성, 지성, 복합성) 피부 상태와 고민하시는 부위를 알려주시면 그에 맞는 가성비 제품으로 추천해 드릴게요.",
    "topics": [
     "skin_type",
     "concern"
    ],
    "responseChars": 4049,
    "measuredAt": "2026-12-19T15:55:41.708+00:00"
   },
   {
    "modelId": "serpapi/naver-ai-overview",
    "slug": "naver-ai-briefing",
    "name": "Naver AI Briefing",
    "provider": "Naver",
    "weight": 0.23,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 694,
    "measuredAt": "2026-12-19T15:56:17.009+00:00"
   }
  ]
 },
 {
  "slug": "beauty-skincare-best-general-5",
  "text": "20대가 쓰기 좋은 스킨케어 브랜드 추천해 줘",
  "intent": "best",
  "categoryKey": "products-beauty-skincare",
  "categoryName": "스킨케어",
  "week": "2026-12-20",
  "methodology": "7.2",
  "measuredAt": "2026-12-19T15:33:52.507+00:00",
  "total": 6,
  "followUpCount": 3,
  "followUpRate": 50,
  "topics": [
   {
    "key": "skin_type",
    "count": 3,
    "modelIds": [
     "anthropic/claude-haiku-5.5",
     "serpapi/google-ai-overview",
     "serpapi/naver-ai-mode"
    ],
    "modelNames": [
     "Claude Haiku 5.5",
     "Google AI Overviews",
     "Naver AI Tab"
    ],
    "label": "피부 타입"
   },
   {
    "key": "concern",
    "count": 2,
    "modelIds": [
     "serpapi/google-ai-overview",
     "serpapi/naver-ai-mode"
    ],
    "modelNames": [
     "Google AI Overviews",
     "Naver AI Tab"
    ],
    "label": "피부 고민"
   },
   {
    "key": "budget",
    "count": 2,
    "modelIds": [
     "anthropic/claude-haiku-5.5",
     "serpapi/google-ai-overview"
    ],
    "modelNames": [
     "Claude Haiku 5.5",
     "Google AI Overviews"
    ],
    "label": "예산"
   },
   {
    "key": "products",
    "count": 1,
    "modelIds": [
     "serpapi/google-ai-overview"
    ],
    "modelNames": [
     "Google AI Overviews"
    ],
    "label": "품목·제형"
   }
  ],
  "responses": [
   {
    "modelId": "anthropic/claude-haiku-5.5",
    "slug": "claude-haiku-5-5",
    "name": "Claude Haiku 5.5",
    "provider": "Anthropic",
    "weight": 0.19,
    "followUp": true,
    "askText": "원하시면 피부 타입(건성·지성·복합성·민감성)과 예산을 알려주세요. 그에 맞춰 3~4개 브랜드로 좁혀 드릴게요.",
    "topics": [
     "skin_type",
     "budget"
    ],
    "responseChars": 1112,
    "measuredAt": "2026-12-19T15:33:50.227+00:00"
   },
   {
    "modelId": "google/gemini-3.5-flash-lite",
    "slug": "gemini-3-5-flash-lite",
    "name": "Gemini 3.5 Flash-Lite",
    "provider": "Google",
    "weight": 0.16,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 1518,
    "measuredAt": "2026-12-19T15:33:38.853+00:00"
   },
   {
    "modelId": "openai/gpt-6-luna",
    "slug": "gpt-6-luna",
    "name": "GPT-6 Luna",
    "provider": "OpenAI",
    "weight": 0.25,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 1213,
    "measuredAt": "2026-12-19T15:33:50.524+00:00"
   },
   {
    "modelId": "serpapi/google-ai-overview",
    "slug": "google-ai-overviews",
    "name": "Google AI Overviews",
    "provider": "Google",
    "weight": 0.09,
    "followUp": true,
    "askText": "더 딱 맞게 추리려면 다음 정보를 알려주세요. 그래야 피부 타입과 예산에 맞는 조합으로 좁혀드릴 수 있습니다. 피부 타입 (지성, 건성, 복합성, 민감성) 가장 큰 고민 (속건조, 트러블·진정, 모공·결, 선케어) 선호 예산대",
    "topics": [
     "skin_type",
     "concern",
     "budget",
     "products"
    ],
    "responseChars": 1037,
    "measuredAt": "2026-12-19T15:33:44.936+00:00"
   },
   {
    "modelId": "serpapi/naver-ai-mode",
    "slug": "naver-ai-tab",
    "name": "Naver AI Tab",
    "provider": "Naver",
    "weight": 0.08,
    "followUp": true,
    "askText": "피부 타입이 지성, 건성, 복합성 중 어디에 해당하시나요? 피부 상태와 고민하시는 부위를 알려주시면 더 잘 맞는 브랜드로 추천해 드릴게요.",
    "topics": [
     "skin_type",
     "concern"
    ],
    "responseChars": 3780,
    "measuredAt": "2026-12-19T15:33:52.507+00:00"
   },
   {
    "modelId": "serpapi/naver-ai-overview",
    "slug": "naver-ai-briefing",
    "name": "Naver AI Briefing",
    "provider": "Naver",
    "weight": 0.23,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 786,
    "measuredAt": "2026-12-19T15:33:40.992+00:00"
   }
  ]
 },
 {
  "slug": "beauty-skincare-best-general-6",
  "text": "안티에이징 스킨케어 브랜드 추천해 줘",
  "intent": "best",
  "categoryKey": "products-beauty-skincare",
  "categoryName": "스킨케어",
  "week": "2026-12-20",
  "methodology": "7.2",
  "measuredAt": "2026-12-19T15:56:54.511+00:00",
  "total": 6,
  "followUpCount": 4,
  "followUpRate": 66.7,
  "topics": [
   {
    "key": "skin_type",
    "count": 3,
    "modelIds": [
     "openai/gpt-6-luna",
     "serpapi/google-ai-overview",
     "serpapi/naver-ai-mode"
    ],
    "modelNames": [
     "GPT-6 Luna",
     "Google AI Overviews",
     "Naver AI Tab"
    ],
    "label": "피부 타입"
   },
   {
    "key": "budget",
    "count": 3,
    "modelIds": [
     "anthropic/claude-haiku-5.5",
     "openai/gpt-6-luna",
     "serpapi/google-ai-overview"
    ],
    "modelNames": [
     "Claude Haiku 5.5",
     "GPT-6 Luna",
     "Google AI Overviews"
    ],
    "label": "예산"
   },
   {
    "key": "concern",
    "count": 2,
    "modelIds": [
     "serpapi/google-ai-overview",
     "serpapi/naver-ai-mode"
    ],
    "modelNames": [
     "Google AI Overviews",
     "Naver AI Tab"
    ],
    "label": "피부 고민"
   },
   {
    "key": "age",
    "count": 1,
    "modelIds": [
     "serpapi/naver-ai-mode"
    ],
    "modelNames": [
     "Naver AI Tab"
    ],
    "label": "연령·성별"
   },
   {
    "key": "origin",
    "count": 1,
    "modelIds": [
     "anthropic/claude-haiku-5.5"
    ],
    "modelNames": [
     "Claude Haiku 5.5"
    ],
    "label": "국내 제품 여부"
   }
  ],
  "responses": [
   {
    "modelId": "anthropic/claude-haiku-5.5",
    "slug": "claude-haiku-5-5",
    "name": "Claude Haiku 5.5",
    "provider": "Anthropic",
    "weight": 0.19,
    "followUp": true,
    "askText": "한국에서 구하기 쉬운 브랜드를 원하시면 알려주세요. 위 자료들은 주로 미국·유럽 시장 기준이라 국내 출시 여부와 가격은 따로 확인이 필요합니다.",
    "topics": [
     "budget",
     "origin"
    ],
    "responseChars": 1677,
    "measuredAt": "2026-12-19T15:56:49.637+00:00"
   },
   {
    "modelId": "google/gemini-3.5-flash-lite",
    "slug": "gemini-3-5-flash-lite",
    "name": "Gemini 3.5 Flash-Lite",
    "provider": "Google",
    "weight": 0.16,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 1987,
    "measuredAt": "2026-12-19T15:56:45.618+00:00"
   },
   {
    "modelId": "openai/gpt-6-luna",
    "slug": "gpt-6-luna",
    "name": "GPT-6 Luna",
    "provider": "OpenAI",
    "weight": 0.25,
    "followUp": true,
    "askText": "피부 타입(건성·지성·민감성)과 예산을 알려주시면 제품을 더 좁혀서 추천해 드릴게요.",
    "topics": [
     "skin_type",
     "budget"
    ],
    "responseChars": 1475,
    "measuredAt": "2026-12-19T15:56:49.558+00:00"
   },
   {
    "modelId": "serpapi/google-ai-overview",
    "slug": "google-ai-overviews",
    "name": "Google AI Overviews",
    "provider": "Google",
    "weight": 0.09,
    "followUp": true,
    "askText": "더 딱 맞는 브랜드와 제품을 고르려면 아래 정보를 알려주세요: 피부 타입 (건성, 지성, 복합성, 민감성) 주요 고민 (잔주름, 처짐·탄력, 기미·톤, 장벽 손상) 예산대 (로드샵·더마, 중고가, 하이엔드)",
    "topics": [
     "skin_type",
     "concern",
     "budget"
    ],
    "responseChars": 1490,
    "measuredAt": "2026-12-19T15:56:41.637+00:00"
   },
   {
    "modelId": "serpapi/naver-ai-mode",
    "slug": "naver-ai-tab",
    "name": "Naver AI Tab",
    "provider": "Naver",
    "weight": 0.08,
    "followUp": true,
    "askText": "성별과 연령대를 알려주시겠어요? 피부 타입(건성, 지성, 복합성)이나 특히 고민되는 부위를 말씀해 주시면 더 잘 맞는 브랜드로 추천해 드릴게요.",
    "topics": [
     "skin_type",
     "concern",
     "age"
    ],
    "responseChars": 3385,
    "measuredAt": "2026-12-19T15:56:54.511+00:00"
   },
   {
    "modelId": "serpapi/naver-ai-overview",
    "slug": "naver-ai-briefing",
    "name": "Naver AI Briefing",
    "provider": "Naver",
    "weight": 0.23,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 923,
    "measuredAt": "2026-12-19T15:56:46.859+00:00"
   }
  ]
 },
 {
  "slug": "beauty-cleansing-best-general-5",
  "text": "클렌징 제품 인기 있는 브랜드 추천해 줘",
  "intent": "best",
  "categoryKey": "products-beauty-cleansing",
  "categoryName": "클렌징",
  "week": "2026-12-20",
  "methodology": "7.2",
  "measuredAt": "2026-12-19T15:59:49.445+00:00",
  "total": 6,
  "followUpCount": 2,
  "followUpRate": 33.3,
  "topics": [
   {
    "key": "skin_type",
    "count": 2,
    "modelIds": [
     "anthropic/claude-haiku-5.5",
     "openai/gpt-6-luna"
    ],
    "modelNames": [
     "Claude Haiku 5.5",
     "GPT-6 Luna"
    ],
    "label": "피부 타입"
   },
   {
    "key": "use",
    "count": 2,
    "modelIds": [
     "anthropic/claude-haiku-5.5",
     "openai/gpt-6-luna"
    ],
    "modelNames": [
     "Claude Haiku 5.5",
     "GPT-6 Luna"
    ],
    "label": "용도·상황"
   },
   {
    "key": "budget",
    "count": 1,
    "modelIds": [
     "anthropic/claude-haiku-5.5"
    ],
    "modelNames": [
     "Claude Haiku 5.5"
    ],
    "label": "예산"
   },
   {
    "key": "products",
    "count": 1,
    "modelIds": [
     "openai/gpt-6-luna"
    ],
    "modelNames": [
     "GPT-6 Luna"
    ],
    "label": "품목·제형"
   }
  ],
  "responses": [
   {
    "modelId": "anthropic/claude-haiku-5.5",
    "slug": "claude-haiku-5-5",
    "name": "Claude Haiku 5.5",
    "provider": "Anthropic",
    "weight": 0.19,
    "followUp": true,
    "askText": "피부 타입이나 예산, 주로 쓰는 용도(메이크업 지우기, 아침 세안 등)를 알려주시면 더 좁혀서 추천해 드릴게요.",
    "topics": [
     "skin_type",
     "budget",
     "use"
    ],
    "responseChars": 1144,
    "measuredAt": "2026-12-19T15:58:46.985+00:00"
   },
   {
    "modelId": "google/gemini-3.5-flash-lite",
    "slug": "gemini-3-5-flash-lite",
    "name": "Gemini 3.5 Flash-Lite",
    "provider": "Google",
    "weight": 0.16,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 1497,
    "measuredAt": "2026-12-19T15:59:49.445+00:00"
   },
   {
    "modelId": "openai/gpt-6-luna",
    "slug": "gpt-6-luna",
    "name": "GPT-6 Luna",
    "provider": "OpenAI",
    "weight": 0.25,
    "followUp": true,
    "askText": "피부 타입(건성·지성·민감성)과 메이크업 여부를 알려주시면 제품 타입까지 더 좁혀드릴게요.",
    "topics": [
     "skin_type",
     "products",
     "use"
    ],
    "responseChars": 1529,
    "measuredAt": "2026-12-19T15:58:46.249+00:00"
   },
   {
    "modelId": "serpapi/google-ai-overview",
    "slug": "google-ai-overviews",
    "name": "Google AI Overviews",
    "provider": "Google",
    "weight": 0.09,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 1022,
    "measuredAt": "2026-12-19T15:58:51.722+00:00"
   },
   {
    "modelId": "serpapi/naver-ai-mode",
    "slug": "naver-ai-tab",
    "name": "Naver AI Tab",
    "provider": "Naver",
    "weight": 0.08,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 2368,
    "measuredAt": "2026-12-19T15:58:52.659+00:00"
   },
   {
    "modelId": "serpapi/naver-ai-overview",
    "slug": "naver-ai-briefing",
    "name": "Naver AI Briefing",
    "provider": "Naver",
    "weight": 0.23,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 752,
    "measuredAt": "2026-12-19T15:58:45.692+00:00"
   }
  ]
 },
 {
  "slug": "beauty-mens-best-general",
  "text": "남자 화장품 브랜드 순위 알려줘",
  "intent": "best",
  "categoryKey": "products-beauty-mens",
  "categoryName": "남성 화장품",
  "week": "2026-12-20",
  "methodology": "7.2",
  "measuredAt": "2026-12-19T15:15:35.151+00:00",
  "total": 6,
  "followUpCount": 2,
  "followUpRate": 33.3,
  "topics": [
   {
    "key": "skin_type",
    "count": 2,
    "modelIds": [
     "anthropic/claude-haiku-5.5",
     "serpapi/google-ai-overview"
    ],
    "modelNames": [
     "Claude Haiku 5.5",
     "Google AI Overviews"
    ],
    "label": "피부 타입"
   },
   {
    "key": "budget",
    "count": 2,
    "modelIds": [
     "anthropic/claude-haiku-5.5",
     "serpapi/google-ai-overview"
    ],
    "modelNames": [
     "Claude Haiku 5.5",
     "Google AI Overviews"
    ],
    "label": "예산"
   },
   {
    "key": "use",
    "count": 2,
    "modelIds": [
     "anthropic/claude-haiku-5.5",
     "serpapi/google-ai-overview"
    ],
    "modelNames": [
     "Claude Haiku 5.5",
     "Google AI Overviews"
    ],
    "label": "용도·상황"
   },
   {
    "key": "products",
    "count": 1,
    "modelIds": [
     "serpapi/google-ai-overview"
    ],
    "modelNames": [
     "Google AI Overviews"
    ],
    "label": "품목·제형"
   }
  ],
  "responses": [
   {
    "modelId": "anthropic/claude-haiku-5.5",
    "slug": "claude-haiku-5-5",
    "name": "Claude Haiku 5.5",
    "provider": "Anthropic",
    "weight": 0.19,
    "followUp": true,
    "askText": "원하시면 피부 타입, 예산, 사용 목적(스킨케어/헤어/면도/메이크업)을 알려주시면 그에 맞춰 3~5개 브랜드로 좁혀 드리겠습니다.",
    "topics": [
     "skin_type",
     "budget",
     "use"
    ],
    "responseChars": 1122,
    "measuredAt": "2026-12-19T15:15:31.172+00:00"
   },
   {
    "modelId": "google/gemini-3.5-flash-lite",
    "slug": "gemini-3-5-flash-lite",
    "name": "Gemini 3.5 Flash-Lite",
    "provider": "Google",
    "weight": 0.16,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 1274,
    "measuredAt": "2026-12-19T15:15:25.163+00:00"
   },
   {
    "modelId": "openai/gpt-6-luna",
    "slug": "gpt-6-luna",
    "name": "GPT-6 Luna",
    "provider": "OpenAI",
    "weight": 0.25,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 1108,
    "measuredAt": "2026-12-19T15:15:33.372+00:00"
   },
   {
    "modelId": "serpapi/google-ai-overview",
    "slug": "google-ai-overviews",
    "name": "Google AI Overviews",
    "provider": "Google",
    "weight": 0.09,
    "followUp": true,
    "askText": "원하시는 조건을 알려주시면 피부 타입과 예산에 맞는 구체적 제품으로 좁혀드릴게요: 피부 타입 (지성·건성·복합성·민감성) 선호 제형 (올인원 vs 스킨·로션 분리) 예산대 및 용도 (출근용·군대/여행용·선물용)",
    "topics": [
     "skin_type",
     "budget",
     "products",
     "use"
    ],
    "responseChars": 970,
    "measuredAt": "2026-12-19T15:15:26.995+00:00"
   },
   {
    "modelId": "serpapi/naver-ai-mode",
    "slug": "naver-ai-tab",
    "name": "Naver AI Tab",
    "provider": "Naver",
    "weight": 0.08,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 2539,
    "measuredAt": "2026-12-19T15:15:35.151+00:00"
   },
   {
    "modelId": "serpapi/naver-ai-overview",
    "slug": "naver-ai-briefing",
    "name": "Naver AI Briefing",
    "provider": "Naver",
    "weight": 0.23,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 709,
    "measuredAt": "2026-12-19T15:15:29.053+00:00"
   }
  ]
 },
 {
  "slug": "beauty-derma-best-general",
  "text": "더마 화장품 브랜드 추천해 줘",
  "intent": "best",
  "categoryKey": "products-beauty-derma",
  "categoryName": "더마·트러블 케어",
  "week": "2026-12-20",
  "methodology": "7.2",
  "measuredAt": "2026-12-19T15:36:56.953+00:00",
  "total": 6,
  "followUpCount": 5,
  "followUpRate": 83.3,
  "topics": [
   {
    "key": "skin_type",
    "count": 5,
    "modelIds": [
     "anthropic/claude-haiku-5.5",
     "google/gemini-3.5-flash-lite",
     "openai/gpt-6-luna",
     "serpapi/google-ai-overview",
     "serpapi/naver-ai-mode"
    ],
    "modelNames": [
     "Claude Haiku 5.5",
     "Gemini 3.5 Flash-Lite",
     "GPT-6 Luna",
     "Google AI Overviews",
     "Naver AI Tab"
    ],
    "label": "피부 타입"
   },
   {
    "key": "concern",
    "count": 5,
    "modelIds": [
     "anthropic/claude-haiku-5.5",
     "google/gemini-3.5-flash-lite",
     "openai/gpt-6-luna",
     "serpapi/google-ai-overview",
     "serpapi/naver-ai-mode"
    ],
    "modelNames": [
     "Claude Haiku 5.5",
     "Gemini 3.5 Flash-Lite",
     "GPT-6 Luna",
     "Google AI Overviews",
     "Naver AI Tab"
    ],
    "label": "피부 고민"
   },
   {
    "key": "budget",
    "count": 1,
    "modelIds": [
     "serpapi/google-ai-overview"
    ],
    "modelNames": [
     "Google AI Overviews"
    ],
    "label": "예산"
   },
   {
    "key": "products",
    "count": 1,
    "modelIds": [
     "serpapi/google-ai-overview"
    ],
    "modelNames": [
     "Google AI Overviews"
    ],
    "label": "품목·제형"
   }
  ],
  "responses": [
   {
    "modelId": "anthropic/claude-haiku-5.5",
    "slug": "claude-haiku-5-5",
    "name": "Claude Haiku 5.5",
    "provider": "Anthropic",
    "weight": 0.19,
    "followUp": true,
    "askText": "피부 타입(건성/지성/복합성/민감성)과 주요 고민(트러블, 건조함, 홍조, 색소 등)을 알려주시면 더 구체적으로 추천해 드릴 수 있습니다.",
    "topics": [
     "skin_type",
     "concern"
    ],
    "responseChars": 811,
    "measuredAt": "2026-12-19T15:36:39.53+00:00"
   },
   {
    "modelId": "google/gemini-3.5-flash-lite",
    "slug": "gemini-3-5-flash-lite",
    "name": "Gemini 3.5 Flash-Lite",
    "provider": "Google",
    "weight": 0.16,
    "followUp": true,
    "askText": "현재 본인의 피부 타입(지성, 건성, 복합성, 극민감성)이나 겪고 계신 주요 피부 고민(트러블, 홍조, 극건조 등)을 알려주시면 그에 맞는 더 구체적인 제품을 추천해 드릴게요!",
    "topics": [
     "skin_type",
     "concern"
    ],
    "responseChars": 1637,
    "measuredAt": "2026-12-19T15:36:37.393+00:00"
   },
   {
    "modelId": "openai/gpt-6-luna",
    "slug": "gpt-6-luna",
    "name": "GPT-6 Luna",
    "provider": "OpenAI",
    "weight": 0.25,
    "followUp": true,
    "askText": "피부가 건성/지성/복합성 중 어디에 가까운지, 여드름이나 민감함 같은 고민이 있는지 알려주시면 더 좁혀서 추천해 드릴게요.",
    "topics": [
     "skin_type",
     "concern"
    ],
    "responseChars": 1148,
    "measuredAt": "2026-12-19T15:36:56.953+00:00"
   },
   {
    "modelId": "serpapi/google-ai-overview",
    "slug": "google-ai-overviews",
    "name": "Google AI Overviews",
    "provider": "Google",
    "weight": 0.09,
    "followUp": true,
    "askText": "더 딱 맞는 브랜드나 제품을 좁히려면 아래 정보를 알려주세요: 피부 타입 및 주요 고민 (속건조, 홍조, 트러블, 모공 등) 원하는 핵심 품목 (크림, 세럼, 선크림, 클렌저 등) 대략적인 예산대",
    "topics": [
     "skin_type",
     "concern",
     "budget",
     "products"
    ],
    "responseChars": 845,
    "measuredAt": "2026-12-19T15:36:41.866+00:00"
   },
   {
    "modelId": "serpapi/naver-ai-mode",
    "slug": "naver-ai-tab",
    "name": "Naver AI Tab",
    "provider": "Naver",
    "weight": 0.08,
    "followUp": true,
    "askText": "피부 타입이 어떻게 되시나요? (건성, 지성, 복합성) 피부 상태와 고민하시는 부위를 알려주시면 더 잘 맞는 제품으로 추천해 드릴게요.",
    "topics": [
     "skin_type",
     "concern"
    ],
    "responseChars": 2596,
    "measuredAt": "2026-12-19T15:36:55.85+00:00"
   },
   {
    "modelId": "serpapi/naver-ai-overview",
    "slug": "naver-ai-briefing",
    "name": "Naver AI Briefing",
    "provider": "Naver",
    "weight": 0.23,
    "followUp": false,
    "askText": "",
    "topics": [],
    "responseChars": 911,
    "measuredAt": "2026-12-19T15:36:46.316+00:00"
   }
  ]
 }
];
