# AI 진열장 플레이북 — AI 서비스 6곳의 사각지대와 역전 순서

**AI 답변은 브랜드의 새 진열장이 됐지만, 어느 AI 서비스가 우리 브랜드를 빼먹고 있는지는 보이지 않습니다.** 브랜드 마케터가 두 브랜드 이름을 넣으면 GenRank.com API v2 데이터로 AI 서비스 6곳(ChatGPT · 네이버 AI 브리핑 · Claude · Gemini · 구글 AI 개요 · 네이버 AI탭)의 진열장을 나란히 놓고, **사각지대(Shelf-Gap)** 와 **역전 우선순위(Flip Priority)** 를 계산하는 도구입니다.

- 데이터: **GenRank.com API v2** · 출처: **GenRank.com**
- 라이브 주소: <https://genrank-six-panel.pages.dev>
- 대표 개별 페이지
  - 비교: <https://genrank-six-panel.pages.dev/vs/aestura-2-vs-%ED%86%A0%EB%A6%AC%EB%93%A0>
  - 브랜드: <https://genrank-six-panel.pages.dev/b/aestura-2>
  - 카테고리: <https://genrank-six-panel.pages.dev/c/products-beauty-skincare>
- 한국어 지수(`language=ko`) 기준, Node 18+ / 런타임 의존성 0개

### 무엇이 다른가요

순위를 표·차트로 다시 그리거나 "AI마다 추천이 같은지 다른지" 견주는 데서 멈추지 않습니다. GenRank.com의 **카테고리 matrix**(AI 서비스별 언급 답변 수 · 답변 수 · 가중치)와 **엔티티 overview**(카테고리 순위 · 함께 불린 브랜드 · 인용 출처 · 상위 질문)를 엮어, 마케터가 바로 쓸 수 있는 **다음 행동의 순서**를 계산합니다.

| 계산 결과 | 쓰는 GenRank.com 데이터 | 계산 방식(화면에 함께 표기) |
| --- | --- | --- |
| **역전 우선순위 (Flip Priority)** | `matrix.surfaces`(AI 서비스별 가중치·답변 수) × 두 브랜드의 `mentions` | 기준 브랜드가 앞서지 못한 AI 표면을 ① **필요한 추가 언급 수**(경쟁사 언급 − 우리 언급 + 1, 동점·둘 다 0은 1)가 적을수록 ② 가중치 비중이 클수록 먼저 |
| **AI 표면별 사각지대** | `matrix.rows[].cells` | 우리는 0개 답변인데 경쟁 브랜드는 1개 이상 언급된 표면 = '완전 사각지대', 그 밖에 뒤짐·동점·둘 다 0 구분 |
| **카테고리 역전 우선순위** | `overview.categories`(두 브랜드 공통 카테고리의 순위·전체 브랜드 수) | 공통 카테고리별 순위 격차. 뒤진 카테고리 중 격차가 작은 순 |
| **인용 출처 사각지대** | `overview.sources`(답변이 인용한 사이트·인용 답변 수) | 경쟁사에는 인용됐는데 기준 브랜드에는 없는 출처 |
| **질문별 사각지대** | `overview.questions`(상위 질문별 AI 모델 언급 수) | 두 브랜드 모두의 상위 질문 중 같은 질문에서 경쟁사가 더 많이 불린 AI 표면 |
| **동반 언급 격차** | `overview.co_mentions`(상위 3개) | 경쟁사와 자주 함께 불린 브랜드 중 우리 상위 3개에 없는 곳 |

