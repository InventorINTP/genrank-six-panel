# AI 스무고개 — 화장품 추천 전, AI가 먼저 묻는 질문부터 답해 둡니다

**ChatGPT에 "기초 화장품 브랜드 추천해 줘"라고 쳤더니 "피부 타입과 예산을 알려주시면 더 좁혀서 추천해 드릴게요"만 돌아왔을 때. AI가 되묻기 전에 미리 답해 두는 스무고개 카드를 만들어 주는 웹 서비스입니다.**

- 라이브: <https://genrank-six-panel.pages.dev>
- 데이터: **GenRank.com API v2** — 이번 주 한국어 지수 측정 결과의 **AI 6곳 답변 원문**(`response_text`)만 사용합니다. **출처: GenRank.com**
- 이 저장소는 GenRank.com 개발·영상 공모전 2027 개발 트랙 참가작(v4.1)이며, GenRank.com의 공식 서비스가 아닙니다.

## 화면 갤러리 (실제 배포 화면 — 모바일 390px · 데스크톱 1280px)

| 데스크톱 1280px | 모바일 390px |
| --- | --- |
| ![AI 스무고개 홈 — 데스크톱](docs/screenshots/home-desktop-top.png) | ![AI 스무고개 홈 — 모바일](docs/screenshots/home-mobile-top.png) |
| ![스무고개 카드 채운 모습 — 모바일](docs/screenshots/home-mobile-sheet.png) | ![내 스무고개 카드 — 모바일](docs/screenshots/card-mobile-top.png) |
| ![이번 주 스무고개 판 — 데스크톱](docs/screenshots/weekly-desktop.png) | ![질문 면접 — 모바일](docs/screenshots/q-mobile-full.png) |
| ![질문 면접 — 데스크톱](docs/screenshots/q-desktop-top.png) | ![AI 면접관 — 모바일](docs/screenshots/ai-mobile-top.png) |

전체 화면: [홈 데스크톱](docs/screenshots/home-desktop-full.png) · [홈 모바일](docs/screenshots/home-mobile-full.png) · [AI 면접관 데스크톱](docs/screenshots/ai-desktop-full.png) · [카테고리 데스크톱](docs/screenshots/c-desktop-top.png) · [카테고리 모바일](docs/screenshots/c-mobile-full.png) · [카드 데스크톱](docs/screenshots/card-desktop-top.png)

> 스크린샷은 프리뷰 배포(`v4-1-twenty-questions.genrank-six-panel.pages.dev`, 스냅샷 미리보기 모드)에서 촬영했습니다. 프리뷰에는 API 키가 없어 「미리보기 모드」 안내 상자가 함께 보이며, **라이브(production)에서는 이 상자 없이 이번 주 실측값으로 열립니다.** 촬영 스크립트: `work/genrank_2027/run_1224/v41_shots.py`

## 첫 화면에서 1초 만에 보이는 것

- **`AI 스무고개`** — 화장품 추천 전, AI가 먼저 묻는 질문부터 답해 둡니다
- **이번 주 가장 의외인 실측 한 줄**: *"Claude는 8번 다 되물었고, 네이버 AI 브리핑은 0번 되물었습니다"*
- **구체적인 순간**: "올리브영 가기 전, AI에 화장품을 묻기 **10초 전**. 아래 **6칸**을 고르면 AI에게 그대로 붙여넣을 질문이 완성됩니다."
- **이럴 때 바로 (프리셋 3개)**: `올리브영 가기 전 · 민감성·홍조` / `지성·트러블 아침 · 모공·피지` / `아빠·남자친구 선물 · 선물 고를 때` — 한 번 누르면 6칸이 그 상황에 맞게 채워지고 완성된 질문이 바로 나옵니다.

## 무엇을 하나요

