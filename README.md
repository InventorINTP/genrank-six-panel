# AI 면접표 — 화장품 추천을 받기 전에, AI가 되묻는 것부터 답해 둡니다

**ChatGPT에 "기초 화장품 브랜드 추천해 줘"라고 쳤더니 "피부 타입과 예산을 알려주시면 더 좁혀서 추천해 드릴게요"만 돌아왔을 때, AI가 되묻기 전에 미리 답해 두는 면접표를 만들어 주는 웹 서비스입니다.**

- 라이브: <https://genrank-six-panel.pages.dev>
- 데이터: **GenRank.com API v2** — 이번 주 한국어 지수 측정 결과의 **AI 6곳 답변 원문**(`response_text`)만 사용합니다. **출처: GenRank.com**
- 이 저장소는 GenRank.com 개발·영상 공모전 2027 개발 트랙 참가작이며, GenRank.com의 공식 서비스가 아닙니다.

## 무엇을 하나요

GenRank.com은 매주 한국어 질문을 AI 서비스 6곳(GPT-6 Luna · Naver AI Briefing · Claude Haiku 5.5 · Gemini 3.5 Flash-Lite · Google AI Overviews · Naver AI Tab)에 던져 답변을 모은다. 이 서비스는 그 **답변 원문**을 읽고, AI가 곧바로 추천하지 않고 사용자에게 **되묻는 문장**("…알려주시면 더 좁혀서 추천해 드릴게요")을 찾아 센다.

이번 주(2026-12-20 측정) 스냅샷 기준: 화장품 질문 8개 · 답변 **48개** 가운데 **28개(58.3%)**가 되물었고, 가장 많이 묻는 것은 **피부 타입 26회 · 피부 고민 19회 · 예산 15회 · 품목·제형 8회 · 용도·상황 4회**였다.

1. **면접표 (홈 `/`)** — 01 질문 + 02~06 다섯 칸(피부 타입 · 피부 고민 · 예산 · 품목·제형 · 용도·상황)을 고르면, AI에게 그대로 붙여넣을 **완성된 질문**이 나온다. 복사 버튼, **ChatGPT에서 열기**(`chatgpt.com/?q=…`), **Claude에서 열기**(`claude.ai/new?q=…`), 내 면접표 저장(localStorage)이 바로 이어진다. 질문을 바꾸면 "이 질문에 AI 6곳 중 몇 곳이 물었나" 힌트가 따라 바뀐다.
2. **질문별 (`/q/<question-slug>`)** — 질문 8개마다 AI 6곳 중 몇 곳이 되물었는지, 무엇을 물었는지(주제별 횟수·어느 AI인지), **AI가 실제로 쓴 되묻기 문장**, GenRank.com 원본 링크.
3. **AI 면접관 (`/ai/<model-slug>`)** — AI 6곳마다 질문 8개 기준 되묻기 성향(Claude Haiku 5.5 8/8 · GPT-6 Luna 6/8 · Google AI Overviews 6/8 · Naver AI Tab 6/8 · Gemini 3.5 Flash-Lite 2/8 · Naver AI Briefing 0/8), 주로 묻는 것, 대표 문장.
4. **카테고리 (`/c/<category-key>`)** — 스킨케어 · 클렌징 · 남성 화장품 · 더마·트러블 케어 질문 묶음의 되묻기.
5. **/api/status · /api/question?slug=** — 이번 주 측정 주·질문 목록·분석 JSON.

## 어떻게 만드나 (계산 규칙)

모든 숫자는 GenRank.com API v2 응답의 `response_text`에서 **이 서비스의 규칙**으로 센 값이며, GenRank.com의 공식 지표가 아닙니다(화면에도 밝힙니다).

1. **되묻기 찾기** (`findAskBlock`, `lib/interview.mjs`) — 답변에서 `(알려|말씀해)\s*주(시면|세요|시겠어요|시겠습니까|시겠어)` 에 맞는 문장을 찾고, 그 문장과 바로 뒤에 붙은 목록(`- …`)을 꺼낸다. `참고해 주세요` 같은 당부는 제외한다.
2. **주제 묶기** (`classifyTopics`) — 그 문장·목록에 나온 단어로 8가지 주제에 표시한다: 피부 타입 · 피부 고민 · 예산 · 품목·제형 · 용도·상황 · 연령·성별 · 피해야 할 성분 · 국내 제품 여부. 면접표 문항은 이중 많이 묻는 다섯 가지다.
3. **집계** (`summarizeQuestions`) — 질문별·AI별·카테고리별 되묻기 횟수와 비율(반올림 0.1%p).
4. **완성된 질문** (`buildPrompt`, `public/prompt.mjs` — 브라우저·서버 공용) — 고른 칸을 한국어 문장으로 잇고 마지막에 선택한 질문과 "위 조건에 맞는 브랜드와 제품을 추천해 주세요."를 붙인다.