- **숫자는 그대로**: 언급 수, 답변 수(trials), 순위, 점수, 인용 답변 수, 함께 불린 횟수는 모두 GenRank.com API 응답 값입니다. '필요한 추가 언급 수'만 계산식으로 나온 계획용 수치이며 화면에 공식을 밝힙니다. 없는 값을 지어내지 않습니다.
- **개별 주소 + 첫 HTML 렌더(SSR)**: `/b/<브랜드-slug>`, `/vs/<A-slug>-vs-<B-slug>`, `/c/<카테고리-key>` 주소마다 Cloudflare Pages Functions가 제목·설명·`og:image`·표·수치·GenRank.com 원본 링크를 **첫 HTML에** 넣어 내려줍니다. 검색엔진과 공유 카드에 그대로 보입니다.
- **대표 카테고리 자동 선택 수정**: 두 브랜드가 함께 순위에 오른 카테고리 중 브랜드 수가 가장 적은 곳(예: Aestura vs 토리든의 클렌징 59위·39위)이 아니라, **두 브랜드가 모두 높은 순위에 오른 업종 카테고리**(스킨케어 1위·2위)를 먼저 고릅니다. 홈의 카테고리 칩으로 언제든 바꿀 수 있습니다.
- **미리보기(스냅샷) 폴백**: API 키가 없거나 라이브 호출이 한도·지연으로 실패하면 2026-51 공개 페이지 스냅샷(일부)으로 같은 화면을 보여주고, 화면에 미리보기라는 사실을 밝힙니다.

### 화면

| 첫 화면 | 비교 플레이북(SSR `/vs/…`) |
| --- | --- |
| ![첫 화면](docs/screenshots/01-landing.png) | ![비교 플레이북](docs/screenshots/02-verdict-desktop.png) |

![AI 표면별 사각지대와 카테고리 역전 우선순위](docs/screenshots/03-shelf-gap-desktop.png)

> 위 스크린샷은 라이브 배포(`mode:"live"`, 측정 주 2026-12-20 · 방법론 v7.2)에서 2026-12-22에 찍었습니다.

### 개별 주소

| 주소 | 내용 | 서버 렌더에 포함되는 것 |
| --- | --- | --- |
| `/` | 홈 — 두 브랜드 검색·자동완성, 카테고리 칩, 결과(앱과 같은 렌더러) | 첫 화면 안내·대표 진열장 링크 |
| `/vs/<a-slug>-vs-<b-slug>` | 두 브랜드 역전 플레이북. `?me=a\|b` 기준 브랜드, `?category=<key>` 카테고리 | `<title>`·`description`·`canonical`·`og:image`·`h1`·역전 순위 표·AI 표면별 사각지대 표·카테고리 표·인용 출처·질문·판정 근거 |
| `/b/<slug>` | 브랜드 사각지대 페이지. 대표 카테고리 기준 | 브랜드 요약, 역전 순위, 표면별 사각지대, 질문별 사각지대, 카테고리 순위, 인용 출처·동반 언급 |
| `/c/<category-key>` | 카테고리 진열장 사각지대 순위(상위 15개 브랜드) | 표면별 포화도(비어 있는 진열대), 브랜드별 완전 사각지대 표면·표면 격차 |
| `/og.png` | 1200×630 Open Graph 이미지(고정색 편집 디자인, 그라데이션·이모지 없음) | — |
| `/robots.txt` · `/sitemap.xml` | 색인 허용 · 홈+대표 비교/브랜드/카테고리 URL 목록 | — |

## 실행 방법

### 1) API 키 없이 바로 보기 (미리보기 모드)

```bash
node server.mjs          # Node 18 이상, 설치할 의존성 없음
# → http://localhost:8787
```

