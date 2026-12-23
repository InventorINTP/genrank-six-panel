# AI 편향 영수증 — AI 6곳이 몰래 밀어주는 브랜드와 한 줄 반박 질문

**AI에게 화장품 추천을 묻기 전에, 이번 주 AI 6곳이 실제로 누구를 불렀고 어디를 근거로 삼았는지 영수증 한 장으로 뽑아 드립니다.**
마음에 안 들면 아래 **한 줄 반박 질문**을 복사해 그대로 다시 물어보세요.

- 데이터: **GenRank.com API v2** · 출처: **GenRank.com**
- 라이브 주소: <https://genrank-six-panel.pages.dev>
- 대표 페이지
  - 질문 영수증: <https://genrank-six-panel.pages.dev/q/beauty-skincare-best-general-4>
  - 카테고리 영수증: <https://genrank-six-panel.pages.dev/c/products-beauty-skincare>
  - 브랜드 영수증: <https://genrank-six-panel.pages.dev/b/aestura-2>
- 한국어 지수(`language=ko`) 기준 · Node 18+ · 런타임 의존성 0개

## 화면

| 홈 (데스크톱 1280px) | 홈 (모바일 390px) |
| --- | --- |
| ![홈 데스크톱](docs/screenshots/01-home-desktop.png) | ![홈 모바일](docs/screenshots/02-home-mobile.png) |

| 질문 영수증 (데스크톱 1280px) | 카테고리 영수증 (모바일 390px) |
| --- | --- |
| ![질문 영수증](docs/screenshots/03-question-receipt-desktop.png) | ![카테고리 영수증](docs/screenshots/04-category-receipt-mobile.png) |

> 위 4장은 2026-12-23 라이브 배포(`genrank-six-panel.pages.dev`)의 실제 화면을 Chromium(1280×900 · 390×844)으로 찍은 것입니다.
> 스크롤 전체 길이 화면: [질문 영수증 모바일 전체](docs/screenshots/05-question-receipt-mobile-full.png) · [카테고리 영수증 데스크톱 전체](docs/screenshots/06-category-receipt-desktop-full.png)

## 쓰는 순간 — 누가, 언제, 무엇을 하려고 여는가

- **쓰는 사람**: 이번 주말 화장품을 사기 전, 또는 AI에게 “뭐가 좋아?”를 물어보고 그 답이 어디서 나온 건지 궁금해진 사람.
- **여는 순간**: **AI에게 추천을 묻기 직전(또는 답을 받은 직후)**. “AI 6곳이 실제로 1등으로 꼽은 게 뭔지, 근거가 어디에 쏠렸는지”를 30초 안에 영수증으로 확인하고, 마음에 안 들면 **반박 질문을 복사해 다시 물어봅니다**.
- **1초 만에 쓰는 법**: 홈(`/`)을 열면 이번 주 실제 영수증이 첫 HTML부터 바로 나옵니다(기본 질문 “기초 화장품 브랜드 추천해 줘”). 위에서 고민(질문)을 누르면 그 질문의 영수증이, 카테고리 링크를 누르면 카테고리 한 판 영수증이 발급됩니다.
- **다시 올 이유**:
  1. **영수증 번호가 매주 바뀝니다** — 영수증 번호는 그 주의 숫자(1등·인용·순위)에서 만들어집니다. `이 영수증 저장`을 누르면 브라우저에 저장되고, 다음 주 새 에디션(GenRank.com 한국어 지수는 **매주 일요일 00:00 KST**)에 다시 열면 **지난 저장 영수증과 달라진 점**(1등 변경·발견 변경 등)을 보여 줍니다.
  2. **다음 주 영수증 알림(.ics)** — 버튼 한 번으로 캘린더 앱에 매주 일요일 알림 일정이 들어갑니다.
  3. 상단에 다음 에디션 D-day가 표시됩니다.

## 무엇이 다른가요 — “리포트/대시보드”가 아니라 **감열지 영수증**

- 순위를 표·차트·대시보드로 다시 보여 주거나, 두 브랜드를 넣어 AI별 격차를 견주는 화면이 아닙니다. **누구나(소비자)가 고민 하나를 고르면, 실제 AI 6곳의 이번 주 답변에서 뽑은 영수증 한 장**이 나옵니다 — 톱니처럼 뜯긴 종이, 점선 규칙선, 모노스페이스 숫자, 도장 스탬프, 바코드, 영수증 번호.
- 영수증에는 **일반 검색으로는 알 수 없는 ‘새 발견’**이 먼저 나옵니다.

