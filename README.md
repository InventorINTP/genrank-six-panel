# AI 6인 심사단 — 두 브랜드, 6개 AI의 표심

**온라인 쇼핑 장바구니에 두 후보를 나란히 담아 두고 "뭐가 더 낫지?" 망설이는 소비자가, 결제 버튼을 누르기 전에 여는 서비스입니다.**

지금은 보통 AI 하나(ChatGPT 등)에 물어보거나 후기 몇 개를 눈으로 훑어 봅니다. 그런데 AI 서비스 6곳(ChatGPT · 네이버 AI 브리핑 · 네이버 AI탭 · Claude · Gemini · 구글 AI 개요)은 같은 질문에도 서로 다른 브랜드를 부르고, 어느 AI가 어느 쪽을 더 자주·더 앞서 불렀는지는 한눈에 보기 어렵습니다. **AI 6인 심사단**은 두 브랜드 이름을 넣으면 GenRank.com이 매주 측정해 공개하는 *AI 서비스별 언급 수*를 모아 **6개 AI가 각각 어느 쪽을 더 많이 추천했는지(표심)** 를 한 판에 세고, 종합 순위·점수, 최근 4주 순위 변화, 함께 불린 브랜드, AI가 인용한 출처, 지역 순위까지 한 화면에 보여줍니다. AI 여러 곳을 번갈아 물어보고 비교표를 만들던 수고가 클릭 한 번으로 줄고, "어느 AI에서 누가 앞서는지"는 이 서비스로 처음 확인할 수 있습니다.

- 데이터: **GenRank.com API v2** · 출처: **GenRank.com**
- 라이브 주소: <https://genrank-six-panel.pages.dev>
- 한국어 지수(`language=ko`) 기준, Node 18+ / 의존성 0개

### 화면

| 첫 화면 | 표심 결과 (데스크톱) |
| --- | --- |
| ![첫 화면](docs/screenshots/01-landing.png) | ![표심 결과](docs/screenshots/02-verdict-desktop.png) |

| 검색 자동완성 | 모바일: AI 서비스별 표심·최근 4주 추이 | 오류 상태 |
| --- | --- | --- |
| ![검색](docs/screenshots/03-search-dropdown.png) | ![모바일](docs/screenshots/04-mobile-votes-trend.png) | ![오류](docs/screenshots/05-error-state.png) |

> 위 스크린샷은 API 키 없이 **미리보기(스냅샷) 모드**로 찍은 것입니다(노란 배지·안내 띠). 실제 배포에서는 `GENRANK_API_KEY`를 연결해 **라이브**로 동작하며, 6개 AI 서비스 이름·수치·측정 주는 그 시점 GenRank.com API 응답을 그대로 보여 줍니다.

---

## 무엇을 보여 주나요

| 화면 | 내용 | 쓰는 GenRank.com API |
| --- | --- | --- |
| 브랜드 검색 | 두 글자부터 자동완성. 카테고리와 4주 언급률 함께 표시 | `GET /entities/search` |
| 공통 카테고리 | 두 브랜드가 함께 순위에 오른 카테고리 중 가장 구체적인 것(브랜드 수가 적은 것)을 자동 선택, 칩으로 바꿀 수 있음 | `GET /entities/{id}/overview` |
| 개표 결과(표심) | 6개 AI 서비스가 각각 어느 쪽을 더 많이 언급했는지 한 표씩 — `A승 : B승`, 동점 수 | `GET /categories/{key}/matrix` (pin=두 브랜드) |
| AI 서비스별 표심 | AI 서비스별 언급 수 / 전체 답변 수와 막대, 우세·동점 표시 | `matrix` 의 `surfaces`, `rows[].cells` |
| 종합 순위·점수·변화 | GenRank.com 순위/전체 브랜드 수/점수, 최근 4주 순위 추이(스파크라인)와 지난주 대비 | `overview` 의 `categories`, `trend` |
| 함께 불린 브랜드 | 같은 답변에서 함께 언급된 브랜드와 횟수, 두 브랜드가 함께 불린 횟수 | `overview` 의 `co_mentions` |
| AI가 인용한 출처 | 이 브랜드를 언급한 답변이 인용한 사이트 | `overview` 의 `sources` |
| 지역 추천 순위 | 지역 지수에 오른 기록이 있으면 지역별 순위 (지역 이름은 `/regions`로 변환) | `overview` 의 `regions` |
| 카테고리 상위 5 | 두 브랜드가 속한 카테고리의 상위 5개 브랜드 | `matrix` 의 `rows[].rank` |
| 결과 공유 | 결과가 URL에 담겨 그대로 공유·새로고침 가능. "결과 링크 복사" 버튼 | — |