GenRank.com은 매주 한국어 질문을 AI 서비스 6곳(GPT-6 Luna · Naver AI Briefing · Claude Haiku 5.5 · Gemini 3.5 Flash-Lite · Google AI Overviews · Naver AI Tab)에 던져 답변을 모은다. 이 서비스는 그 **답변 원문**을 읽고, AI가 곧바로 추천하지 않고 사용자에게 **되묻는 문장**("…알려주시면 더 좁혀서 추천해 드릴게요")을 찾아 센다.

이번 주(2026-12-20 측정) 스냅샷 기준: 화장품 질문 8개 · 답변 **48개** 가운데 **28개(58.3%)**가 되물었고, 가장 많이 묻는 것은 **피부 타입 26회 · 피부 고민 19회 · 예산 15회 · 품목·제형 8회 · 용도·상황 4회**였다.

1. **스무고개 카드 (홈 `/`)** — 01 질문 + 02~06 다섯 칸(피부 타입 · 피부 고민 · 예산 · 품목·제형 · 용도·상황)을 고르면, AI에게 그대로 붙여넣을 **완성된 질문**이 나온다.
   - 진행 체크칸 6개(1 / 6칸 → 6 / 6칸), 칸마다 체크 표시, 6칸을 다 채우면 「스무고개 완성」 도장.
   - `완성된 질문 복사` · `ChatGPT에서 열기`(`chatgpt.com/?q=…`) · `Claude에서 열기`(`claude.ai/new?q=…`) · `내 스무고개 저장`(localStorage) · **`내 스무고개 카드 링크 복사`** · `내 카드 열어 보기` · `칸 비우기`.
   - 질문을 바꾸면 "이 질문에 AI 6곳 중 몇 곳이 물었나" 힌트가 따라 바뀐다.
2. **이번 주 스무고개 판 (`/#weekly`)** — 다시 찾아올 이유: 이번 주 1위로 되묻은 것(피부 타입 26회, 2위와 7회 차) · **지난 판 대비**(라이브에서 직전 주를 함께 불러와 "1위 유지/역전 · 전체 되묻기 % 변화"를 보여 줌) · **다음 판 D-day**(2026-12-27(일) 00:00 KST까지 D-3, 새 질문이 측정되면 자동 반영).
3. **내 스무고개 카드 (`/card?...`)** — 고른 6칸과 완성된 질문을 주소에 담은 카드. 주소를 저장하거나 공유하면 같은 카드가 그대로 다시 열린다. (`q`·`skin`·`concern`·`budget`·`product`·`use` 쿼리, `SHEET_FIELDS`·`GALLERY`의 선택지 값만 받는 화이트리스트 검증, `noindex`)
4. **질문별 (`/q/<question-slug>`)** — 질문 8개마다 AI 6곳 중 몇 곳이 되물었는지, 무엇을 물었는지(주제별 횟수·어느 AI인지), **AI가 실제로 쓴 되묻기 문장**, 페이지 머리 바로 아래 큼직한 **GenRank.com 원본 질문·AI 답변 보기** 버튼.
5. **AI 면접관 (`/ai/<model-slug>`)** — AI 6곳마다 질문 8개 기준 되묻기 성향(Claude Haiku 5.5 8/8 · GPT-6 Luna 6/8 · Google AI Overviews 6/8 · Naver AI Tab 6/8 · Gemini 3.5 Flash-Lite 2/8 · Naver AI Briefing 0/8), 주로 묻는 것, 대표 문장, **GenRank.com 원본 답변 보기**.
6. **카테고리 (`/c/<category-key>`)** — 스킨케어 · 클렌징 · 남성 화장품 · 더마·트러블 케어 질문 묶음의 되묻기, **GenRank.com 카테고리 원본 보기**.
7. **/api/status · /api/question?slug=** — 이번 주 측정 주·질문 목록·분석 JSON.

## GenRank.com 원본 연결 (데이터 블록 바로 옆)

모든 실측 데이터 블록 옆에 `target="_blank" rel="noopener"` 인 **`<a data-genrank="1">`** 링크를 둡니다.