| 영수증의 발견 | 이번 주(2026-12-20) 실제 예 | 쓰는 데이터 |
| --- | --- | --- |
| **1등이 갈렸다** — 같은 질문에 AI마다 1등으로 꼽은 곳 | “남자 화장품 브랜드 순위 알려줘” → **답을 낸 AI 6곳이 6곳 모두 서로 다른 1등**(다슈·아이디얼포맨·오딧세이·아모레퍼시픽·헤라·우르오스). “기초 화장품 브랜드 추천해 줘” → AI 6곳 중 3곳이 다른 1등(Aestura 4곳 · 라운드랩=Claude · 설화수=네이버 AI탭) | `/questions/{slug}/results` 의 `responses[].entities[0]` |
| **인용 출처 쏠림** — 한 AI가 가져온 근거가 한 도메인에 몰림 | “기초 화장품…” → **네이버 AI탭이 가져온 근거 10건 모두 `product.shopping.naver.com`** · Gemini는 5건 중 3건(60%) `hwahae.co.kr` · 네이버 AI 브리핑은 4건 중 2건 `blog.naver.com` | `/questions/{slug}/results` 의 `responses[].citations[]` |
| **도메인 겹침** — AI끼리 근거가 거의 안 겹침 | “기초 화장품…” → AI 6곳이 인용한 도메인 **15곳 중 두 곳 이상이 함께 인용한 곳은 1곳**(blog.naver.com)뿐 | 위와 같음 |
| **AI별 1등 반전** | 스킨케어(4주 120답변) → **전체 9위 La Roche-Posay가 Claude의 1등(9표)**, 전체 6위 IOPE가 네이버 AI탭의 1등(7표). GPT-6·Gemini·Google AI 개요는 전체 1위 Aestura | `/categories/{key}/matrix` |
| **한 AI에서만 유독 불린 브랜드** | Mediheal은 11표 중 7표(64%)를 Claude가, 일리윤 세라마이드 아토 집중 크림은 9표 중 6표(67%)를 GPT-6 Luna가 불렀고 다른 AI에서는 0표 | `/categories/{key}/matrix` |
| **인용 유형 쏠림** | 스킨케어 이번 주 답변 30개가 인용한 출처 66건 — **언론사 4건(6%), 공공기관 0건**. 네이버 AI 브리핑은 5개 답변 모두 blog.naver.com, 네이버 AI탭은 5개 모두 product.shopping.naver.com | `/categories/{key}/citations` (`types`, `domains`) |
| **주간 신규 진입·이탈** | 스킨케어 상위 50위에 **8곳 새로 들어오고 8곳 빠짐**. 가장 많이 오른 곳 라로슈포제 톨러리앙 약산성 클렌저 ▲42(87→45위), 가장 많이 내린 곳 Eucerin ▼13(34→47위), 아모레퍼시픽은 35위→50위 밖 | `/categories/{key}/rankings` · 지난주 `week` 순위 |

### 영수증 항목과 계산식 (화면에도 함께 표기)

