# AI 진열장 플레이북 — AI 서비스 6곳의 사각지대와 역전 순서, 이번 주 액션까지

**AI 답변은 브랜드의 새 진열장이 됐지만, 어느 AI 서비스가 우리 브랜드를 빼먹고 있는지는 보이지 않습니다.**
**AI 진열장 플레이북**은 두 브랜드 이름을 넣으면 GenRank.com API v2 데이터로 AI 서비스 6곳(ChatGPT · 네이버 AI 브리핑 · Claude · Gemini · 구글 AI 개요 · 네이버 AI탭)의 진열장을 나란히 놓고,
① **사각지대(Shelf-Gap)** ② **역전 우선순위(Flip Priority)** ③ **이번 주 액션 플랜(복사 가능한 콘텐츠 브리프·체크리스트·다음 에디션 D-day)** 을 계산하는 웹 도구입니다.

- 데이터: **GenRank.com API v2** · 출처: **GenRank.com**
- 라이브 주소: <https://genrank-six-panel.pages.dev>
- 대표 개별 페이지
  - 비교: <https://genrank-six-panel.pages.dev/vs/aestura-2-vs-%ED%86%A0%EB%A6%AC%EB%93%A0>
  - 브랜드: <https://genrank-six-panel.pages.dev/b/aestura-2>
  - 카테고리: <https://genrank-six-panel.pages.dev/c/products-beauty-skincare>
- 한국어 지수(`language=ko`) 기준, Node 18+ / 런타임 의존성 0개

## 쓰는 순간 — 누가, 언제, 무엇을 하려고 여는가

- **쓰는 사람**: 스킨케어·뷰티 브랜드의 마케터·콘텐츠 담당자. (AI 검색·챗봇 답변에 브랜드가 불리는지가 신규 유입의 한 축이 된 팀.)
- **여는 순간**: **주간 마케팅 미팅 전 1분**, 새 시즌 프로모션·신제품 캠페인을 시작하기 전, 광고비를 집행하기 전에 "이번 주 AI 진열장에서 우리가 어디 빠졌고 어디부터 뒤집을지"를 정할 때.
- **1초 만에 쓰는 법**: 홈(`/`)을 열면 **이번 주 실제 비교 결과**(기본: 스킨케어 1위 Aestura vs 2위 토리든)가 첫 HTML부터 바로 보입니다. `이번 주 액션 플랜` → `역전 우선순위` → `AI 표면별 사각지대` → `질문별 사각지대` → `판정 근거` 순서로 읽고, 오늘 할 일부터 하면 됩니다.
- **다시 올 이유**: ① `이 비교 저장`을 누르면 이 브라우저에 저장되고, 다음 주 에디션에 다시 열면 **저장한 수치 대비 달라진 점**(완전 사각지대·역전 1순위·필요한 추가 언급 수)을 보여 줍니다. ② 상단에 **다음 에디션 D-day**(GenRank.com 한국어 지수는 매주 일요일 00:00 KST 새 주차)가 표시됩니다.
- **결과를 보고 바로 하는 일**: ① **콘텐츠 브리프 복사** — 1순위 표면·질문별 사각지대를 겨냥한 브리프를 클립보드로 복사 ② **이번 주 체크리스트** — 체크 상태를 브라우저에 저장 ③ **액션 플랜 전체 복사** ④ **GenRank.com 질문·브랜드·카테고리 원본 링크**로 근거 확인.

### 무엇이 다른가요

순위를 표·차트로 다시 그리거나 "AI마다 추천이 같은지 다른지" 견주는 데서 멈추지 않습니다. GenRank.com의 **카테고리 matrix**(AI 서비스별 언급 답변 수 · 답변 수 · 가중치)와 **엔티티 overview**(카테고리 순위 · 함께 불린 브랜드 · 인용 출처 · 상위 질문)를 엮어, 마케터가 바로 쓸 수 있는 **다음 행동의 순서**와 **콘텐츠 브리프**를 계산합니다.