| 페이지 | 어디에 | 무엇을 |
| --- | --- | --- |
| 홈 | 첫 화면 수치 옆 · 이번 주 판 | `GenRank.com 원본 →` · 카테고리 4곳 원본 |
| 홈 | 질문 8개 행마다 | `GenRank.com 원본 질문 →` (`/ko-kr/q/<slug>`) |
| 홈 | AI 6곳 행마다 · how | `GenRank.com 원본 답변 →` · 질문 8개 원본 |
| `/q/<slug>` | 페이지 머리 바로 아래 큰 버튼 + 표 옆 | `GenRank.com 원본 질문·AI 답변 보기` · 카테고리 원본 · `이 표의 원문` · `이 문장의 원문` |
| `/ai/<slug>` | 페이지 머리 바로 아래 큰 버튼 + 집계 옆 | `GenRank.com 원본 답변 보기` · `이 집계의 원문` · 질문별 원본 |
| `/c/<key>` | 페이지 머리 바로 아래 큰 버튼 + 질문마다 | `GenRank.com 카테고리 원본 보기` · `GenRank.com 원본 질문 →` |
| `/card` | 카드 아래 | 질문 원본 · 카테고리 4곳 원본 |

## v4.1에서 고친 것 (v4 심사평 3대 약점)

| 항목 (v4 점수) | 심사평 | v4.1 |
| --- | --- | --- |
| 사용자와 문제 (3.8) | 첫 화면 설명이 길다 · 구체적인 사람과 순간이 정해지지 않았다 · 다시 찾아올 이유가 약하다 | 첫 화면을 「AI 스무고개 + 한 줄 훅 + 10초 전 안내 + 6칸 CTA + 프리셋 3개」로 줄임 · `이럴 때 바로` 3개(민감성·지성·선물) · **이번 주 판(지난 판 대비·다음 판 D-day)** + **내 스무고개 카드 주소** |
| GenRank.com 연결 (7.5) | 데이터 옆 질문 페이지 링크가 충분히 확인되지 않음 | 홈·`/q`·`/ai`·`/c`·`/card` 모든 실측 블록 바로 옆에 `data-genrank="1"` 원본 링크(큰 버튼 `src-btn-big` + 한 줄 `src-inline`) |
| 디자인과 만듦새 (5.3) | 모바일 완성도 근거 부족 · 눈에 띄는 완성도 아님 | 종이 서식 + 스무고개 카드: 체크칸(`field-check`) · 진행 체크칸 6개 · 완성 도장 · 프리셋 카드 · 모바일 390·데스크톱 1280 **실제 스크린샷 `docs/screenshots/` + README 최상단 갤러리** · OG 19장 새 브랜드 |
| 데이터 새 쓰임 (4.5) · 독창성 (6.7) | 집계가 새 사실로 놀랍게 드러나지 않음 | 첫 화면 훅 **"Claude는 8번 다 되물었고, 네이버 AI 브리핑은 0번 되물었습니다"** · 이번 주 1위/2위 차이 · **지난 판 대비 주간 변화** |

## 어떻게 만드나 (계산 규칙)

모든 숫자는 GenRank.com API v2 응답의 `response_text`에서 **이 서비스의 규칙**으로 센 값이며, GenRank.com의 공식 지표가 아닙니다(화면에도 밝힙니다).

