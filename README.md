# AI 스무고개 — 화장품 추천 전, AI가 먼저 묻는 질문부터 답해 둡니다

GenRank.com API v2의 AI 6곳 답변 원문에서 **되묻기 문장**을 세어, "기초 화장품 브랜드 추천해 줘"라고 묻기 전에 미리 답해 둘 **6칸 스무고개 카드**와 ChatGPT·Claude에 그대로 붙여넣을 완성 질문을 만드는 웹 서비스(v4.2)입니다. 브랜드 순위·언급 수·차트는 쓰지 않습니다. **출처: GenRank.com**

- **라이브**: https://genrank-six-panel.pages.dev · **코드**: https://github.com/InventorINTP/genrank-six-panel (이 저장소는 GenRank.com 개발·영상 공모전 2027 개발 트랙 참가작이며 GenRank.com 공식 서비스가 아닙니다)
- **로컬 실행**: Node 18+, 의존성 0. `node server.mjs` → http://localhost:8787 (API 키가 없으면 2026-12-20 스냅샷 미리보기 모드) · **테스트**: `node scripts/test.mjs` → **70 / 70 통과** · 라이브 점검: `node scripts/live-check.mjs`
- **주요 API 경로(GenRank.com API v2, 서버에서만 호출)**: `GET https://www.genrank.com/api/v2/questions/{slug}/results?language=ko` → `{week_start, question{slug,text,categories[]}, models[{model_id,name,provider}], responses[{model_id,response_text}]}` · `GET https://www.genrank.com/api/v2/runs?language=ko&scope=national&weeks=1` → `{runs[{week_start,status}]}` · 지난 판 비교는 `runs?weeks=4` 뒤 `questions/{slug}/results?week=YYYY-MM-DD` 8회
- **이 서비스 API**: `GET /api/status` → `{ok, mode, week_start, runStatus, questionCount, questions[{slug,chip,text,categoryKey,href,genrankUrl}], categories[{key,name,href,genrankUrl}], quota}` · `GET /api/question?slug=<slug>` → `{ok, mode, week_start, question{slug,text,total,followUpCount,followUpRate,topics[],responses[]}}`
- **UI 구조(텍스트 설명)**: 최대 너비 780px 종이 서식. 색: 책상 `#e7e3d8` · 종이 `#fbfaf4` · 잉크 `#1b1f24` · 초록 강조 `#0e4f3a` · 형광펜 `#ffe066` · 경고 `#a8392a`, 그라데이션 0. 글꼴 Pretendard Variable(자체 호스팅), 본문 16px/1.62, H1 2.3~3.5rem/900, 번호·진행표시는 모노스페이스. 세로 단일 열: 헤더(잉크 밑줄) → 히어로(제목·한 줄 실측 훅·6칸 CTA·프리셋 3개) → 스무고개 카드(01~06 번호·18px 체크칸·진행 체크칸 6개·`6 / 6칸`·6칸 완성 시 -3° 도장) → 완성된 질문 상자(`#fffef8`) → 이번 주 판 → 질문 8행 → AI 6행 → 계산 방법. 선택지는 999px 알약(선택 시 검은 바탕/흰 글자), 원본 링크는 초록 테두리 버튼. 560px 이하: 제목 13vw·CTA 전체 너비·버튼 2열(주요 버튼 1열)·가로 넘침 0px(390·1280px 실측)
- **첫 화면 기본값(v4.2)**: 서버가 첫 프리셋 「올리브영 가기 전 · 민감성·홍조」로 6칸을 미리 채워, 첫 HTML부터 완성 질문·체크칸 6개·완성 도장을 보여 줍니다. 칸을 바꾸면 즉시 갱신되고 「칸 비우기」로 빈 카드로 돌아갑니다.

## 화면과 흐름

- `/` — 첫 화면 예시 카드 → 칸 선택·프리셋 3개·완성 질문 복사·ChatGPT/Claude 열기(`?q=`)·localStorage 저장·`/card?...` 링크 복사 → **이번 주 스무고개 판**(1위·지난 판 대비·다음 판 D-day) → 질문 8행 → AI 6행.
- `/card?...` — 고른 6칸과 완성 질문을 주소에 담은 카드(`encodeCardQuery`/`parseCardAnswers`, 선택지 화이트리스트, `noindex,follow`, sitemap 제외).
- `/q/<slug>`(8) — 질문별 되묻은 AI 수·주제별 횟수·AI가 실제로 쓴 문장·큼직한 GenRank.com 원본 버튼. `/ai/<slug>`(6) — AI별 성향(Claude 8/8 … 네이버 AI 브리핑 0/8)·대표 문장. `/c/<key>`(4) — 카테고리 질문 묶음. `/sitemap.xml`(19)·`/robots.txt`·`/og/*.png`(19)·404·오류 페이지.
- **GenRank.com 원본 연결**: 모든 실측 숫자·표·문장 바로 옆에 `<a data-genrank="1" href="https://www.genrank.com/ko-kr/..." target="_blank" rel="noopener">… →</a>`를 둡니다. `/q`·`/ai`·`/c` 머리 아래 `.src-btn-big`(48px 초록 버튼), 홈 질문 8행·AI 6행 아래 `.row-src .src-inline`(초록 테두리 칩), 첫 화면 수치 옆 `GenRank.com 원본 →`.