기타: 미리보기(스냅샷) 모드, 빈 검색 결과·잘못된 입력·API 오류·느린 응답·한도 초과 안내, 모바일 화면 최적화(터치 영역 44px 이상, 16px 입력 글자), 키보드 조작(콤보박스 ↑↓·Enter·Esc), `prefers-reduced-motion` 대응.

## 실행 방법

### 1) API 키 없이 바로 보기 (미리보기 모드)

```bash
node server.mjs          # Node 18 이상, 설치할 의존성 없음
# → http://localhost:8787
```

`GENRANK_API_KEY`가 없으면 **미리보기 모드**로 뜹니다. 2026-12-18에 GenRank.com 공개 페이지에서 직접 확인한 **2026-51 에디션(2026-12-13, 방법론 v7.1) 스킨케어 카테고리 상위 15개 브랜드의 일부 값**(`lib/demo-snapshot.mjs`)으로 화면을 그대로 써 볼 수 있습니다. 화면에 "미리보기" 배지와 안내 띠가 표시됩니다.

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
GENRANK_API_KEY=grk_... node scripts/live-check.mjs   # 실제 API 5회 이내로 검색→overview→matrix→표심 계산까지 점검
node scripts/test.mjs                           # 자체 점검 15개 (가짜 fetch로 라이브 경로까지 검증)
```

> 개발 트랙 참가 등록을 마친 키는 2027-01-31(KST)까지 분당 20 · 하루 1,000 · 월 10,000회로 한도가 올라갑니다(일요일 KST는 기본 한도). 기본 키는 분당 10 · 하루 100 · 월 1,000회입니다.

### 3) Cloudflare Pages 배포 (Functions 포함)

이 저장소는 프런트(`public/`)와 서버(`functions/` + `lib/`)로 나뉘어 있어, Cloudflare Pages에 그대로 올리면 API 키가 서버 쪽에만 있는 구조로 동작합니다.

- 프로젝트 만들기 → **Git 저장소 연결**(또는 Direct Upload)
- Build command: *(비움)* · Build output directory: `public` · Functions directory: `functions` (기본값)
- **Settings → Variables and Secrets → Add**: `GENRANK_API_KEY` = `grk_...` (Secret 타입) → 재배포
- 배포 주소가 열리면 `GET /api/status`가 `{"mode":"live", ...}`를 돌려줍니다.

Node 호스트(Render · Railway · Fly.io 등)라면 `node server.mjs`를 그대로 실행하고 `GENRANK_API_KEY`만 환경변수로 넣으면 됩니다.

## 구조

```
public/
  index.html            첫 화면 · 안내 · 푸터
  styles.css            디자인 토큰과 반응형 스타일 (Pretendard 번들)
  app.js                검색 콤보박스 · URL 상태 · 결과 렌더링 (의존성 없는 바닐라 JS)
  favicon.svg · 404.html
  fonts/PretendardVariable.woff2  (SIL Open Font License 1.1, NOTICE.md 참고)
lib/
  genrank.mjs           공용 서버 라이브러리:
                        · GenRank.com API 클라이언트 (Authorization, TTL 캐시, ETag/304, 타임아웃)
                        · 카테고리 고르기 / 표심 계산 / 결과 조립
                        · /api/status · /api/search · /api/battle HTTP 핸들러
                        · 미리보기(스냅샷) 프로바이더
  demo-snapshot.mjs     미리보기용 2026-51 스킨케어 스냅샷(일부)