| 항목 | 쓰는 GenRank.com 데이터 | 계산 방식 |
| --- | --- | --- |
| **AI 6곳이 1등으로 꼽은 곳** | `responses[]` (`model_id`, `entities[0]`, `status`) | 각 AI 답변이 가장 앞에 부른 엔티티(`entities[0]`)를 AI별 1표로 셈. 브랜드를 지목하지 않은 답변(엔티티 0개)은 ‘답을 낸 AI’ 수에서 뺌 |
| **가져온 근거** | `responses[].citations[]` (`domain`, `url`) | 인용 링크 수를 도메인별로 합산. ‘전부/비중’ = 그 AI 인용 링크 중 최다 도메인 비율. ‘두 곳 이상 함께 인용’ = 서로 다른 AI 2곳 이상이 인용한 도메인 |
| **최근 4주 가장 많이 불린 곳** | `cells_4w.cells[]` (`model_id`, `mentions`, `trials`) | 패널 AI 6곳(`models[]`)만 합산. ‘n/4회’ = 그 AI가 4번 측정 중 이 브랜드를 부른 횟수 |
| **이번 주 가장 많이 불린 브랜드** | `/categories/{key}/matrix` `rows[].total.mentions`, `rows[].cells[]` | 4주 창의 답변 수(trials) 중 그 브랜드를 부른 답변 수. 비중 = mentions ÷ trials (예: 38/120 = 31.7%) |
| **AI 서비스별 1등 / 한 AI 쏠림** | `matrix.surfaces[].weight`, `rows[].cells[]` | 표면별 최다 언급 브랜드(동점이면 공동 1위, 전체 1위가 아니면 ‘반전’). ‘한 AI 쏠림’ = 전체 8표 이상 & 최다 AI 비중 45% 이상 |
| **인용 출처(카테고리)** | `/categories/{key}/citations` (`answers`, `types`, `domains`) | 유형 비중 = 유형별 응답 합 ÷ 전체 유형 응답 합(답변-유형 연결). 도메인 비중 = 그 도메인 응답 수 ÷ 인용이 있는 답변 수(`cited_answers` 합) |
| **순위 변동** | `/categories/{key}/rankings` (`rank`, `previous_rank`, `previous_week`) | `▲n = previous_rank − rank`. 새로 들어온 곳 = 이번 주 상위 50위에 있고 지난주 상위 50위에 없는 곳, 빠진 곳 = 그 반대 |
| **브랜드 영수증** | `/entities/{id}/overview` (`categories`, `sources`, `questions`, `co_mentions`, `trend`) + `matrix` row | 등장 비율 = 그 브랜드 mentions ÷ trials. 질문별 편차 = 그 질문의 AI별 (mentions ÷ trials) 최댓값 − 최솟값 |
| **영수증 번호** | 위 수치 전체 | `GR-<측정 월일>-<대상 코드>-<해시>` — 같은 주·같은 숫자면 같은 번호, 숫자가 바뀌면 번호도 바뀜(해시는 FNV-1a, 보안용 아님) |

- **숫자는 그대로**: 언급 수·답변 수(trials)·순위·인용 수·유형 분류는 모두 GenRank.com API 응답 값입니다. 비율·합계·순위 변동·편차만 계산식으로 나온 값이며 화면에 밝힙니다. 없는 값을 지어내지 않습니다.
- **첫 HTML에 실제 데이터(SSR)**: `/`, `/q/<slug>`, `/c/<key>`, `/b/<slug>` 모두 Cloudflare Pages Functions가 **제목·설명·canonical·페이지별 `og:image`·영수증 본문·GenRank.com 원본 링크를 첫 HTML에** 넣어 내려줍니다. JavaScript 없이 첫 HTML만 읽어도 영수증이 온전히 보입니다(숨김 자리표시 문구·로딩 스피너·오류 상자는 첫 HTML에 두지 않습니다).
- **데이터를 보여 주는 곳마다 GenRank.com 원본 링크**: 질문(`/ko-kr/q/<slug>`) · 카테고리(`/ko-kr/c/<key>`) · 브랜드(`/ko-kr/e/<slug>`) · 인용 대표 페이지. 결과마다 `출처: GenRank.com · 측정 주 · 방법론 v7.2`를 붙입니다.
- **페이지별 `og:image`**: 홈 · 카테고리 3개 · 질문 8개 · 브랜드 8개 = **20장**은 페이지마다 제목·수치를 담아 따로 그린 1200×630 PNG(`/og/*.png`)를 가리킵니다(그 밖의 페이지는 `/og.png`).
- **스냅샷 폴백**: API 키가 없거나(로컬 실행) 라이브 호출이 한도·지연으로 실패하면 2026-12-20 주 공개 API 응답 스냅샷(`lib/demo-data.mjs`)으로 같은 화면을 보여 주고, 화면에 그 사실과 오류 코드를 밝힙니다.

## 영수증과 함께 엮은 기능 (GenRank.com 데이터 밖의 기능)