`GENRANK_API_KEY`가 없으면 **미리보기 모드**로 뜹니다. 2026-12-18에 GenRank.com 공개 페이지에서 직접 확인한 **2026-51 에디션(2026-12-13, 방법론 v7.1) 스킨케어 카테고리 상위 15개 브랜드의 일부 값**(`lib/demo-snapshot.mjs`)으로 홈·`/vs/…`·`/b/…`·`/c/products-beauty-skincare`를 그대로 써 볼 수 있습니다. 화면에 "미리보기" 배지와 안내 띠가 표시됩니다.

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
curl -s http://localhost:8787/b/aestura-2 | head  # SSR 첫 HTML에 <title>·og:image·표
GENRANK_API_KEY=grk_... node scripts/live-check.mjs   # 실제 API 몇 회로 검색→overview→matrix→플레이북까지 점검
node scripts/test.mjs                           # 자체 점검 25개 (스냅샷·플레이북·SSR·폴백·라이브 경로)
```

> 개발 트랙 참가 등록을 마친 키는 결과 발표까지 분당 30 · 하루 1,000 · 월 10,000회로 한도가 올라갑니다(일요일 KST는 기본 한도). 기본 키는 분당 10 · 하루 100 · 월 1,000회입니다. 화면의 한도 표기는 키 종류에 따라 달라질 수 있어 응답 헤더 값을 그대로 보여 줍니다.

### 3) Cloudflare Pages 배포 (Functions 포함)

- 프로젝트 만들기 → **Git 저장소 연결** → Build command: *(비움)* · Build output directory: `public` · Functions directory: `functions`
- **Settings → Variables and Secrets → Add**: `GENRANK_API_KEY` = `grk_...` (Secret) → 재배포
- 배포 주소에서 확인: `/api/status`가 `{"mode":"live", ...}`, `/vs/…`·`/b/…`·`/c/…`는 서버 렌더 HTML, `/og.png`·`/robots.txt`·`/sitemap.xml`은 정적 파일.

Node 호스트(Render · Railway · Fly.io 등)라면 `node server.mjs`를 그대로 실행하고 `GENRANK_API_KEY`만 환경변수로 넣으면 됩니다(`server.mjs`도 같은 SSR 라우트를 처리).

## 구조

```
public/
  index.html            홈 첫 화면 (제목·설명·og:image·대표 진열장 링크)
  styles.css            편집 디자인 스타일 (고정색·규칙선, 그라데이션/유리 상자 없음, Pretendard 번들)
  app.js                검색 콤보박스 · URL 상태 · 결과 렌더 (바닐라 JS, render.mjs 재사용)
  render.mjs            HTML 렌더러 — 서버 SSR과 브라우저가 같은 마크업을 씁니다
  og.png                1200×630 Open Graph 이미지
  robots.txt · sitemap.xml
  favicon.svg · 404.html
  fonts/PretendardVariable.woff2  (SIL Open Font License 1.1, NOTICE.md 참고)
lib/
  genrank.mjs           GenRank.com API 클라이언트(TTL 캐시·ETag/304·타임아웃) · 카테고리 고르기 · 표심 · 데이터 조회
                        · /api/status · /api/search · /api/battle 핸들러 · 미리보기 스냅샷 프로바이더
  playbook.mjs          사각지대·역전 우선순위 계산 (순수 함수): computePlaybook · computeBrandGap · computeCategoryGap
  pages.mjs             /b/·/vs/·/c/ SSR 라우터 (제목·설명·canonical·오류/폴백 페이지)
  demo-snapshot.mjs     미리보기용 2026-51 스킨케어 스냅샷(일부)