1. **되묻기 찾기** (`findAskBlock`, `lib/interview.mjs`) — 답변에서 `(알려|말씀해)\s*주(시면|세요|시겠어요|시겠습니까|시겠어)` 에 맞는 문장을 찾고, 그 문장과 바로 뒤에 붙은 목록(`- …`)을 꺼낸다. `참고해 주세요` 같은 당부는 제외한다.
2. **주제 묶기** (`classifyTopics`) — 그 문장·목록에 나온 단어로 8가지 주제에 표시한다: 피부 타입 · 피부 고민 · 예산 · 품목·제형 · 용도·상황 · 연령·성별 · 피해야 할 성분 · 국내 제품 여부. 스무고개 문항은 이중 많이 묻는 다섯 가지다.
3. **집계** (`summarizeQuestions`) — 질문별·AI별·카테고리별 되묻기 횟수와 비율(반올림 0.1%p).
4. **한 줄 훅** (`headlineHook`) — 질문 8개에서 모두 되물은 AI와 한 번도 되묻지 않은 AI를 맞세운다.
5. **완성된 질문** (`buildPrompt`, `public/prompt.mjs` — 브라우저·서버 공용) — 고른 칸을 한국어 문장으로 잇고 마지막에 선택한 질문과 "위 조건에 맞는 브랜드와 제품을 추천해 주세요."를 붙인다.
6. **내 스무고개 카드** (`public/card.mjs` + `parseCardAnswers`, `lib/pages.mjs`) — `encodeCardQuery`가 고른 6칸을 쿼리 문자열로, 서버는 화이트리스트로 검증한 뒤 같은 렌더러로 카드를 SSR한다.

브랜드 순위·언급 수·인용 출처는 **쓰지 않습니다**(스냅샷에도 담지 않음). AI 추천은 제품 품질·판매량 순위가 아닙니다.

## GenRank.com API 경로 · 캐시 · 한도

| 언제 | 호출 | 캐시 |
| --- | --- | --- |
| 질문 페이지 `/q/<slug>` · `/api/question` | `GET https://www.genrank.com/api/v2/questions/{slug}/results?language=ko` | 메모리 12시간 + ETag(`If-None-Match` → 304) |
| 홈 · `/ai/` · `/c/` · `/api/status` | `GET https://www.genrank.com/api/v2/runs?language=ko&scope=national&weeks=1` | 메모리 5분 |
| **지난 판 비교** (라이브 홈·`/q`·`/ai`·`/c`) | `GET /runs?scope=national&weeks=4` → 직전 측정 주를 찾아 `GET /questions/{slug}/results?week=<직전 주>` 8개 | 메모리 12시간 (`previous-summary:<이번 주>`) · 화면은 최대 2.5초만 기다림 |

- **새 주차 갱신**: `/runs`의 `week_start`가 스냅샷 주(`2026-12-20`)와 같으면 질문 호출 없이 스냅샷을 그대로 쓰고, **새 주차가 나오면 질문 8개를 라이브로 다시 불러** 재계산(12시간 캐시, 출처 `live`).
- **지난 판 비교**: 직전 주가 없거나 하나라도 실패하면 `null` → 화면은 "이번 판이 첫 기록입니다 / 다음 판부터 비교" 문구로 대신한다. (스냅샷·미리보기 모드에서는 호출하지 않음)
- **한도 보호**: 호출 한도(대회 키 분당 20 · 하루 1,000 · 월 10,000) 안에서 위 캐시로만 부른다. 429/503/타임아웃이면 `lib/snapshot.mjs`(2026-12-20 주)로 화면을 보여 주며 안내 문구를 띄운다.
- **API 키**: 서버(Cloudflare Pages Functions의 Secret `GENRANK_API_KEY` 또는 로컬 `.env`)에서만 쓴다. 브라우저로 나가지 않고 저장소에도 없다.

## 페이지와 검색 노출

- `/`(홈) · `/q/<slug>`(8) · `/ai/<slug>`(6) · `/c/<key>`(4) — 모두 Cloudflare Pages Functions(`functions/**`)와 `server.mjs`가 **첫 HTML에** 제목·설명·수치·되묻기 문장·canonical·페이지별 `og:image`를 넣어 서버 렌더한다. 숨김 로딩 문구 없음.
- `/card?...` — 내 스무고개 카드 (SSR · `noindex,follow` · sitemap 제외).
- 페이지별 OG 이미지 19장 `public/og/*.png`(1200×630), 기본 `public/og.png`, `public/robots.txt`(전체 허용), `public/sitemap.xml`(19 URL).