| 기능 | 무엇을 하는가 |
| --- | --- |
| **한 줄 반박 질문 + 복사** | 위 숫자에서 자동 생성한 질문(“…AI마다 1등으로 꼽은 곳이 달랐어 — Aestura(…), 라운드랩(Claude), 설화수(네이버 AI탭)…”). `질문 복사` 버튼 → 클립보드. `ChatGPT에서 열기`·`Claude에서 열기` 링크는 질문을 미리 채운 채로 새 창을 엽니다(**업무 흐름** 연결) |
| **영수증 PNG 저장** | 영수증의 수치를 브라우저 `canvas`로 감열지 영수증 그림으로 다시 그려 PNG로 저장(모바일은 `navigator.share` 공유 시트). 서버로 보내지 않습니다(**기기 기능**) |
| **인쇄 / PDF** | `@media print` 전용 레이아웃으로 영수증만 종이/PDF로 출력 |
| **다음 주 영수증 알림 (.ics)** | 캘린더 앱에 매주 일요일 00:00 KST 반복 일정(`RRULE:FREQ=WEEKLY`)을 파일로 내려받아 추가(**일정** 연결) |
| **이 영수증 저장 · 지난 영수증과 비교** | 영수증 번호·측정 주·1등·첫 발견을 `localStorage`에 저장. 다음 주 에디션에서 다시 열면 “지난번 저장한 영수증과 달라진 점”을 표시(**다시 올 이유**) |
| **공유 카드 이미지** | 페이지별 `og:image`(1200×630)를 그대로 내려받아 공유 |

## 개별 주소

| 주소 | 내용 | 첫 HTML(서버 렌더)에 들어가는 것 |
| --- | --- | --- |
| `/` | 홈 — 영수증 발급기. 이번 주 대표 질문 영수증 + 고민(질문 8개)·카테고리 선택 | 대표 질문 영수증 전체(발견·1등·인용·4주·반박 질문) · 칩 링크들 · og:image |
| `/q/<question-slug>` | **질문 영수증** (질문 8개: 기초 화장품 · 민감성 피부 · 가성비 · 20대 스킨케어 · 안티에이징 · 클렌징 · 남자 화장품 · 더마) | `<title>`·description·canonical·페이지별 og:image·h1(질문)·영수증(발견·AI별 1등·인용 출처·도메인·4주·반박 질문)·GenRank 질문/카테고리/브랜드 링크 |
| `/c/<category-key>` | **카테고리 영수증** (스킨케어 · 클렌징 · 남성 화장품) | 발견(반전·쏠림·인용 유형·주간 변동)·가장 많이 불린 브랜드·AI별 1등·한 AI 쏠림·인용 출처·순위 변동·Top 50 입출·반박 질문·GenRank 카테고리/브랜드 링크 |
| `/b/<brand-slug>` | **브랜드 영수증** (대표 8개 브랜드 + 그 밖의 GenRank 엔티티는 라이브에서 열림) | 등장 횟수·AI별 등장 횟수·질문별 등장률·인용 출처·함께 불린 브랜드·4주 추이·반박 질문·GenRank 브랜드/카테고리/질문 링크 |
| `/og/*.png` · `/og.png` | 1200×630 Open Graph 이미지 20장 + 기본 1장 | `scripts/build-og-data.mjs` → `scripts/og-pages.py` |
| `/robots.txt` · `/sitemap.xml` | 색인 허용 · 홈+카테고리 3+질문 8+브랜드 8 URL 목록 | — |

## 실행 방법

### 1) API 키 없이 바로 보기 (스냅샷 모드)

```bash
node server.mjs          # Node 18 이상, 설치할 의존성 없음
# → http://localhost:8787
```

`GENRANK_API_KEY`가 없으면 **스냅샷 모드**로 뜹니다. 2026-12-20 주 GenRank.com API v2 응답으로 만든 `lib/demo-data.mjs`(질문 8 · 카테고리 3 · 브랜드 8)로 홈·`/q/…`·`/c/…`·`/b/…`를 그대로 써 볼 수 있습니다. 화면에 스냅샷 사실을 밝히는 띠가 표시됩니다.

### 2) 실제 GenRank.com API로 실행

1. API 키 발급: <https://www.genrank.com/api-key> — Google 로그인(한국어 페이지는 휴대전화 문자 확인 1회) 후 무료 발급. 키는 `grk_`로 시작하며 한 번만 보여 줍니다.
2. `.env` 파일에 키 넣기 (`.env`는 `.gitignore`에 들어 있어 저장소에 올라가지 않습니다):

```bash
cp .env.example .env
# .env  →  GENRANK_API_KEY=grk_...
node server.mjs
```

3. 확인:

```bash
curl -s http://localhost:8787/api/status                      # "mode":"live" 이면 연결됨
curl -s http://localhost:8787/ | head -c 2000                  # 홈 첫 HTML에 이번 주 영수증
node scripts/test.mjs                                          # 자체 점검 37개
GENRANK_API_KEY=grk_... node scripts/live-check.mjs            # 실제 API로 질문·카테고리·브랜드 영수증 점검
```

> 개발 트랙 참가 등록을 마친 키는 결과 발표까지 한도가 올라갑니다(일요일 KST는 기본 한도). 화면의 한도 표기는 응답 헤더 값을 그대로 보여 줍니다.

### 3) Cloudflare Pages 배포 (Functions 포함)

- 프로젝트 만들기 → **Git 저장소 연결** → Build command: *(비움)* · Build output directory: `public` · Functions directory: `functions`
- **Settings → Variables and Secrets → Add**: `GENRANK_API_KEY` = `grk_...` (Secret) → 재배포
- `main` 브랜치에 푸시하면 자동 재배포됩니다. `functions/index.js`가 `/`를, `functions/q|b|c/[slug].js`가 개별 페이지를, `functions/api/[[path]].js`가 `/api/*`를 처리합니다.

Node 호스트(Render · Railway · Fly.io 등)라면 `node server.mjs`를 그대로 실행하고 `GENRANK_API_KEY`만 환경변수로 넣으면 됩니다(`server.mjs`도 같은 SSR 라우트를 처리).

## 구조

```
public/
  index.html            정적 폴백 홈 (배포에서는 functions/index.js의 SSR 홈이 / 를 처리)
  styles.css            감열지 영수증 스타일 (고정색·점선·톱니, 그라데이션 없음, Pretendard 번들, 인쇄용 @media print)
  render.mjs            HTML 렌더러 — 영수증(질문·카테고리·브랜드)·홈·404·셸 (서버 SSR과 같은 마크업)
  ux.js                 복사 · 영수증 PNG(canvas) · 인쇄 · .ics 일정 · 저장/지난 영수증 비교
  og.png · og/*.png     페이지별 Open Graph 이미지 20장 + 기본 1장
  robots.txt · sitemap.xml · favicon.svg · 404.html
  fonts/PretendardVariable.woff2  (SIL Open Font License 1.1, NOTICE.md 참고)
lib/
  genrank.mjs           GenRank.com API 클라이언트(TTL 캐시·ETag/304·타임아웃) · 영수증 조회(라이브/스냅샷 폴백) · /api/* 핸들러
  receipt.mjs           영수증 계산 (순수 함수): computeQuestionReceipt · computeCategoryReceipt · computeBrandReceipt
                        · 영수증 번호 · 다음 에디션(D-day) · GenRank.com 원본 URL
  pages.mjs             / · /q/ · /c/ · /b/ SSR 라우터 (제목·설명·canonical·페이지별 og:image·404/오류)
  og.mjs                페이지별 og:image 표 (20장 → /og/*.png, 그 밖은 /og.png)
  demo-data.mjs         스냅샷(DEMO)용 2026-12-20 주 계산 결과 (scripts/build-demo-data.mjs 가 생성)
server.mjs              Node 서버 (정적 파일 + /api/* + SSR 라우트, 의존성 0)
functions/
  index.js              Cloudflare Pages Function — 홈 / (SSR)
  api/[[path]].js       Cloudflare Pages Function — /api/*
  q/[slug].js · c/[slug].js · b/[slug].js  Cloudflare Pages Function — 개별 SSR 페이지
scripts/
  test.mjs              37개 자체 점검 (영수증 계산 · SSR · 라이브 경로 · 폴백 · 캐시/ETag/429 · API · README · 스크린샷)
  live-check.mjs        API 키로 실제 연결 확인
  build-demo-data.mjs   스냅샷 생성(개발용)
  build-og-data.mjs · og-pages.py  페이지별 og:image 생성(개발용)
docs/screenshots/       2026-12-23 라이브 화면 스크린샷 4장 (Playwright Chromium, 1280·390px)
```

### 서버 API (우리 서버)

| 경로 | 하는 일 |
| --- | --- |
| `GET /api/status` | 모드(live/demo), 이번 주 측정 주·상태, 질문 8개·카테고리 3개 목록 |
| `GET /api/question?slug=` | 질문 영수증 데이터(JSON) — `/q/<slug>`와 같은 객체 |
| `GET /api/category?key=` | 카테고리 영수증 데이터(JSON) |
| `GET /api/brand?slug=` | 브랜드 영수증 데이터(JSON) |