server.mjs              Node 서버 (정적 파일 + /api/*, 의존성 0)
functions/api/[[path]].js  Cloudflare Pages Functions — 같은 핸들러로 연결
scripts/
  test.mjs              15개 자체 점검 (스냅샷 계산 · 핸들러 · 캐시/ETag/429 · 라이브 경로)
  live-check.mjs        API 키로 실제 연결 확인
```

### 서버 API (우리 서버)

| 경로 | 하는 일 |
| --- | --- |
| `GET /api/status` | 모드(live/demo), 이번 주 측정 주·상태, 남은 한도, 예시 목록 |
| `GET /api/search?q=` | `GET /entities/search?language=ko&q=…` 중계 (24시간 캐시) |
| `GET /api/battle?a=&b=&category=` | 두 브랜드의 overview 2회 + 카테고리 matrix 1회로 표심 결과 조립 (12시간 캐시) |

브라우저는 우리 서버의 `/api/*`만 부릅니다. GenRank.com API는 CORS 헤더가 없어 브라우저에서 직접 부를 수 없고, 키가 페이지에 노출되면 안 되기 때문에 **모든 GenRank.com 호출은 서버에서** 일어납니다.

## GenRank.com API를 어떻게 쓰나

- **인증**: `Authorization: Bearer $GENRANK_API_KEY`, 모든 요청에 `language=ko`.
- **호출 흐름(한 번의 비교 = 서버→GenRank 최대 3회)**
  1. `GET /entities/search?language=ko&q=…`
  2. `GET /entities/{id}/overview?language=ko` (두 브랜드, 병렬)
  3. `GET /categories/{key}/matrix?language=ko&limit=15&pin={A}&pin={B}` — AI 서비스 6곳별 `mentions`/`trials`
  - (지역 기록이 있을 때만) `GET /regions?language=ko`, (상태 표시) `GET /runs?language=ko&scope=national&weeks=1`
- **캐시로 한도 안에 머묾**: 메모리 TTL 캐시(검색 24시간 · overview/matrix 12시간 · regions 24시간 · runs 5분)와 `ETag`/`If-None-Match`(304면 저장해 둔 응답 재사용). 같은 두 브랜드를 다시 보거나 카테고리만 바꿔도 이미 받은 overview·matrix는 다시 부르지 않습니다. (테스트 11·12·15가 이 동작을 검증합니다.)
- **숫자는 그대로**: 화면의 `언급 수`, `답변 수(trials)`, `순위`, `점수`, `함께 불린 횟수`, `인용 답변 수`는 모두 API 응답 값입니다. 표심의 승/패만 "같은 AI 서비스의 두 `mentions` 비교"로 계산합니다. 없는 값을 지어내지 않습니다(미리보기 스냅샷에도 언급률처럼 공개 페이지에 없던 값은 비워 둠).
- **표기**: 결과 화면 상단·하단에 `측정 주`(예: 2026-12-13)와 방법론 버전, **"출처: GenRank.com"**, 카테고리 페이지로 가는 링크를 표시합니다. `scope`는 national만 사용, `language=ko`만 사용합니다.
- **하지 않는 것**: 사이트 화면 긁기, 키 공유·다중 계정, 지수 전체 재배포(이 서비스는 비교 화면만 보여 주고 원본 페이지로 링크합니다), GenRank.com의 보증·추천처럼 보이는 표현.

## 숫자를 읽는 법과 한계

- **AI 서비스별 언급** = 그 카테고리 질문에 대한 최근 4주 응답 `trials`개 중 해당 AI 서비스가 그 브랜드 이름을 부른 답변 수입니다. 예: 2026-51 스킨케어(질문 5개 × 4주)는 AI 서비스마다 답변 20개.
- **GenRank.com 점수**는 AI가 브랜드를 더 자주, 더 앞에서 언급한 정도를 합산한 값으로 상한이 없어 **같은 카테고리 안에서만** 비교해야 합니다.
- 두 브랜드의 AI 서비스별 표가 같으면 "동점", 양쪽 다 0이면 "둘 다 0"으로 셉니다. 표본이 작으면 한 칸 차이는 우연일 수 있습니다.
- AI 추천은 **제품 품질이나 판매량 순위가 아닙니다.** 이 서비스는 GenRank.com 개발·영상 공모전 2027 참가작이며 GenRank.com의 공식 서비스가 아닙니다.

## AI 도구 · 외부 자산

- **AI 도구**: Anthropic Claude(Claude Code/어시스턴트)를 코드·문서 초안 작성과 리뷰, 테스트 케이스 작성에 사용했습니다. 기획·요구사항·검증·수정·제출은 직접 했습니다. (대회 규정에 따라 쓴 도구와 범위를 밝힙니다.)
- **외부 코드**: 사용하지 않았습니다. 외부 런타임 의존성도 없습니다(Node 내장 모듈과 브라우저 표준 API만 사용).
- **글꼴**: Pretendard Variable — SIL Open Font License 1.1, 저작권 Kil Hyung-jin ([orioncactus/pretendard](https://github.com/orioncactus/pretendard)). `public/fonts/NOTICE.md` 참고.
- **데이터**: GenRank.com API v2. 출처: GenRank.com.

## 라이선스

이 저장소의 코드는 MIT 라이선스로 공개합니다. (안에 포함된 Pretendard 글꼴은 별도로 SIL OFL 1.1을 따릅니다.)