server.mjs              Node 서버 (정적 파일 + /api/* + SSR 라우트, 의존성 0)
functions/
  api/[[path]].js       Cloudflare Pages Function — /api/*
  b/[slug].js · vs/[pair].js · c/[slug].js  Cloudflare Pages Function — 개별 SSR 페이지
scripts/
  test.mjs              25개 자체 점검 (스냅샷 · 플레이북 · 카테고리 선택 · SSR · 폴백 · 캐시/ETag/429 · 라이브 경로)
  live-check.mjs        API 키로 실제 연결 확인
  og-image.py           og.png 생성 스크립트 (개발용, Pillow+fonttools)
```

### 서버 API (우리 서버)

| 경로 | 하는 일 |
| --- | --- |
| `GET /api/status` | 모드(live/demo), 이번 주 측정 주·상태, 남은 한도, 예시 목록 |
| `GET /api/search?q=` | `GET /entities/search?language=ko&q=…` 중계 (24시간 캐시) |
| `GET /api/battle?a=&b=&category=` | 두 브랜드 overview 2회 + 카테고리 matrix 1회로 표심·플레이북 조립 (12시간 캐시). 응답에 `playbook`(기본 기준)과 `playbooks.a`·`playbooks.b`, `defaultFocus` 포함 |

브라우저는 우리 서버의 `/api/*`만 부릅니다. GenRank.com API는 CORS 헤더가 없어 브라우저에서 직접 부를 수 없고, 키가 페이지에 노출되면 안 되기 때문에 **모든 GenRank.com 호출은 서버에서** 일어납니다.

## GenRank.com API를 어떻게 쓰나

- **인증**: `Authorization: Bearer $GENRANK_API_KEY`, 모든 요청에 `language=ko`.
- **호출 흐름**
  - 비교(`/api/battle`, `/vs/…`): `GET /entities/{id|slug}/overview` ×2 → `GET /categories/{key}/matrix?limit=15&pin={A}&pin={B}` (최대 3회)
  - 브랜드(`/b/…`): `overview` 1회 → 대표 카테고리 `matrix?limit=15&pin={id}` 1회 (최대 2회)
  - 카테고리(`/c/…`): `matrix?limit=15` 1회
  - (지역 기록이 있을 때만) `GET /regions`, (상태 표시) `GET /runs?scope=national&weeks=1`
- **캐시로 한도 안에 머묾**: 프로세스 메모리 TTL 캐시(검색 24시간 · overview/matrix 12시간 · regions 24시간 · runs 5분)와 `ETag`/`If-None-Match`(304면 저장해 둔 응답 재사용). 같은 브랜드·카테고리를 다시 보면 외부 호출이 늘지 않습니다.
- **표기**: 결과 상단·하단에 `측정 주`·방법론 버전·최근 4주 창, **"출처: GenRank.com"**, 카테고리·브랜드별 **GenRank.com 원본 링크**를 표시합니다. `scope`는 national만, `language=ko`만 사용합니다.
- **하지 않는 것**: 사이트 화면 긁기, 키 공유·다중 계정, 지수 전체 재배포(요약·계산 결과만 보여 주고 원본 페이지로 링크), GenRank.com의 보증·추천처럼 보이는 표현.

## 숫자를 읽는 법과 한계

- **AI 서비스별 언급** = 그 카테고리 질문에 대한 최근 4주 응답 `trials`개 중 해당 AI 서비스가 그 브랜드 이름을 부른 답변 수입니다. 예: 스킨케어(질문 5개 × 4주)는 AI 서비스마다 답변 20개.
- **필요한 추가 언급 수** = 경쟁사 언급 수 − 우리 언급 수 + 1(동점·둘 다 0은 1). 경쟁사 언급 수가 그대로라고 가정한 계획용 수치이며, AI 순위가 이 수치만으로 바뀐다는 뜻은 아닙니다.
- **GenRank.com 점수**는 AI가 브랜드를 더 자주, 더 앞에서 언급한 정도를 합산한 값으로 상한이 없어 **같은 카테고리 안에서만** 비교해야 합니다.
- **대표 카테고리 자동 선택**: 두 브랜드가 함께 순위에 오른 카테고리 중 '브랜드·조직·제품' 같은 상위 분류를 제외하고, 둘 중 더 낮은 순위가 높은 카테고리(순위 합 → 브랜드 수 순)를 고릅니다. 홈의 칩으로 바꿀 수 있습니다.
- AI 추천은 **제품 품질이나 판매량 순위가 아닙니다.** 표본이 작으면 한 칸 차이는 우연일 수 있습니다. 이 서비스는 GenRank.com 개발·영상 공모전 2027 참가작이며 GenRank.com의 공식 서비스가 아닙니다.

## 개인정보·비밀값

- `GENRANK_API_KEY`는 서버 환경변수(Cloudflare Pages Secret)로만 쓰고 저장소·화면·테스트·문서에 쓰지 않습니다. 테스트의 가짜 키는 `grk_test`·`grk_test_key` 플레이스홀더뿐입니다.
- 저장소·스크린샷에 개인 실명·병원명·개인 이메일을 넣지 않습니다.

## AI 도구 · 외부 자산

- **AI 도구**: Anthropic Claude를 코드·문서 초안 작성과 리뷰, 테스트 케이스 작성에 사용했습니다. 기획·요구사항·검증·수정·제출은 직접 했습니다. (대회 규정에 따라 쓴 도구와 범위를 밝힙니다.)
- **외부 코드**: 사용하지 않았습니다. 외부 런타임 의존성도 없습니다(Node 내장 모듈과 브라우저 표준 API만 사용).
- **글꼴**: Pretendard Variable — SIL Open Font License 1.1, 저작권 Kil Hyung-jin ([orioncactus/pretendard](https://github.com/orioncactus/pretendard)). `public/fonts/NOTICE.md` 참고.
- **데이터**: GenRank.com API v2. 출처: GenRank.com.

## 라이선스

이 저장소의 코드는 MIT 라이선스로 공개합니다. (안에 포함된 Pretendard 글꼴은 별도로 SIL OFL 1.1을 따릅니다.)