브라우저 스크립트는 `/api/*`를 부르지 않습니다(모든 화면은 SSR HTML). GenRank.com API는 CORS 헤더가 없어 브라우저에서 직접 부를 수 없고, 키가 페이지에 노출되면 안 되기 때문에 **모든 GenRank.com 호출은 서버에서** 일어납니다.

## GenRank.com API를 어떻게 쓰나 (실제 요청 경로 · 예시)

- **Base URL**: `https://www.genrank.com/api/v2` · 모든 라우트 **GET**
- **인증 헤더**: `Authorization: Bearer $GENRANK_API_KEY` · **모든 요청에 `language=ko`**

| 하는 일 | 실제 요청 (예시 값) | 쓰는 곳 | 캐시 |
| --- | --- | --- | --- |
| 이번 주 측정 상태 | `GET /runs?language=ko&scope=national&weeks=1` | `/api/status` | 5분 |
| 질문 결과(답변별 엔티티·인용·4주 cells) | `GET /questions/{slug}/results?language=ko` — 예: `GET /questions/beauty-skincare-best-general-4/results?language=ko` | `/q/<slug>`, 홈 | 12시간 |
| 카테고리 matrix (AI 서비스별 언급) | `GET /categories/{key}/matrix?language=ko&limit=15` — 예: `GET /categories/products-beauty-skincare/matrix?language=ko&limit=15` (브랜드 페이지는 `&pin={id}` 1개) | `/c/<key>`, `/b/<slug>` | 12시간 |
| 카테고리 인용 출처 | `GET /categories/{key}/citations?language=ko&limit=20&urls=2` | `/c/<key>` | 12시간 |
| 카테고리 순위(지난주 대비) | `GET /categories/{key}/rankings?language=ko&limit=50` · 지난주: `…&week=2026-12-13` (`previous_week`) | `/c/<key>` | 12시간 |
| 브랜드 개요 | `GET /entities/{id}/overview?language=ko` — 예: `GET /entities/aestura-2/overview?language=ko` | `/b/<slug>` | 12시간 |
| (지원 슬러그가 아닐 때) 브랜드 검색 | `GET /entities/search?language=ko&q=…&limit=8` | `/b/<slug>` 폴백 | 24시간 |

- **호출 흐름**
  - `/q/<slug>` · 홈: `questions/{slug}/results` 1회
  - `/c/<key>`: `matrix` + `citations` + `rankings` 병렬 3회 → `rankings?week={previous_week}` 1회 (최대 4회)
  - `/b/<slug>`: `overview` 1회 → 대표 카테고리 `matrix?limit=15&pin={id}` 1회 (최대 2회)
- **응답 필드 (실제 필드, 2026-12-20 주)**

```json
// GET /questions/{slug}/results?language=ko (발췌)
{ "question": { "slug": "beauty-skincare-best-general-4", "text": "기초 화장품 브랜드 추천해 줘", "status": "active", "categories": ["products-beauty-skincare"] },
  "week_start": "2026-12-20", "methodology_version": "7.2",
  "models": [{ "model_id": "openai/gpt-6-luna", "name": "GPT-6 Luna", "weight": 0.25 }],
  "responses": [{ "model_id": "serpapi/naver-ai-mode", "status": "ok",
                  "entities": [{ "slug": "설화수", "name": "설화수", "rank": 1 }],
                  "citations": [{ "url": "https://product.shopping.naver.com/…", "domain": "product.shopping.naver.com" }] }],
  "cells_4w": { "from_week": "2026-11-29", "to_week": "2026-12-20",
                "cells": [{ "entity_id": "…", "model_id": "openai/gpt-6-luna", "trials": 4, "mentions": 4 }] } }

// GET /categories/{key}/matrix?language=ko&limit=15 (발췌)
{ "meta": { "methodology_version": "7.2", "week_start": "2026-12-20" }, "window": { "from_week": "2026-11-29", "to_week": "2026-12-20" },
  "surfaces": [{ "model_id": "openai/gpt-6-luna", "name": "GPT-6 Luna", "role": "scored", "weight": 25 }],
  "rows": [{ "slug": "aestura-2", "name": "Aestura", "rank": 1,
             "cells": [{ "model_id": "openai/gpt-6-luna", "trials": 20, "mentions": 10 }], "total": { "trials": 120, "mentions": 38 } }] }

// GET /categories/{key}/citations?language=ko (발췌)
{ "week_start": "2026-12-20", "answers": [{ "model_id": "serpapi/naver-ai-mode", "asked": 5, "answers": 5, "cited_answers": 5 }],
  "types": [{ "type": "shopping", "by_model": [{ "model_id": "serpapi/naver-ai-mode", "responses": 5, "answers": 5 }] }],
  "domains": [{ "domain": "product.shopping.naver.com", "type": "shopping", "responses": 5, "questions": 5, "models": 1 }] }

// GET /categories/{key}/rankings?language=ko&limit=50 (발췌)
{ "week_start": "2026-12-20", "previous_week": "2026-12-13", "total": 285,
  "rankings": [{ "slug": "라네즈", "name": "라네즈 (Laneige)", "rank": 16, "previous_rank": 24 }] }
```