| 계산 결과 | 쓰는 GenRank.com 데이터 | 계산 방식(화면에 함께 표기) |
| --- | --- | --- |
| **역전 우선순위 (Flip Priority)** | `matrix.surfaces`(AI 서비스별 가중치·답변 수) × 두 브랜드의 `mentions` | 기준 브랜드가 앞서지 못한 AI 표면을 ① **필요한 추가 언급 수**(경쟁사 언급 − 우리 언급 + 1, 동점·둘 다 0은 1)가 적을수록 ② 가중치 비중이 클수록 먼저 |
| **AI 표면별 사각지대** | `matrix.rows[].cells` | 우리는 0개 답변인데 경쟁 브랜드는 1개 이상 언급된 표면 = '완전 사각지대', 그 밖에 뒤짐·동점·둘 다 0 구분 |
| **카테고리 역전 우선순위** | `overview.categories`(두 브랜드 공통 카테고리의 순위·전체 브랜드 수) | 공통 카테고리별 순위 격차. 뒤진 카테고리 중 격차가 작은 순 |
| **인용 출처 사각지대** | `overview.sources`(답변이 인용한 사이트·인용 답변 수) | 경쟁사에는 인용됐는데 기준 브랜드에는 없는 출처 (브랜드 `website` 도메인과 같으면 '자사 사이트'로 표시) |
| **질문별 사각지대** | `overview.questions`(상위 질문별 AI 모델 언급 수) | 두 브랜드 모두의 상위 질문 중 같은 질문에서 경쟁사가 더 많이 불린 AI 표면 |
| **동반 언급 격차** | `overview.co_mentions`(상위 3개) | 경쟁사와 자주 함께 불린 브랜드 중 우리 상위 3개에 없는 곳 |
| **이번 주 액션 플랜** | 위 계산 + `meta.week_start`(주차) | 오늘(1순위 표면) → 이번 주(질문·인용 출처) → 틈새(카테고리) → 다음 에디션(일요일 00:00 KST, D-day). 각 단계에 복사 가능한 브리프와 체크리스트 |

- **숫자는 그대로**: 언급 수, 답변 수(trials), 순위, 점수, 인용 답변 수, 함께 불린 횟수는 모두 GenRank.com API 응답 값입니다. '필요한 추가 언급 수'만 계산식으로 나온 계획용 수치이며 화면에 공식을 밝힙니다. 없는 값을 지어내지 않습니다.
- **첫 HTML에 실제 데이터(SSR)**: 홈 `/`과 `/b/<브랜드-slug>`, `/vs/<A-slug>-vs-<B-slug>`, `/c/<카테고리-key>` 모두 Cloudflare Pages Functions가 **제목·설명·canonical·`og:image`·표·수치·GenRank.com 원본 링크·액션 플랜을 첫 HTML에** 넣어 내려줍니다. JavaScript 없이 첫 HTML만 읽어도 이번 주 결과가 온전히 보입니다(숨김 자리표시 문구·로딩 스피너·오류 상자는 첫 HTML에 두지 않고, 필요한 순간에만 JS가 만듭니다).
- **데이터를 보여 주는 곳마다 GenRank.com 원본 링크**: 표·섹션마다 `출처: GenRank.com · 측정 주 · 방법론 v…`와 **카테고리(`/ko-kr/c/<key>`) · 브랜드(`/ko-kr/e/<slug>`) · 질문(`/ko-kr/q/<slug>`)** 원본 링크를 붙입니다.
- **페이지별 `og:image`**: 홈·예시 비교 4개·예시 브랜드 7개·대표 카테고리 2개는 페이지마다 제목·수치를 담아 따로 그린 1200×630 PNG(`/og/*.png`)를 가리킵니다(그 밖의 페이지는 `/og.png`).
- **대표 카테고리 자동 선택**: 두 브랜드가 함께 순위에 오른 카테고리 중 브랜드 수가 가장 적은 곳(예: 클렌징 59위·39위)이 아니라, **두 브랜드가 모두 높은 순위에 오른 업종 카테고리**(스킨케어 1위·2위)를 먼저 고릅니다. 홈의 카테고리 칩으로 언제든 바꿀 수 있습니다.
- **스냅샷 폴백**: API 키가 없거나(로컬 실행) 라이브 호출이 한도·지연으로 실패하면 2026-51 공개 페이지 스냅샷(일부)으로 같은 화면을 보여주고, 화면에 그 사실과 오류 코드를 밝힙니다.

### 화면

| 첫 화면 | 비교 플레이북(SSR `/vs/…`) |
| --- | --- |
| ![첫 화면](docs/screenshots/01-landing.png) | ![비교 플레이북](docs/screenshots/02-verdict-desktop.png) |

![AI 표면별 사각지대와 카테고리 역전 우선순위](docs/screenshots/03-shelf-gap-desktop.png)