브랜드 순위·언급 수·인용 출처는 **쓰지 않습니다**(스냅샷에도 담지 않음). AI 추천은 제품 품질·판매량 순위가 아닙니다.

## GenRank.com API 경로 · 캐시 · 한도

| 언제 | 호출 | 캐시 |
| --- | --- | --- |
| 질문 페이지 `/q/<slug>` · `/api/question` | `GET https://www.genrank.com/api/v2/questions/{slug}/results?language=ko` | 메모리 12시간 + ETag(`If-None-Match` → 304) |
| 홈 · `/ai/` · `/c/` · `/api/status` | `GET https://www.genrank.com/api/v2/runs?language=ko&scope=national&weeks=1` | 메모리 5분 |

- **새 주차 갱신**: `/runs`의 `week_start`가 스냅샷 주(`2026-12-20`)와 같으면 질문 호출 없이 스냅샷을 그대로 쓰고, **새 주차가 나오면 질문 8개를 라이브로 다시 불러** 재계산(12시간 캐시, 출처 `live`). → 질문 호출은 새 주차마다 최대 8회.
- **한도 보호**: 호출 한도(대회 키 분당 30 · 하루 1,000 · 월 10,000) 안에서 위 캐시로만 부른다. 429/503/타임아웃이면 `lib/snapshot.mjs`(2026-12-20 주)로 화면을 보여 주며 안내 문구를 띄운다.
- **API 키**: 서버(Cloudflare Pages Functions의 Secret `GENRANK_API_KEY` 또는 로컬 `.env`)에서만 쓴다. 브라우저로 나가지 않고 저장소에도 없다.

## 페이지와 검색 노출

- `/`(홈) · `/q/<slug>`(8) · `/ai/<slug>`(6) · `/c/<key>`(4) — 모두 Cloudflare Pages Functions(`functions/**`)와 `server.mjs`가 **첫 HTML에** 제목·설명·수치·되묻기 문장·canonical·페이지별 `og:image`를 넣어 서버 렌더한다. 숨김 로딩 문구 없음.
- 페이지별 OG 이미지 19장 `public/og/*.png`(1200×630), 기본 `public/og.png`, `public/robots.txt`(전체 허용), `public/sitemap.xml`(19 URL).

## 로컬 실행

```bash
# Node 18+ · 의존성 0개
node server.mjs              # http://localhost:8787 — API 키가 없으면 스냅샷(미리보기) 모드
node scripts/test.mjs        # 자체 점검 50개 (분석·집계·질문 생성·가짜 fetch 라이브 경로·SSR·자산)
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
functions/            Cloudflare Pages Functions — / · /api/* · /q/[slug] · /ai/[slug] · /c/[slug]
lib/interview.mjs     되묻기 판별 · 주제 분류 · 집계 · 상수(질문 8 · 카테고리 4 · AI 6곳)
lib/genrank.mjs       GenRank.com API v2 클라이언트(캐시·ETag) · 라이브/스냅샷 폴백 · /api 핸들러
lib/pages.mjs         SSR 페이지 핸들러
lib/snapshot.mjs      2026-12-20 주 스냅샷(분석 결과만) — scripts/build-snapshot.mjs가 생성
public/render.mjs     HTML 렌더러 (면접표 폼 · 질문/AI/카테고리 페이지 · 404)
public/prompt.mjs     완성된 질문 생성 (브라우저·서버 공용)
public/app.js         브라우저 동작 (칸 선택 → 질문 갱신 · 복사 · ChatGPT/Claude 링크 · 저장)
public/styles.css     종이 서식(면접표) 스타일 — 그라데이션 없음, 모바일 먼저
public/og/*.png       페이지별 OG 이미지 19장
scripts/              test · live-check · build-snapshot · build-og-data · og-pages.py
server.mjs            로컬 Node 서버 (의존성 0)
```

## 쓴 AI 도구와 남의 자료

- **Anthropic Claude** — 코드·문서 초안 작성, 리뷰, 테스트 케이스 작성에 사용(범위는 이 저장소 전체).
- **데이터**: GenRank.com API v2만 사용(`questions/{slug}/results`, `runs`). 출처: GenRank.com.
- **폰트**: 오픈소스 Pretendard(`public/fonts/`, 라이선스 `public/fonts/NOTICE.md`). 아이콘·그림은 자체 제작.

## 화면 확인

로컬에서 `node server.mjs`를 열고 1280px·390px에서 확인했습니다. 라이브 배포 후 `docs/screenshots/`에 스크린샷을 넣습니다.