## 계산 규칙

모든 숫자는 GenRank.com API v2 `response_text`를 이 서비스의 규칙으로 센 값이며 GenRank.com 공식 지표가 아닙니다(화면에도 밝힘). `findAskBlock`(알려주시면/알려주세요/말씀해 주시면 문장과 뒤따른 목록) → `classifyTopics`(피부 타입·고민·예산·품목·제형·용도·상황·연령·성별·피해야 할 성분·국내 여부 8주제) → `summarizeQuestions`(질문·AI·카테고리별 횟수·비율) → `headlineHook`(모두 되물은 AI와 한 번도 안 되묻은 AI 대조) → `buildPrompt`(6칸 → 한국어 질문 문단).

## 새 주차 갱신 · 캐시 · 실패 대응

- `lib/genrank.mjs` `getAllAnalyses()`: `/runs`의 `week_start`가 스냅샷 주(2026-12-20)와 같으면 질문 호출 없이 스냅샷, 새 주차면 질문 8개를 라이브로 다시 불러 재계산(12시간 메모리 캐시, `If-None-Match`→304). `/runs`는 5분 캐시. API 키는 Cloudflare Secret/`.env`에만 있고 브라우저로 나가지 않습니다.
- `getPreviousSummary()`: `weeks=4`에서 직전 완료 주를 찾아 질문 8개를 `week=`로 다시 불러 1위 유지/역전·전체 되묻기 비율 변화를 계산(12시간 캐시). 첫 화면 지연 방지를 위해 `PREVIOUS_TIMEOUT_MS=2500`만 기다리고, 실패·타임아웃은 `null`로 두어 "지난 판 기록을 아직 불러오지 못했습니다" 문구로 대체(실패 5분 캐시).
- **오류·빈 결과 화면**: 404는 `renderNotFoundPage`, 500/503은 `renderErrorPage`(`public/render.mjs`)로 noindex·안내·다시 시도/홈 링크를 보여 줍니다. GenRank.com API 429/503/타임아웃이면 `lib/snapshot.mjs` 값 + 빨간 점선 `.notice` 안내 상자. 빈 `/card`는 "홈에서 6칸을 고르면 이 카드가 채워집니다" 안내. 빈 화면·콘솔 오류 0(모바일 390·데스크톱 1280 실측).

## 디자인 상세

종이 서식과 스무고개 카드가 모티프입니다. 1.5px 잉크색 실선 테두리, 카드·이번 주 판에 5px 오프셋 그림자(프리셋 2px), 구분선은 1px 점선 `#c8c3b2`. 페이지 여백은 데스크톱 18px·모바일 14px. 선택 알약은 최소 높이 40px(모바일 44px), 버튼은 44px, 히어로 CTA는 52px. 완성 질문 상자는 `#fffef8`·최소 높이 92px·`pre-wrap`. `:focus-visible`은 초록 3px 외곽선, `aria-live`는 진행 칸 수와 완성 질문에 적용, 스킵 링크·`prefers-reduced-motion` 지원. 그라데이션·이모지 아이콘 없음(테스트 확인). 실제 캡처 16장은 `docs/screenshots/`(1280·390px)에 있습니다.

## 폴더 구조

```
functions/          Cloudflare Pages Functions (/ · /card · /api/* · /q · /ai · /c)
lib/genrank.mjs     GenRank.com API v2 클라이언트(캐시·ETag)·라이브/스냅샷 폴백·지난 판 비교
lib/interview.mjs   되묻기 판별·주제 분류·집계·훅·SHEET_FIELDS·PRESETS
lib/pages.mjs       SSR 핸들러·/card 쿼리 검증(parseCardAnswers)
lib/snapshot.mjs    2026-12-20 주 스냅샷(분석 결과만)
public/render.mjs   HTML 렌더러(홈 카드·이번 주 판·질문/AI/카테고리/내 카드·404/오류)
public/app.js       칸 선택→질문 갱신·프리셋·복사·카드 링크·저장
public/{styles.css,prompt.mjs,card.mjs,card.js} · public/og/*.png(19) · scripts/ · server.mjs
```

## 쓴 AI 도구와 남의 자료

- **Anthropic Claude** — 코드·문서 초안, 리뷰, 테스트 작성(저장소 전체).
- **데이터**: GenRank.com API v2(`questions/{slug}/results`, `runs`)만 사용. **출처: GenRank.com**.
- **폰트**: 오픈소스 Pretendard(`public/fonts/`, 라이선스 동봉). 아이콘·그림은 자체 제작.