> 위 스크린샷은 2026-12-22 라이브 배포에서 찍은 것입니다. 2026-12-23 개편(홈 SSR·액션 플랜·페이지별 og:image) 이후 화면은 라이브 주소에서 직접 볼 수 있습니다.

### 정보 순서 · 여백 · 글꼴 · 색 (이 서비스를 위해 정한 것)

1. **읽는 순서 = 행동 순서**: (1) 이번 주 액션 플랜 — 오늘·이번 주·틈새·다음 에디션 (2) 역전 우선순위 표 (3) AI 표면별 사각지대 (4) 카테고리 격차 (5) 인용 출처·질문별 격차 (6) 판정 근거. 근거는 결론 뒤에 둡니다.
2. **색은 뜻만 나릅니다**: 종이색 바탕(`#f4f1e8`)·먹색 글자(`#14150f`) 위에 A=초록(`#1b5b44`), B=주황(`#b0411c`), 형광펜 노랑(`#f2cc4b`)만. 그라데이션·유리 상자·이모지 아이콘·색 띠 카드·숫자 상자 격자를 쓰지 않습니다(테스트로 강제).
3. **표는 규칙선만**: 표·섹션은 1px 규칙선과 각진 면으로 나눕니다. 완전 사각지대 행만 옅은 주황 바탕으로 표시합니다.
4. **글꼴**: Pretendard Variable(번들, SIL OFL 1.1) 한 가지. 제목 800~900, 본문 400~500, 표 숫자는 `tabular-nums`.
5. **모바일 390px**: 칩·표는 가로 스크롤(`.table-wrap`), 입력칸은 세로 1열, 브리프 상자는 줄바꿈 유지. 데스크톱 1280px과 모바일 390px에서 실제 렌더를 확인했습니다(콘솔 오류 0).
6. **여백**: 홈은 히어로(약 200px) → 검색 칸 → 바로 결과. 설명을 길게 두지 않고 결과가 첫 화면 바로 아래에서 시작합니다.

### 개별 주소

| 주소 | 내용 | 서버 렌더에 포함되는 것 |
| --- | --- | --- |
| `/` | 홈 — 이번 주 기본 비교(SSR)·두 브랜드 검색·자동완성·카테고리 링크·저장한 비교 | 첫 HTML에 기본 비교의 액션 플랜·표·수치·GenRank.com 원본 링크 |
| `/vs/<a-slug>-vs-<b-slug>` | 두 브랜드 역전 플레이북. `?me=a\|b` 기준 브랜드, `?category=<key>` 카테고리 | `<title>`·`description`·`canonical`·페이지별 `og:image`·`h1`·액션 플랜·역전 순위 표·AI 표면별 사각지대 표·카테고리 표·인용 출처·질문(GenRank 질문 링크)·판정 근거 |
| `/b/<slug>` | 브랜드 사각지대 페이지. 대표 카테고리 기준 | 브랜드 요약, 이번 주 액션 플랜, 역전 순위, 표면별 사각지대, 질문별 사각지대(GenRank 질문 링크), 카테고리 순위 |
| `/c/<category-key>` | 카테고리 진열장 사각지대 순위(상위 15개 브랜드) | 표면별 포화도(비어 있는 진열대), 브랜드별 완전 사각지대 표면·표면 격차(브랜드별 GenRank 링크) |
| `/og.png` · `/og/*.png` | 1200×630 Open Graph 이미지(고정색 편집 디자인, 그라데이션·이모지 없음) | `scripts/og-image.py`(기본) · `scripts/og-pages.py`(페이지별 14장, `scripts/og-data.json` 기준) |
| `/robots.txt` · `/sitemap.xml` | 색인 허용 · 홈+대표 비교/브랜드/카테고리 URL 목록 | — |

## 실행 방법

### 1) API 키 없이 바로 보기 (스냅샷 모드)

```bash
node server.mjs          # Node 18 이상, 설치할 의존성 없음
# → http://localhost:8787
```