- **우리 `/api/question` 응답 발췌 (2026-12-20 실제 응답)**

```json
{ "ok": true, "type": "question", "receiptNo": "GR-1220-09CA-F298", "week": "2026-12-20",
  "question": { "slug": "beauty-skincare-best-general-4", "text": "기초 화장품 브랜드 추천해 줘", "genrankUrl": "https://www.genrank.com/ko-kr/q/beauty-skincare-best-general-4" },
  "firstVotes": [{ "name": "Aestura", "count": 4, "models": ["Gemini 3.5 Flash-Lite", "GPT-6 Luna", "Google AI Overviews", "Naver AI Briefing"] },
                 { "name": "라운드랩", "count": 1, "models": ["Claude Haiku 5.5"] }, { "name": "설화수", "count": 1, "models": ["Naver AI Tab"] }],
  "distinctFirst": 3, "citations": { "total": 29, "distinctDomains": 15, "sharedCount": 1,
    "sinks": [{ "modelName": "Naver AI Tab", "domain": "product.shopping.naver.com", "count": 10, "total": 10, "share": 100 }] } }
```

- **캐시로 한도 안에 머묾**: 프로세스 메모리 TTL 캐시(질문 결과·matrix·citations·rankings·overview 12시간, 검색 24시간, runs 5분)와 `ETag`/`If-None-Match`(304면 저장해 둔 응답 재사용 → 다음 주 측정이 갱신되면 200으로 새 값).
- **표기**: 영수증 머리·발 아래에 `측정 주`·방법론 버전·최근 4주 창, **"출처: GenRank.com"**, 질문·카테고리·브랜드·인용 페이지별 **GenRank.com 원본 링크**를 표시합니다. `scope`는 national만, `language=ko`만 사용합니다.
- **하지 않는 것**: 사이트 화면 긁기, 키 공유·다중 계정, 지수 전체 재배포(요약·계산 결과만 보여 주고 원본 페이지로 링크), GenRank.com의 보증·추천처럼 보이는 표현.

### 빈 결과 · 느린 응답 · API 오류 안내

| 상황 | 서버/화면 동작 |
| --- | --- |
| 질문 결과 0건(응답 없음) | 영수증의 해당 자리에 “이번 주에는 1등으로 지목된 브랜드가 없습니다 / 이번 주 답변에는 인용 링크가 없었습니다” 같은 **빈 결과 안내 문구**를 표시(`rcpt-empty`) |
| 인용·순위 데이터 없음(카테고리) | 그 섹션을 통째로 빼고 나머지를 계산 (`computeCategoryReceipt` → `citations: null`·`movers: null`) |
| 검색 결과 0건(브랜드 슬러그 폴백) | `/api` 404 + “GenRank.com에서 그 브랜드·카테고리·질문을 찾지 못했어요” |
| 없는 질문·브랜드·카테고리(404) | 개별 페이지 404 + “그 질문·브랜드·카테고리를 찾지 못했어요”와 홈 링크 (`noindex`) |
| 분당 한도(429 `RATE_LIMITED`)·일/월 한도(429 `QUOTA_EXCEEDED`) | SSR 페이지는 스냅샷이 있는 페이지면 **폴백 안내 띠**(오류 코드·새로고침 안내)와 함께, 없으면 503 “데이터를 불러오지 못했어요. GenRank.com API 호출이 잠시 몰렸거나 한도를 다 썼습니다…” |
| 응답 지연(9초 타임아웃) | 504 `UPSTREAM_TIMEOUT` → “GenRank.com 응답이 느려요. 잠시 후 다시 시도해 주세요.” |
| API 인증 오류(401/403)·500·네트워크 | 502/503 안내 + 오류 코드 표시 |
| 파라미터 없음(우리 `/api`) | 400 `MISSING_PARAM` (“slug 파라미터가 필요해요.”), GET 외 405 |