## 로컬 실행

```bash
# Node 18+ · 의존성 0개
node server.mjs              # http://localhost:8787 — API 키가 없으면 스냅샷(미리보기) 모드
node scripts/test.mjs        # 자체 점검 69개 (분석·집계·질문 생성·가짜 fetch 라이브 경로·SSR·카드·원본 링크·자산)
```

라이브 모드로 돌려 보려면 `.env`에 `GENRANK_API_KEY=grk_...`(`.gitignore` 포함).

```bash
node scripts/live-check.mjs  # 실제 API 2회 호출로 /runs 와 /questions/{slug}/results 확인
node scripts/build-snapshot.mjs <probe-json-dir>   # q_*.json(질문 results 응답)에서 lib/snapshot.mjs 재생성
node scripts/build-og-data.mjs && python3 scripts/og-pages.py   # OG 이미지 19장 재생성(개발용 · Pillow 필요)
```

## 배포 (Cloudflare Pages)

- 프로젝트 `genrank-six-panel` · 빌드 명령 없음(정적 `public/` + `functions/`) · 출력 디렉터리 `.` (Pages Functions 사용).
- Settings → Variables and Secrets: **`GENRANK_API_KEY`(Secret) = `grk_...`**. 없으면 데모(스냅샷) 모드.
- `main`에 커밋이 올라가면 자동 배포. 다른 브랜치는 프리뷰 배포(`<branch>.genrank-six-panel.pages.dev`)로 열린다.

## 폴더 구조

```
functions/            Cloudflare Pages Functions — / · /card · /api/* · /q/[slug] · /ai/[slug] · /c/[slug]
lib/interview.mjs     되묻기 판별 · 주제 분류 · 집계 · 한 줄 훅 · 프리셋(질문 8 · 카테고리 4 · AI 6곳)
lib/genrank.mjs       GenRank.com API v2 클라이언트(캐시·ETag) · 라이브/스냅샷 폴백 · 지난 판 비교 · /api 핸들러
lib/pages.mjs         SSR 페이지 핸들러 + /card 쿼리 검증(parseCardAnswers)
lib/snapshot.mjs      2026-12-20 주 스냅샷(분석 결과만) — scripts/build-snapshot.mjs가 생성
public/render.mjs     HTML 렌더러 (스무고개 카드 폼 · 이번 주 판 · 질문/AI/카테고리/내 카드 페이지 · 404)
public/prompt.mjs     완성된 질문 생성 (브라우저·서버 공용)
public/card.mjs       내 스무고개 카드 주소 만들기 (브라우저·서버 공용)
public/app.js         브라우저 동작 (칸 선택 → 질문 갱신 · 프리셋 · 복사 · ChatGPT/Claude 링크 · 카드 링크 · 저장)
public/card.js        내 스무고개 카드 페이지 동작 (복사 · 공유)
public/styles.css     종이 서식(스무고개 카드) 스타일 — 그라데이션 없음, 모바일 먼저
public/og/*.png       페이지별 OG 이미지 19장
docs/screenshots/     실제 배포 화면 스크린샷 (1280px · 390px) — README 갤러리
scripts/              test · live-check · build-snapshot · build-og-data · og-pages.py
server.mjs            로컬 Node 서버 (의존성 0)
```

## 쓴 AI 도구와 남의 자료

- **Anthropic Claude** — 코드·문서 초안 작성, 리뷰, 테스트 케이스 작성에 사용(범위는 이 저장소 전체).
- **데이터**: GenRank.com API v2만 사용(`questions/{slug}/results`, `runs`). 출처: GenRank.com.
- **폰트**: 오픈소스 Pretendard(`public/fonts/`, 라이선스 `public/fonts/NOTICE.md`). 아이콘·그림은 자체 제작.