`GENRANK_API_KEY`가 없으면 **스냅샷 모드**로 뜹니다. 2026-12-18에 GenRank.com 공개 페이지에서 직접 확인한 **2026-51 에디션(2026-12-13, 방법론 v7.1) 스킨케어 카테고리 상위 15개 브랜드의 일부 값**(`lib/demo-snapshot.mjs`)으로 홈·`/vs/…`·`/b/…`·`/c/products-beauty-skincare`를 그대로 써 볼 수 있습니다. 화면에 스냅샷 사실을 밝히는 안내 띠가 표시됩니다.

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
curl -s http://localhost:8787/api/status        # "mode":"live" 이면 연결됨
curl -s http://localhost:8787/ | head -c 2000   # 홈 첫 HTML에 이번 주 비교 결과·표·GenRank 링크
GENRANK_API_KEY=grk_... node scripts/live-check.mjs   # 실제 API 몇 회로 검색→overview→matrix→플레이북까지 점검
node scripts/test.mjs                           # 자체 점검 29개 (스냅샷·플레이북·SSR 홈·페이지별 og·폴백·라이브 경로·README)
```

> 개발 트랙 참가 등록을 마친 키는 결과 발표까지 분당 30 · 하루 1,000 · 월 10,000회로 한도가 올라갑니다(일요일 KST는 기본 한도). 기본 키는 분당 10 · 하루 100 · 월 1,000회입니다. 화면의 한도 표기는 키 종류에 따라 달라질 수 있어 응답 헤더 값을 그대로 보여 줍니다.

### 3) Cloudflare Pages 배포 (Functions 포함)

- 프로젝트 만들기 → **Git 저장소 연결** → Build command: *(비움)* · Build output directory: `public` · Functions directory: `functions`
- **Settings → Variables and Secrets → Add**: `GENRANK_API_KEY` = `grk_...` (Secret) → 재배포
- `main` 브랜치에 푸시하면 자동 재배포됩니다. `functions/index.js`가 `/`를, `functions/vs|b|c/…`가 개별 페이지를, `functions/api/[[path]].js`가 `/api/*`를 처리합니다.
- 배포 주소에서 확인: `/` 첫 HTML에 이번 주 표·수치(SSR), `/api/status`가 `{"mode":"live", ...}`, `/vs/…`·`/b/…`·`/c/…`는 서버 렌더 HTML, `/og.png`·`/og/*.png`·`/robots.txt`·`/sitemap.xml`은 정적 파일.

Node 호스트(Render · Railway · Fly.io 등)라면 `node server.mjs`를 그대로 실행하고 `GENRANK_API_KEY`만 환경변수로 넣으면 됩니다(`server.mjs`도 같은 SSR 라우트를 처리).

## 구조

```
public/
  index.html            정적 폴백 홈 (배포에서는 functions/index.js의 SSR 홈이 / 를 처리)
  styles.css            편집 디자인 스타일 (고정색·규칙선, 그라데이션/유리 상자 없음, Pretendard 번들)
  app.js                검색 콤보박스 · URL 상태 · 결과 렌더 (바닐라 JS, render.mjs 재사용)
  ux.js                 복사 버튼 · 체크리스트 · 저장한 비교(localStorage) · 재방문 비교 (모든 페이지 공용)
  render.mjs            HTML 렌더러 — 서버 SSR과 브라우저가 같은 마크업을 씁니다 (renderHomePage 포함)
  og.png                1200×630 기본 Open Graph 이미지
  og/*.png              페이지별 Open Graph 이미지 14장 (홈·비교 4·브랜드 7·카테고리 2)
  robots.txt · sitemap.xml
  favicon.svg · 404.html
  fonts/PretendardVariable.woff2  (SIL Open Font License 1.1, NOTICE.md 참고)
lib/
  genrank.mjs           GenRank.com API 클라이언트(TTL 캐시·ETag/304·타임아웃) · 카테고리 고르기 · 표심 · 데이터 조회
                        · /api/status · /api/search · /api/battle 핸들러 · 스냅샷 프로바이더
  playbook.mjs          사각지대·역전 우선순위 계산 (순수 함수): computePlaybook · computeBrandGap · computeCategoryGap
                        · GenRank.com 원본 URL 만들기(브랜드·카테고리·질문)
  pages.mjs             /·/b/·/vs/·/c/ SSR 라우터 (제목·설명·canonical·페이지별 og:image·오류/폴백 페이지)
  og.mjs                페이지별 og:image 표 (대표 페이지 → /og/*.png, 그 밖은 /og.png)
  demo-snapshot.mjs     스냅샷용 2026-51 스킨케어 스냅샷(일부)
server.mjs              Node 서버 (정적 파일 + /api/* + SSR 라우트, 의존성 0)
functions/
  index.js              Cloudflare Pages Function — 홈 / (SSR)
  api/[[path]].js       Cloudflare Pages Function — /api/*
  b/[slug].js · vs/[pair].js · c/[slug].js  Cloudflare Pages Function — 개별 SSR 페이지
scripts/
  test.mjs              29개 자체 점검 (스냅샷 · 플레이북 · 카테고리 선택 · SSR 홈/개별 페이지 · 페이지별 og 이미지 · 폴백 · 캐시/ETag/429 · 라이브 경로 · README)
  live-check.mjs        API 키로 실제 연결 확인
  og-image.py           og.png 생성 스크립트 (개발용, Pillow+fonttools)
  og-pages.py           페이지별 og/*.png 생성 스크립트 (scripts/og-data.json 기준)
  og-data.json          페이지별 og 이미지 문구·수치 (2026-12-23 라이브 API 응답 기준)
```

### 서버 API (우리 서버)

| 경로 | 하는 일 |
| --- | --- |
| `GET /api/status` | 모드(live/demo), 이번 주 측정 주·상태, 남은 한도, 예시 목록 |
| `GET /api/search?q=` | `GET /entities/search?language=ko&q=…` 중계 (24시간 캐시) |
| `GET /api/battle?a=&b=&category=` | 두 브랜드 overview 2회 + 카테고리 matrix 1회로 표심·플레이북 조립 (12시간 캐시). 응답에 `playbook`(기본 기준)과 `playbooks.a`·`playbooks.b`, `defaultFocus` 포함 |

브라우저는 우리 서버의 `/api/*`만 부릅니다. GenRank.com API는 CORS 헤더가 없어 브라우저에서 직접 부를 수 없고, 키가 페이지에 노출되면 안 되기 때문에 **모든 GenRank.com 호출은 서버에서** 일어납니다.

## GenRank.com API를 어떻게 쓰나 (실제 요청 경로 · 예시)

- **Base URL**: `https://www.genrank.com/api/v2` · 모든 라우트 **GET**
- **인증 헤더**: `Authorization: Bearer $GENRANK_API_KEY` · **모든 요청에 `language=ko`**
- **요청 경로 전체**

| 하는 일 | 실제 요청 (예시 값) | 쓰는 곳 | 캐시 |
| --- | --- | --- | --- |
| 이번 주 상태 | `GET /runs?language=ko&scope=national&weeks=1` | `/api/status`, 홈 에디션 표시 | 5분 |
| 브랜드 검색 | `GET /entities/search?language=ko&q=Aestura&limit=8` | `/api/search`, 홈 자동완성 | 24시간 |
| 브랜드 개요 | `GET /entities/aestura-2/overview?language=ko` · `GET /entities/%ED%86%A0%EB%A6%AC%EB%93%A0/overview?language=ko` | 비교·브랜드 페이지 (카테고리 순위·동반 언급·인용 출처·상위 질문·4주 추이) | 12시간 |
| 카테고리 matrix | `GET /categories/products-beauty-skincare/matrix?language=ko&limit=15&pin=aestura-2&pin=%ED%86%A0%EB%A6%AC%EB%93%A0` | 비교·브랜드·카테고리 페이지 (AI 서비스 6곳별 `mentions`·`trials`·`weight`) | 12시간 |
| 카테고리 matrix (카테고리 페이지) | `GET /categories/products-beauty-skincare/matrix?language=ko&limit=15` | `/c/<key>` 상위 15개 브랜드 진열장 | 12시간 |
| (지역 기록이 있을 때만) | `GET /regions?language=ko` | 지역 이름 표시 | 24시간 |

- **호출 흐름**
  - 홈 `/`·비교(`/api/battle`, `/vs/…`): `overview` ×2 → `matrix?limit=15&pin={A}&pin={B}` (최대 3회)
  - 브랜드(`/b/…`): `overview` 1회 → 대표 카테고리 `matrix?limit=15&pin={id}` 1회 (최대 2회)
  - 카테고리(`/c/…`): `matrix?limit=15` 1회
- **matrix 응답 구조 (실제 필드)**

```json
{
  "meta": { "api_version": "v2", "language": "ko", "scope": "national", "methodology_version": "7.2", "week_start": "2026-12-20" },
  "category": { "key": "products-beauty-skincare", "name_ko": "스킨케어", "name_en": "Skincare", "level": 3 },
  "window": { "from_week": "2026-11-29", "to_week": "2026-12-20" },
  "surfaces": [{ "model_id": "…", "name": "Gemini 3.5 Flash-Lite", "role": "scored", "weight": 16 }],
  "rows": [{ "id": "…", "slug": "aestura-2", "name": "Aestura", "rank": 1, "pinned": true,
             "cells": [{ "model_id": "…", "trials": 20, "mentions": 8 }], "total": { "trials": 120, "mentions": 38 } }]
}
```

- **overview 응답 구조 (실제 필드)**: `entity{id,slug,name,website}`, `categories[{key,name_ko,rank,total,score,mentions_4w,questions}]`, `questions[{slug,text,inclusion_rate_4w,mean_rank,models[{model_id,trials,mentions}]}]`, `co_mentions[{id,slug,name,answers}]`, `sources[{domain,type,answers,questions}]`, `trend[{category,points[{week_start,rank,total}]}]`, `meta{week_start,methodology_version}`.
- **우리 `/api/battle` 응답 발췌 (2026-12-23 실제 라이브 응답)**

```json
{
  "ok": true, "mode": "live", "defaultFocus": "b",
  "category": { "key": "products-beauty-skincare", "name": "스킨케어" },
  "a": { "name": "Aestura", "rank": 1, "score": 125.6602, "genrankUrl": "https://www.genrank.com/ko-kr/e/aestura-2" },
  "b": { "name": "토리든", "rank": 2, "score": 116.2, "genrankUrl": "https://www.genrank.com/ko-kr/e/%ED%86%A0%EB%A6%AC%EB%93%A0" },
  "tally": { "a": 2, "b": 1, "tie": 3 },
  "surfaces": [{ "name": "Gemini 3.5 Flash-Lite", "mentionsA": 8, "mentionsB": 8, "trials": 20, "winner": "tie" }],
  "meta": { "week_start": "2026-12-20", "methodology_version": "7.2", "window": { "from_week": "2026-11-29", "to_week": "2026-12-20" },
            "attribution": "출처: GenRank.com", "categoryUrl": "https://www.genrank.com/ko-kr/c/products-beauty-skincare" },
  "playbook": { "focusName": "토리든", "counts": { "total": 6, "lead": 1, "trail": 2, "level": 3, "open": 0, "blind": 0 },
                "flipPriority": [{ "priority": 1, "name": "Gemini 3.5 Flash-Lite", "focusMentions": 8, "rivalMentions": 8, "needed": 1, "weightShare": 0.16 }] }
}
```

- **캐시로 한도 안에 머묾**: 프로세스 메모리 TTL 캐시(검색 24시간 · overview/matrix 12시간 · regions 24시간 · runs 5분)와 `ETag`/`If-None-Match`(304면 저장해 둔 응답 재사용 → 다음 주 측정이 갱신되면 200으로 새 값). 같은 브랜드·카테고리를 다시 보면 외부 호출이 늘지 않습니다. Cloudflare Pages Functions에서는 isolate가 살아 있는 동안 이 캐시가 유지됩니다.
- **표기**: 결과 상단·표 아래·하단에 `측정 주`·방법론 버전·최근 4주 창, **"출처: GenRank.com"**, 카테고리·브랜드·질문별 **GenRank.com 원본 링크**를 표시합니다. `scope`는 national만, `language=ko`만 사용합니다.
- **하지 않는 것**: 사이트 화면 긁기, 키 공유·다중 계정, 지수 전체 재배포(요약·계산 결과만 보여 주고 원본 페이지로 링크), GenRank.com의 보증·추천처럼 보이는 표현.

### 빈 결과 · 느린 응답 · API 오류 안내

| 상황 | 서버/화면 동작 |
| --- | --- |
| 검색 결과 0건 | 자동완성 목록에 "검색 결과가 없어요. 브랜드 이름을 조금 더 정확히 적어 보세요." (`/api/search`는 `entities: []`) |
| 검색어 1글자 | "두 글자 이상 입력해 주세요." |
| 두 브랜드가 같은 경우 | 400 `SAME_BRAND` → "서로 다른 브랜드를 골라 주세요." |
| 함께 순위에 오른 카테고리 없음 | 422 `NO_CATEGORY` → "두 브랜드가 함께 순위에 오른 카테고리가 없어요. 다른 브랜드를 골라 주세요." |
| 없는 브랜드·카테고리(404) | 개별 페이지 404 + "그 브랜드·카테고리를 찾지 못했어요"와 홈·대표 페이지 링크. API는 404 `NOT_FOUND` |
| 분당 한도(429 `RATE_LIMITED`)·일/월 한도(`QUOTA_EXCEEDED`) | SSR 페이지는 스냅샷이 있는 조합이면 **폴백 안내 띠**(오류 코드·새로고침 안내)와 함께, 없으면 503 "데이터를 불러오지 못했어요. GenRank.com API 호출이 잠시 몰렸거나 한도를 다 썼습니다…" |
| 응답 지연(9초 타임아웃) | 504 `UPSTREAM_TIMEOUT` → "GenRank.com 응답이 느려요. 잠시 후 다시 시도해 주세요." |
| API 인증 오류(401/403)·500·네트워크 | 502/503 안내 + 오류 코드 표시. 브라우저는 로딩 자리를 지우고 `다시 시도` 버튼을 보여 줌 (`data` 는 첫 HTML에 없음) |
| 빈 표 | 예: "앞서지 못한 AI 표면이 없습니다…", "경쟁사에만 인용된 출처가 없습니다.", "질문별 언급 데이터가 없거나…" 같은 상태 문구를 표 자리에 표시 |

## 숫자를 읽는 법과 한계

- **AI 서비스별 언급** = 그 카테고리 질문에 대한 최근 4주 응답 `trials`개 중 해당 AI 서비스가 그 브랜드 이름을 부른 답변 수입니다. 예: 스킨케어(질문 5개 × 4주)는 AI 서비스마다 답변 20개.
- **필요한 추가 언급 수** = 경쟁사 언급 수 − 우리 언급 수 + 1(동점·둘 다 0은 1). 경쟁사 언급 수가 그대로라고 가정한 계획용 수치이며, AI 순위가 이 수치만으로 바뀐다는 뜻은 아닙니다.
- **GenRank.com 점수**는 AI가 브랜드를 더 자주, 더 앞에서 언급한 정도를 합산한 값으로 상한이 없어 **같은 카테고리 안에서만** 비교해야 합니다.
- **주차**: GenRank.com 한국어 지수는 매주 일요일 00:00 KST에 새 주차가 시작됩니다(`week_start` = 그 일요일). 화면의 `다음 에디션 D-day`는 이 주차 경계까지 남은 날입니다.
- **대표 카테고리 자동 선택**: 두 브랜드가 함께 순위에 오른 카테고리 중 '브랜드·조직·제품' 같은 상위 분류를 제외하고, 둘 중 더 낮은 순위가 높은 카테고리(순위 합 → 브랜드 수 순)를 고릅니다. 홈의 칩으로 바꿀 수 있습니다.
- AI 추천은 **제품 품질이나 판매량 순위가 아닙니다.** 표본이 작으면 한 칸 차이는 우연일 수 있습니다. 이 서비스는 GenRank.com 개발·영상 공모전 2027 참가작이며 GenRank.com의 공식 서비스가 아닙니다.

## 개인정보·비밀값

- `GENRANK_API_KEY`는 서버 환경변수(Cloudflare Pages Secret)로만 쓰고 저장소·화면·테스트·문서에 쓰지 않습니다. 테스트의 가짜 키는 `grk_test`·`grk_test_key` 플레이스홀더뿐입니다.
- 체크리스트·저장한 비교는 **브라우저 `localStorage`에만** 저장되고 서버로 보내지 않습니다.
- 저장소·스크린샷에 개인 실명·병원명·개인 이메일을 넣지 않습니다.

## AI 도구 · 외부 자산

- **AI 도구**: Anthropic Claude를 코드·문서 초안 작성과 리뷰, 테스트 케이스 작성에 사용했습니다. 기획·요구사항·검증·수정·제출은 직접 했습니다. (대회 규정에 따라 쓴 도구와 범위를 밝힙니다.)
- **외부 코드**: 사용하지 않았습니다. 외부 런타임 의존성도 없습니다(Node 내장 모듈과 브라우저 표준 API만 사용).
- **글꼴**: Pretendard Variable — SIL Open Font License 1.1, 저작권 Kil Hyung-jin ([orioncactus/pretendard](https://github.com/orioncactus/pretendard)). `public/fonts/NOTICE.md` 참고.
- **데이터**: GenRank.com API v2. 출처: GenRank.com.

## 라이선스

이 저장소의 코드는 MIT 라이선스로 공개합니다. (안에 포함된 Pretendard 글꼴은 별도로 SIL OFL 1.1을 따릅니다.)