## 숫자를 읽는 법과 한계

- **AI 서비스별 언급** = 그 카테고리 질문에 대한 최근 4주 응답 `trials`개 중 해당 AI 서비스가 그 브랜드 이름을 부른 답변 수입니다. 스킨케어(질문 5개 × 4주)는 AI 서비스마다 답변 20개, 클렌징(질문 6개 × 4주)은 24개.
- **GenRank.com 점수**는 AI가 브랜드를 더 자주, 더 앞에서 언급한 정도를 합산한 값으로 상한이 없어 **같은 카테고리 안에서만** 비교해야 합니다. 그래서 표(언급 수)가 더 많은 브랜드가 순위는 낮을 수 있습니다(화면에 적어 둠).
- **‘1등으로 꼽은 곳’**은 각 AI 답변의 `entities[0]`(그 답변이 가장 앞에 부른 엔티티)입니다. GenRank.com의 공식 ‘1위’와는 다른, 이 서비스가 응답에서 읽은 값입니다.
- **인용 링크 수**는 같은 도메인을 여러 번 인용하면 링크마다 셈합니다. 유형(`types`)은 답변 하나가 같은 유형의 사이트를 여러 개 인용해도 한 번만 셉니다(GenRank.com 문서).
- **주차**: GenRank.com 한국어 지수는 매주 일요일 00:00 KST에 새 주차가 시작됩니다(`week_start` = 그 일요일). 화면의 ‘다음 에디션 D-day’는 이 주차 경계까지 남은 날입니다.
- **Top 50 입출**은 ‘지난주 상위 50위에 없던 곳’을 말합니다(그 위 순위에도 없던 완전 신규라는 뜻이 아닙니다). `previous_rank`가 null인 행은 ‘비교 불가’로 따로 안내합니다.
- AI 추천은 **제품 품질이나 판매량 순위가 아닙니다.** 표본이 작으면 한 칸 차이는 우연일 수 있습니다. 이 서비스는 GenRank.com 개발·영상 공모전 2027 참가작이며 GenRank.com의 공식 서비스가 아닙니다.

## 개인정보·비밀값

- `GENRANK_API_KEY`는 서버 환경변수(Cloudflare Pages Secret)로만 쓰고 저장소·화면·테스트·문서에 쓰지 않습니다. 테스트의 가짜 키는 `grk_test_key` 플레이스홀더뿐입니다.
- 저장한 영수증은 **브라우저 `localStorage`에만** 저장되고 서버로 보내지 않습니다(ux.js에는 `fetch` 호출이 없습니다).
- PNG·.ics는 브라우저에서 만들어 기기로 바로 내려받으며 외부로 전송하지 않습니다.
- 저장소·스크린샷에 개인 실명·병원명·개인 이메일을 넣지 않습니다.

## AI 도구 · 외부 자산

- **AI 도구**: Anthropic Claude를 코드·문서 초안 작성과 리뷰, 테스트 케이스 작성에 사용했습니다. 기획·요구사항·검증·수정·제출은 직접 했습니다. (대회 규정에 따라 쓴 도구와 범위를 밝힙니다.)
- **외부 코드**: 사용하지 않았습니다. 외부 런타임 의존성도 없습니다(Node 내장 모듈과 브라우저 표준 API만 사용).
- **글꼴**: Pretendard Variable — SIL Open Font License 1.1, 저작권 Kil Hyung-jin ([orioncactus/pretendard](https://github.com/orioncactus/pretendard)). `public/fonts/NOTICE.md` 참고.
- **데이터**: GenRank.com API v2. 출처: GenRank.com.

## 라이선스

이 저장소의 코드는 MIT 라이선스로 공개합니다. (안에 포함된 Pretendard 글꼴은 별도로 SIL OFL 1.1을 따릅니다.)
