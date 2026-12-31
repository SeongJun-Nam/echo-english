# Echo Work Log

이 문서는 추가 전용(append-only) 작업 기록이다. 기존 항목을 덮어쓰지 않는다.

## 2026-08-28 · Large · 모바일 정적 배포 전환

### 목표

- 기존 루틴보드처럼 별도 온라인 애플리케이션 서버 없이 Cloudflare Pages 주소로 모바일에서 접근 가능하게 구성한다.
- 로컬 Python 서버 기능은 유지하되, Pages에서는 내장 영어 학습 콘텐츠로 정상 동작하게 한다.

### 조사

- Cloudflare Pages Direct Upload와 Wrangler 배포 절차를 공식 문서에서 확인했다.
- 현재 Cloudflare 계정과 기존 `routine-board` Pages 프로젝트를 확인했다.
- 정적 Pages에서는 `/api/articles`, `/api/article`, `/api/daily-conversation` Python API가 실행되지 않는 제약을 확인했다.

### 수정

- 앱 시작 시 `/api/health`의 JSON 응답을 검사해 서버 모드와 정적 모드를 구분하도록 `app.js`를 수정했다.
- 정적 모드에서는 뉴스 API 오류 대신 내장 레슨과 Level 1·2·3을 제공하도록 폴백을 추가했다.
- 일상 회화는 날짜별 로컬 생성·캐시 콘텐츠를 사용하도록 기존 폴백 흐름과 연결했다.
- Pages 산출물 생성용 `build-pages.ps1`, 응답 헤더용 `_headers`, `pages-dist/` Git 제외 설정을 추가했다.
- 서비스 워커 캐시 버전을 `20260828-pages-static-1`로 갱신했다.

### 복구 및 실패 기록

- PowerShell 실행 정책 때문에 `build-pages.ps1` 직접 실행이 차단되어 `powershell -ExecutionPolicy Bypass -File .\build-pages.ps1` 방식으로 검증했다.
- 자동 브라우저 연결이 제공되지 않아 모바일 스크린샷 자동 검증은 수행하지 못했다.
- 첫 PowerShell HTTPS 확인에서 일시적인 522/TLS 오류가 있었으나 `curl`로 운영 도메인의 HTTP 200 응답을 다시 확인했다.

### 검증

- `node --check app.js` 및 `node --check service-worker.js` 통과.
- `git diff --check` 통과.
- 로컬 정적 묶음에서 `/` 200, `/api/health` 404를 확인해 서버 없는 조건을 검증했다.
- Cloudflare Pages 운영 주소 `https://echo-english-db6.pages.dev/`에서 HTML, 모바일 viewport, manifest, service worker와 보안 헤더 응답을 확인했다.
- Wrangler 4.127.0으로 `echo-english` 프로젝트 생성 및 production 배포 완료.

### 남은 리스크

- 로그인과 학습 기록은 현재 브라우저 `localStorage` 기반이므로 기기 사이에서 자동 동기화되지 않는다.
- 정적 Pages에서는 최신 News in Levels 목록 자동 갱신이 없고 내장 레슨을 사용한다. 최신 기사 연동은 로컬 Python 서버 실행 시에만 제공된다.
- 실제 iOS·Android 기기별 레이아웃과 마이크 권한은 사용자 기기에서 최종 확인이 필요하다.

## 2026-08-28 · Small · Git 및 운영 배포 마무리

### 수행 및 검증

- 정적 Pages 전환 소스와 운영 문서를 Git 커밋 `cf41873`으로 저장했다.
- 깨끗한 커밋 상태에서 Pages production을 다시 배포했으며 배포 ID는 `a55acb6d`이다.
- 운영 별칭은 계속 `https://echo-english-db6.pages.dev/`를 사용한다.

## 2026-08-28 · Small · 음성·영상 UX 결정

### 조사 및 판단

- 현재 `Biodegradable tampons`에는 검증된 SoundCloud 음성 트랙이 있고, 영상 원본·라이선스·짧은 클립 URL은 준비되어 있지 않다.
- 모바일 쉐도잉의 핵심은 반복 재생이므로 기본 경로는 음성으로 유지한다.
- 영상은 향후 출처가 확인된 10~20초 선택형 티저로만 추가하고, 사용자 클릭 후 지연 로딩하며 자동 재생하지 않기로 결정했다.

### 산출물 및 남은 리스크

- 상세 원칙을 `MEDIA_STRATEGY.md`에 기록했다.
- 실제 영상 도입에는 출처·라이선스·썸네일·모바일 데이터 사용량 검증이 추가로 필요하다.

## 2026-08-30 · Medium · 이해력 베타 초안 P0-1

### 목표

- 쉐도잉 화면에 어휘 이해 루프를 추가해 문장 단위 학습을 클릭 사전·복습으로 확장한다.

### 수정

- News와 Daily 문장의 영어 토큰을 클릭 가능한 Word Lab 버튼으로 렌더링했다.
- 클릭 시 Free Dictionary API에서 발음·정의를 지연 조회하고, 연결 실패 시 브라우저 TTS로 발음 연습이 가능하도록 안내한다.
- `모르는 단어로 저장`을 추가하고 프로필별 localStorage에 단어·반복 횟수·다음 복습일을 저장한다.
- 모바일 폭에서 읽기 쉬운 단어 버튼·사전 dialog 스타일을 추가했다.
- 캐시 버전을 `20260830-beta-comprehension-1`로 갱신했다.

### 검증

- `node --check app.js`, `node --check service-worker.js`, `git diff --check` 통과.
- Free Dictionary API의 `alternative` 응답을 확인했다.
- Pages 정적 묶음과 운영 주소에서 Word Lab·SRS 저장 코드, 모바일 viewport, service worker 헤더를 확인했다.
- Cloudflare Pages production 배포 ID: `beb20615`.

### 남은 리스크

- 현재 SRS는 최소 저장 구조이며, 실제 복습 큐 화면과 SM-2/FSRS 간격 계산은 다음 베타 검토 항목이다.
- 외부 사전 API 호출은 온라인 상태에서만 뜻을 채우며, 사전 데이터 라이선스 표시는 후속 검토가 필요하다.
- VOA 자동 수급과 긴 글 읽기·듣기 모드는 아직 구현하지 않았다.

## 2026-08-30 · Medium · Word Lab 오류·복습·숙어 선택 보완

### 수정

- 외부 사전 요청에 4초 제한을 넣고 `rank as`, `products`, `biodegradable` 등 핵심 베타 단어·숙어의 내장 뜻 폴백을 추가했다.
- 저장 후 바로 여는 복습 큐를 추가하고 `다시`/`알았어요` 버튼으로 다음 복습일과 반복 횟수를 갱신하도록 했다.
- 단어 클릭은 단일 단어 조회로 유지하고, 문장 텍스트 드래그 선택(2~80자)은 여러 단어 표현 조회·저장으로 분리했다.
- 서비스 워커와 정적 asset 버전을 `20260830-beta-comprehension-2`로 올려 기존 모바일 설치본 캐시를 갱신했다.

### 검증 및 배포

- Node 구문 검사, diff 검사, 정적 번들 파일 검사를 통과했다.
- 운영 주소에서 dictionary dialog, review dialog, 오프라인 폴백, 드래그 선택 코드를 확인했다.
- Cloudflare Pages production 배포 ID: `e6f271d0`.

### 남은 리스크

- 실제 모바일 브라우저에서 텍스트 드래그 동작과 외부 API 연결성은 기기별 최종 확인이 필요하다.
- 현재 복습 간격은 경량 규칙이며, 정식 FSRS 알고리즘과 복습 전용 진입점은 베타 피드백 후 결정한다.

## 2026-08-30 · Medium · 모바일 사전 실패·선택 범위 보완

### 수정

- 외부 사전이 실패해도 `single-use`, `products`, `alternative` 등 베타 핵심 어휘는 내장 사전으로 즉시 표시하도록 확장했다.
- 사전 실패 메시지를 단절형 오류 대신 오프라인에서도 저장·발음·복습을 계속할 수 있는 안내로 변경했다.
- 드래그 선택 범위를 Range 기준으로 분석해 단어 중간을 선택해도 앞뒤 단어 경계까지 자동 확장했다.
- 모바일 길게 누르기 선택을 위해 `selectionchange`와 `mouseup`을 함께 사용하고, 선택 가능한 토큰 스타일을 추가했다.
- 서비스 워커 버전을 `20260830-beta-comprehension-4`로 올렸다.

### 검증 및 배포

- Node 구문 검사, diff 검사, 정적 번들 생성 통과.
- Cloudflare Pages production 재배포 완료. 배포 ID: `8e6e4d59`.
- 운영 별칭 `https://echo-english-db6.pages.dev/`에서 내장 사전·Range 보정 코드와 캐시 버전을 확인했다.

### 남은 리스크

- 실제 휴대폰의 브라우저별 텍스트 선택 동작은 기기에서 최종 확인이 필요하다.
- 일반 어휘 전체를 오프라인 정의로 제공하는 것은 범위가 크므로, 나머지는 API 재시도 또는 다음 어휘팩에서 확장한다.

## 2026-08-30 · Medium · 사전 다중 폴백 보강

- Free Dictionary API 단일 의존을 제거하고 Wiktionary/Datamuse 계열의 외부 정의 경로와 핵심 어휘 내장 정의를 함께 사용하도록 보강했다.
- `issue`, `efforts`, `to`, `tackle`, `this` 등 실제 문장에 자주 등장하는 단어를 내장 폴백에 추가했다.
- 뜻을 찾지 못해도 단어 저장·브라우저 발음·복습은 중단되지 않도록 상태 문구를 정리했다.
- 서비스 워커 버전을 `20260830-beta-comprehension-6`으로 올리고 Pages production에 재배포했다. 배포 ID: `e80c3a8c`.
- Node 구문 검사, diff 검사, 운영 정적 파일 응답 검증을 통과했다.

## 2026-08-30 · Small · 품사 표시·저장

- 단어 조회 결과에 명사·동사·형용사·부사 등 품사 배지를 추가했다.
- Free Dictionary API와 Datamuse 응답의 품사 표기를 한국어로 변환하고, 내장 베타 단어에도 품사를 지정했다.
- 저장 레코드와 복습 큐에 `partOfSpeech`를 함께 보존·표시한다.
- 캐시 버전을 `20260830-beta-comprehension-7`로 갱신하고 Pages production에 배포했다. 배포 ID: `1734c762`.

## 2026-08-30 · Small · 일반 단어 묶음 의미 표시

- `plastic item`처럼 숙어가 아닌 다단어 선택은 숙어 안내문만 보여주지 않고 선택 범위와 각 단어의 개별 의미를 함께 표시하도록 변경했다.
- 단어별 의미가 있는 경우 내장 베타 사전에서 즉시 표시하고, 없는 경우 해당 단어만 온라인 확인 대상으로 안내한다.
- 서비스 워커 버전을 `20260830-beta-comprehension-5`로 갱신했다.
- 구문 검사·번들 생성 및 Cloudflare Pages production 배포를 완료했다. 배포 ID: `55631431`.

## 2026-08-30 · Small · 모바일 숙어 선택 보완

- 모바일 길게 누르기에서 `mouseup` 이벤트가 누락될 수 있어 `selectionchange` 기반 숙어 선택 감지를 추가했다.
- 서비스 워커 버전을 `20260830-beta-comprehension-3`으로 갱신했다.
- Node 구문 검사와 Pages production 재배포를 완료했다. 배포 ID는 `2b8cdde2`다.

## 2026-08-30 · Medium · 날짜별 단어 복습 게임

- 메인 상단에 `단어 복습` 진입 버튼과 별도 Word Lab 복습 섹션을 추가했다.
- 저장 시 `savedDates`를 누적해 오늘·이전 저장 날짜별 단어 세트를 확인할 수 있게 했다.
- 단어 카드 앞면에는 영어 단어와 품사를 표시하고, 카드를 누르면 뜻이 나타나도록 구성했다.
- `다시 보기`/`알았어요` 버튼으로 경량 SRS 간격을 갱신하는 게임 루프를 연결했다.
- 다단어 선택 breakdown에서 단어·품사·뜻을 각 행으로 분리해 의미를 명확히 했다.
- 서비스 워커 버전을 `20260830-beta-comprehension-8`로 갱신하고 Pages production에 배포했다. 배포 ID: `7fddeb88`.

### 남은 리스크

- 실제 모바일 기기에서 날짜 선택과 카드 탭의 최종 촉감 검증이 필요하다.
- 기존 저장 데이터는 저장 시점 이전 날짜가 없어 새 저장부터 날짜별 분류가 정확히 누적된다.
## 2026-08-30 · Medium · Word Lab 최종 단계 및 재복습 복구

- Word Lab 리뷰 화면을 학습 workspace 뒤, footer 직전의 마지막 학습 블록으로 배치했습니다. 기존 레거시 마크업은 숨김 placeholder로 남기고 내부 ID를 제거해 중복 선택자 충돌을 방지했습니다.
- 4단계 원음 쉐도잉을 마친 뒤 `오늘 학습 완료 · 단어 복습 열기` 버튼으로만 Word Lab을 열 수 있도록 `echoVocabularyUnlocked` 게이트를 추가했습니다. 잠금 상태에서는 상단 단어 복습 버튼도 비활성화됩니다.
- 마지막 카드까지 평가한 뒤에도 `다시 복습하기` 버튼으로 인덱스를 0으로 되돌릴 수 있도록 완료 상태 렌더링을 추가했습니다. 기존 `다시 보기`/`알았어요`는 카드가 있을 때만 활성화됩니다.
- `app.js`, `service-worker.js`, 정적 자산 캐시 버전을 `20260830-beta-comprehension-9`로 갱신했습니다.
- 검증: `node --check app.js`, `node --check service-worker.js`, `git diff --check`, Pages 번들 생성 성공.
- 배포: Cloudflare Pages 프로젝트 `echo-english`; preview `https://1cc330cc.echo-english-db6.pages.dev`; production `https://echo-english-db6.pages.dev/`에서 HTML/캐시 버전과 재복습 버튼 반영 확인.

### 남은 리스크
- 실제 모바일 브라우저에서 쉐도잉 완료 버튼과 재복습 터치 흐름을 한 번 더 확인해야 합니다. 
## 2026-08-31 · Medium · 모바일 TTS 필터 및 상단 반응형 보정

- TTS 목록에서 Bubble, Boing, Bells, Zarvox 등 효과음· novelty 음성을 제외하고 일반 영어 음성만 선택되도록 필터링했습니다.
- 1200px 이하에서 상단 hero, 일일 학습 그리드, 콘텐츠 탭 설명을 세로/2열로 재배치해 좁은 화면에서 글자가 세로로 찢어지지 않도록 보정했습니다.
- 캐시 버전을 `20260831-beta-mobile-10`으로 갱신하고 Cloudflare Pages에 배포했습니다.
- 검증: Node 구문 검사, diff 검사, Pages 빌드 및 배포 성공. Production `https://echo-english-db6.pages.dev/`에서 새 캐시 버전 확인.

### 남은 리스크
- iOS에서 ‘데스크톱 웹 사이트 요청’이 켜져 CSS viewport가 넓게 보고되는 경우에는 브라우저 설정을 모바일 보기로 되돌려야 합니다.
- ‘토큰 소진 후 자동 트리거’는 Codex 실행 토큰 한도에 관한 요청이라 웹 앱에서 감지·자동 재개할 수 없습니다. 앱 내부 학습 진행률과는 별개입니다.
## 2026-08-31 · Medium · Samantha 기본 음성 및 모바일 가독성 개선

- Auto TTS 기본 우선순위를 US English Samantha로 변경하고, Auto 옵션 라벨도 Samantha 기준으로 맞췄습니다. 효과음/novelty 음성 필터는 유지됩니다.
- 모바일에서 한국어 탭/버튼이 한 글자씩 세로로 쪼개지지 않도록 `writing-mode`, `word-break: keep-all`, 가로 스크롤 및 적정 최소 너비를 적용했습니다. 작은 화면에서도 본문 글자 크기를 유지합니다.
- 캐시 버전 `20260831-beta-mobile-11`로 갱신 후 Cloudflare Pages에 배포했습니다.
- 검증: Node 구문 검사, diff 검사, Pages 빌드·배포 성공.

### 남은 리스크
- iOS에서 데스크톱 사이트 요청이 켜진 경우 CSS viewport가 넓게 잡힐 수 있으므로 모바일 사이트 보기로 전환해야 합니다.
## 2026-08-31 · Medium · 2회 Loop 잔여 보완

- Loop 1: 저장된 비자연 음성 URI가 남아 있을 경우 Auto로 안전하게 되돌리고, 모바일 한국어 레이블의 세로 분리를 방지하는 최종 가독성 규칙을 추가했습니다.
- Loop 2: TTS 안내 문구도 Samantha 기준으로 정리하고 캐시 버전 `20260831-beta-mobile-12`로 갱신했습니다.
- 검증: `node --check app.js`, `node --check service-worker.js`, `git diff --check`, Pages 빌드·배포 성공.
- 배포: production `https://echo-english-db6.pages.dev/` 반영 확인.

### 남은 리스크
- 기기별 음성 엔진 이름과 제공 여부는 OS가 결정하므로 Samantha 미지원 기기에서는 필터링된 자연스러운 영어 음성으로 대체됩니다.
## 2026-08-31 · Medium · 터치 디바이스 강제 모바일 레이아웃 Loop

- iPhone의 데스크톱 사이트 요청처럼 CSS viewport가 넓게 보고되는 경우를 재현 원인으로 확인했습니다.
- `hover:none + pointer:coarse` 및 모바일 UA를 감지해 `touch-mobile` 클래스를 부여하고, hero/일일 페이지/문장 학습을 1열로 강제했습니다.
- 터치 모바일에서 탭과 선택 컨트롤은 가로 흐름과 충분한 글자 크기를 유지하도록 보정했습니다.
- 캐시 버전 `20260831-beta-mobile-13`으로 Cloudflare Pages 배포 예정입니다.

### 남은 리스크
- 데스크톱 브라우저의 터치 에뮬레이션은 실제 모바일 UA와 다를 수 있어 실기기 확인이 필요합니다.
## 2026-09-03 · Medium · UI polish loop 2

- 터치 모바일에서 상단 헤더가 PC형 가로 배치로 남지 않도록 제목·액션을 1열 모바일 흐름으로 보정했습니다.
- 모바일 학습 콘텐츠는 카드 구조를 유지하면서도 탭, 제목, 본문이 읽기 가능한 크기와 가로 흐름을 유지합니다.
- 캐시 버전 `20260903-ui-loop-14`로 Cloudflare Pages 배포했습니다.
- 검증: Node 구문 검사, diff 검사, Pages 빌드 및 production 반영 확인.
## 2026-09-05 · Large · 모바일 UX 벤치마크 및 2회 개선 Loop

- 벤치마크: Duolingo의 선형 학습 경로/내장 복습, Babbel의 Learn·Practice·Progress 분리와 짧은 레슨 구조를 확인했습니다.
- Loop 1: 모바일 뉴스 화면에서 중복 콘텐츠 탭을 숨기고 `레슨 설정` disclosure 버튼을 추가했습니다. 카테고리·콘텐츠 선택은 필요할 때만 열립니다.
- Loop 1: 학습 리듬 카드는 주간 원형 트랙과 설명을 축약하고, Today’s Route는 한 줄씩 읽히는 1열 경로로 정리했습니다.
- Loop 2: 일상 회화 모바일 화면에서 실제 쉐도잉 스튜디오를 먼저 보여주고 날짜·카테고리 탐색 패널은 아래로 이동했습니다.
- Loop 2: 글로벌 학습 모드 탭을 모바일 상단에 고정하고, TTS 설명·라이선스 보조 정보는 모바일에서 축약했습니다.
- TTS Auto 초기 라벨을 Samantha로 바로잡았습니다.
- 캐시 버전: `20260905-ux-loop-15`.
- 검증: Node 구문 검사, diff 검사, Pages 번들 및 배포 화면 확인 예정.

### 남은 리스크
- OS별 TTS 음성 제공 차이와 실제 iPhone Safari의 안전영역은 실기기에서 최종 확인이 필요합니다.

### 재검증 및 복구
- 첫 배포 화면에서 Auto TTS 라벨이 목록 재생성 순서 때문에 Google 문구로 되돌아가는 결함을 발견했습니다.
- 렌더링 원본 옵션 자체를 Samantha로 수정하고 캐시 버전을 `20260905-ux-loop-16`으로 올렸습니다.

### 최종 검증
- `node --check app.js`, `node --check service-worker.js`, `git diff --check`, `build-pages.ps1`을 다시 실행해 모두 통과했습니다.
- Cloudflare Pages 최종 preview `https://50f0aa74.echo-english-db6.pages.dev/`에서 TTS 기본 선택값이 `Auto · Samantha (US English)`로 표시되고, Samantha 미지원 환경에서는 Microsoft David 등 필터링된 일반 영어 음성으로만 대체되는 것을 확인했습니다.
- 모바일은 한 화면에 모든 설정을 축소하지 않고, 학습 모드 → 현재 레슨 → 필요 시 레슨 설정 → 실제 연습 순서로 정보 밀도를 단계적으로 낮췄습니다.
- 실제 iPhone Safari의 주소창·안전영역 조합은 기기별 차이가 있으므로 production에서 최종 터치 확인이 필요합니다.

## 2026-09-09 · Large · 지속 검수 Loop

- TODO/리스크 감사: 모바일 터치 레이아웃, 글로벌 모드 전환, 레슨 설정 disclosure, TTS 기본값, Pages 캐시 버전 연결을 재점검했습니다.
- 수정 판단: 현재 코드에서 즉시 재현되는 추가 회귀는 발견되지 않아 기존 동작을 보존했습니다. 모바일은 글로벌 탭에서 뉴스 원문/일상 회화를 전환하고, 뉴스 설정은 disclosure로 열며, 일상 회화는 로컬 콘텐츠 선택을 계속 사용할 수 있습니다.
- 검증: `node --check app.js`, `node --check service-worker.js`, `git diff --check`, `build-pages.ps1` 통과. 작업 트리 및 캐시 버전(`20260905-ux-loop-16`) 일치 확인.

### 남은 리스크
- 실기기 Safari에서 safe-area와 음성 엔진 제공 여부는 에뮬레이터만으로 확정할 수 없으므로 운영 주소의 iPhone 터치 검수 1회가 남아 있습니다.

## 2026-09-09 · Large · 상태 표시 개선 및 배포 검수 Loop

- 모바일 `레슨 설정` disclosure 버튼이 현재 학습 모드와 레벨을 `뉴스 원문 · Level 1 설정`처럼 표시하도록 개선했습니다. 모드 전환과 레벨 변경 시 라벨도 즉시 동기화됩니다.
- 캐시 버전을 `20260909-ux-loop-17`로 갱신했습니다.
- 검증: 정적 검사와 Pages 번들 생성 통과. Cloudflare Pages preview `https://fd12fb5b.echo-english-db6.pages.dev/?v=20260909-ux-loop-17`에서 HTTP 200 및 최신 캐시 버전을 확인했습니다. 원격 `app.js`에서도 상태 동기화 함수와 Samantha 기본값 문자열을 각각 확인했습니다.
- 배포 명령: `npx.cmd wrangler pages deploy pages-dist --project-name echo-english --branch main`

### 남은 리스크
- 현재 CUA 브라우저 surface가 제공되지 않아 새 preview의 실기기와 동일한 터치 제스처 검증은 수행하지 못했습니다. iPhone Safari에서 disclosure 열기와 레벨 전환을 한 번 더 확인해야 합니다.

## 2026-09-10 · Large · 추가 2회 검수 Loop

### Loop 1
- 터치 모바일 판별을 초기 1회 계산에서 `matchMedia` 변경 이벤트 기반 동기화로 개선했습니다. 화면/입력 환경이 바뀌어도 모바일 레이아웃 클래스가 stale 상태로 남지 않습니다.
- 검증: `node --check app.js`, `node --check service-worker.js`, `git diff --check` 통과.

### Loop 2
- News Lab/Conversation Studio 모드 탭에 `aria-pressed` 상태를 동기화해 현재 선택 상태를 시각·보조기기에서 함께 확인할 수 있게 했습니다.
- 캐시 버전을 `20260910-ux-loop-18`로 갱신하고 Cloudflare Pages에 배포했습니다.
- 배포: `https://d00de9b6.echo-english-db6.pages.dev/?v=20260910-ux-loop-18`
- 원격 검증: HTTP 200, 최신 캐시 버전, `syncTouchMobileClass`, `aria-pressed` 반영 확인.

### 남은 리스크
- 실제 iPhone Safari의 safe-area와 TTS 엔진 차이는 실기기 확인이 필요합니다. CUA surface 미제공으로 이번 Loop에서도 자동화된 실기기 제스처 검증은 수행할 수 없었습니다.

## 2026-09-28 · Medium · UI/UX 검토 및 비교 시안 — 1단계

- 목표: 현재 구현을 검토하고 모바일·데스크톱 공통 개선 방향을 별도 시안으로 비교. 앱 코드 수정·배포는 이번 요청에 포함하지 않음.
- TODO: [완료] 현황 조사 및 증거 확인 → [진행 중] 비교 시안 제작 → [대기] 검증·비교 보고.
- 시작 상태: AGENTS.md와 최근 WORK_LOG.md 확인. `git status --short` 출력 없음(깨끗한 작업 트리).
- 조사: 현재 앱은 이전 대화의 초기 녹색 UI가 아닌 보라색 테마이며, 정적 index.html에는 sidebar가 없음. 20260910-ux-loop-18 코드와 운영 주소 https://echo-english-db6.pages.dev/ 확인.
- 검증: 운영 UI의 데스크톱 및 390×844 CSS viewport 스크린샷/DOM 확인. 좁은 비터치 viewport에서 hero-grid가 약 103px + 260px 두 열로 남아 기사 카드가 찌그러짐. 해당 환경에서 workspace 시작 위치는 약 y=2189px. TTS 패널·중복 모드 선택·목표 카드가 연습보다 앞서 노출됨.
- 일상 회화 검토: 화면 상단에 TTS 설정과 긴 소개가 남아 있으며 날짜 탐색·출처 정보·연습이 같은 흐름에 혼재. 초보자 기본 경로와 숙련자 도구를 분리할 개선 여지가 있음.
- 남은 리스크: 390px 검증은 데스크톱 브라우저 크기 조절이며 실제 iPhone 터치/음성 검증은 아님. `.touch-mobile` 경로는 별도이므로 이를 모든 실기기 실패로 일반화하지 않음. 시안 수치·피드백은 예시로 표시하며 사용자 성과 개선을 측정한 것으로 주장하지 않음.

### 2단계 · 시안 제작

- TODO: [완료] 조사 → [완료] 시안 제작 → [진행 중] 검증·비교 보고.
- A ‘집중 학습’, B ‘루틴 홈’, ‘현재 구조 재구성’ 3개 방향을 같은 브랜드와 비교용 콘텐츠로 제작. 현재 구조는 스크린샷이 아닌 정보 순서 요약으로 명시.
- A는 현재 문장과 주 행동을 앞세우고, B는 추천 레슨에서 집중 세션으로 진입한다. 웹은 보조 패널, 모바일은 1열/하단 탐색으로 재배치. 화면 크기 선택은 시안용이며 음성·녹음·평가는 실제 수행하지 않는다.
- 보고서: `design-review-20260928.md`. 시안: `C:/Users/Desktop/.codex/visualizations/2026/08/25/01a03939-e5ea-7260-abf9-c491e6e0129e/echo-ux-directions.html`.
- 제작 검증: 원본을 다시 읽어 정상 HTML 확인. 실제 앱 파일과 배포 설정은 변경하지 않음. 다음 단계에서 상호작용 및 화면 폭을 검증한다.

### 3단계 · 최종 검증 및 비교

- TODO: [완료] 조사 → [완료] 시안 제작 → [완료] 검증·비교 보고.
- 검증: Node VM으로 시안 JavaScript 문법 확인(약 21KB). visualize 제공 렌더러로 임시 미리보기 http://127.0.0.1:60191/ 실행.
- 브라우저: A의 듣기→말하기 상태 전환, B의 오늘의 레슨 시작→집중 세션 진입, 현재 구조 재구성의 이어서 학습 이동, 3개 방향 carousel 동작 확인. 콘솔 error 로그 없음.
- 반응형: 390px에서 하단 내비게이션/1열 전환 확인. 320px 검사에서 표시 중인 B 세션의 제품 경계 밖 요소 없음, 주 행동 높이 54px. 데스크톱은 좌측 탐색·중앙 문장·우측 표현 패널을 화면으로 확인. viewport 임시 설정은 복원.
- 남은 리스크: 실제 음성·권한·계정·진도 저장은 시안 범위 밖이며 검증하지 않음. 브라우저 viewport는 실기기 Safari 검증을 대체하지 않음. 외부 제품의 최신 화면을 복제하거나 효과를 수치로 주장하지 않음.
- 최종 제안: 기존 보라색 브랜드를 유지한 A 집중 학습을 기본으로 하고, 첫 방문/새 레슨 선택에는 B 루틴 홈을 사용. 앱 수정·배포·Git 커밋은 수행하지 않음.

## 2026-09-29 · Medium · 랜덤 문장 받아쓰기 UI/UX 초안 — 1단계

- 목표: 앱이 불러주는 랜덤 문장을 받아쓰는 기능의 UI/UX 초안을 시안으로 제시. 앱 코드 수정·배포는 이번 요청에 포함하지 않음.
- TODO: [완료] 현황 조사 → [진행 중] 인터랙티브 시안 제작 → [대기] 검증·기록.
- 시작 상태: `git status --short` 결과 `M WORK_LOG.md`(이전 09-28 기록 미커밋), `?? design-review-20260928.md`. 사용자 변경으로 보고 건드리지 않음.
- 조사: 보라색 토큰(`styles.css:1851`), 학습 보기 탭 4개(문장 해부/소리 훈련/레벨 비교/쉐도잉, `index.html:144`), `speak(text, button, rate)`(`app.js:1852`), 레슨 문장 데이터(`lessons()`의 sentence/번역/덩어리) 확인. 받아쓰기는 기존 탭에 5번째 보기로 붙이는 방향이 가장 자연스러움.

### 2단계 · 시안 제작 및 검증

- TODO: [완료] 조사 → [완료] 시안 제작 → [완료] 검증·기록.
- 시안: https://claude.ai/artifact/KywpRCvStahbFnfDK61Fgi (원본은 세션 scratchpad의 `echo-dictation.html`). 흐름 4단계(듣기→쓰기→채점→고쳐 쓰기), 동작하는 모바일 프로토타입(브라우저 TTS 재생, 전체 쓰기/빈칸 채우기/단어 배열, 단어 수·첫 글자 힌트, 단어 단위 LCS 채점과 실수 유형 태그), 데스크톱 5번째 탭 배치, 채점 규칙 표, 코드 연결점(`lessons()`, `speak()`, `.view-switch`)과 결정 필요 항목을 포함.
- 검증: 시안 스크립트 `node --check` 통과. 앱 코드·캐시·배포는 변경하지 않음. Git 커밋하지 않음.
- 남은 리스크: 프로토타입 문장 5개는 예시이며 실제 레슨 데이터 연동은 아님. 실기기(iPhone Safari) TTS 재생과 키보드 올라올 때의 레이아웃은 확인하지 않음. 채점 규칙(철자 실수 절반 점수, 4회차부터 재생 감점)은 제안값이며 사용자 검증 전.

## 2026-09-29 · Medium · 랜덤 문장 받아쓰기 기능 구현 — 1단계

- 목표: 승인된 시안(https://claude.ai/artifact/KywpRCvStahbFnfDK61Fgi)을 학습 보기 5번째 탭 `받아쓰기`로 구현.
- 미결정 항목은 시안 추천값으로 진행: 랜덤 범위는 현재 레슨, 세션은 셔플 순서 + 틀린 문장 끝에 1회 재출제, 기록은 이 기기 localStorage.
- TODO: [진행 중] 마크업·로직·스타일 구현 → [대기] 정적 검사·로컬 브라우저 동작 검증 → [대기] 캐시 버전 갱신·Pages 번들·기록. 배포와 커밋은 사용자 확인 후.
- 시작 상태: `M WORK_LOG.md`, `?? design-review-20260928.md`(이전 작업물, 건드리지 않음).

### 2단계 · 구현

- TODO: [완료] 마크업·로직·스타일 구현 → [진행 중→완료] 검증 → [완료] 캐시 버전·Pages 번들·기록.
- `index.html`: 학습 보기 탭에 `받아쓰기` 추가, `#dictationView` 패널(방식 3종, 듣기/느리게/다른 문장, 입력·빈칸·단어 배열, 힌트, 결과, 세션 기록 사이드 패널).
- `app.js`: 받아쓰기 모듈을 기존 이벤트 바인딩 앞에 추가. 현재 레슨 문장을 셔플해 출제하고, 80점 미만 문장은 세션 끝에 1회 재출제. 단어 단위 LCS 채점(대소문자·문장부호 무시, 축약형 동일 처리, 철자 실수 절반 점수, 추가 단어 감점, 재생 4회부터 회당 2점·최대 10점 차감). 실수 유형 태그(복수형 -s, 동사 어미, 철자, 관사, 기능어, 단어 빠짐/추가). 기록은 `echoDictationLog`(문장별 최고점·시도·태그, 최대 300개), 방식은 `echoDictationMode`에 저장. 기본 방식은 Level 1 단어 배열 / 2 빈칸 / 3 전체 쓰기. `renderLevel()` 끝에서 `syncDictationSession()`으로 레슨이 바뀌면 세션 초기화. 탭 진입 시 워크스페이스 제목을 받아쓰기로 변경.
- `styles.css`: 받아쓰기 전용 스타일을 파일 끝에 추가(기존 보라색 토큰 사용, 900px 이하·touch-mobile 1열).
- 캐시 버전: `20260910-ux-loop-18` → `20260929-dictation-3`.

### 3단계 · 검증

- 정적: `node --check app.js`, `node --check service-worker.js`, `git diff --check` 통과. `build-pages.ps1`로 `pages-dist` 번들 생성.
- 채점 단위 테스트(Node): 축약형 동일 처리 100점, speak↔speaking=동사 어미, plan↔plans=복수형, walk↔walked=동사 어미 확인. 처음엔 철자 검사가 먼저 걸려 plans가 철자로 분류되고, 어미 검사가 두 단어를 이어붙여 판별하는 버그가 있어 순서·조건을 수정함.
- 브라우저(로컬 `python -m http.server 8765`, Chrome): 탭 진입, 전체 쓰기 Enter 채점(88점·복수형 태그), 빈칸 빈 입력 안내, 빈칸 오답 63점 → 재출제로 큐 4→5, 다시 쓰기 점수는 기록 제외(채점 수 1 유지), 단어 배열 100점, localStorage 기록 2건, 다른 탭 이동 시 제목 복원 확인. 콘솔 오류 없음.
- 실패·복구: ① 같은 캐시 버전(-1)으로 수정하자 서비스워커가 이전 app.js를 제공해 변경이 반영되지 않음 → 버전을 올리고 테스트 브라우저의 SW/캐시 해제. ② 390px 폭 iframe 검사에서 `.dictation-stage`가 32px 넘침(앱에 전역 border-box 없음) → 받아쓰기 영역에 border-box·min-width:0 적용 후 넘침 요소 0 확인. ③ Chrome 창 크기 조절은 적용되지 않아 같은 출처 390px iframe으로 대체 검증.
- 테스트용 localStorage 항목은 삭제, 테스트 탭·서버 종료.

### 남은 리스크
- 배포·커밋은 하지 않음(사용자 확인 대기). 실기기 iPhone Safari의 TTS·가상 키보드 동작은 미검증.
- 390px 비터치 폭에서 상단 hero-grid가 두 열로 찌그러지는 기존 문제(09-28 검토 P0)는 이번 범위 밖으로 그대로 남아 있음.
- 받아쓰기 탭은 STEP 진행(updateStep)과 연결하지 않아 진도 %에는 반영되지 않음.

### 4단계 · 커밋 및 배포

- 커밋: `2dc28e9 feat: add random sentence dictation tab` (app.js, index.html, service-worker.js, styles.css, WORK_LOG.md). `design-review-20260928.md`는 이전 작업물로 커밋에서 제외.
- 배포: `npx.cmd wrangler pages deploy pages-dist --project-name echo-english --branch main --commit-hash 2dc28e9` (wrangler 4.143.0). Preview `https://1fea49a8.echo-english-db6.pages.dev`, 운영 `https://echo-english-db6.pages.dev`.
- 원격 검증: 두 주소 모두 HTTP 200, `index.html`에 `data-view="dictation"`과 캐시 버전 `20260929-dictation-3`, 원격 `app.js`에 `gradeDictationText`·`openDictation` 확인.
- 남은 리스크: 실기기 iPhone Safari에서 받아쓰기 TTS·가상 키보드 동작 확인 필요. 기존 사용자는 서비스워커가 새 버전으로 교체된 뒤(재방문 1회) 탭이 보일 수 있음.

## 2026-09-30 · Medium · 한글 줄바꿈·한 줄 표기 검수 — 1단계

- 목표: 인사말 `안녕하세요, 학/습자님`처럼 한글 단어가 음절 중간에서 끊기는 줄바꿈을 웹·모바일 전 화면에서 찾아 가능한 한 한 줄(최소한 단어 단위)로 표기.
- 역할 분담(사용자 요청): 검수는 Opus 5.5(본 세션), 코드 작성은 Sonnet 5.5 서브에이전트, 결과 검증은 다시 본 세션.
- TODO: [진행 중] 폭별 줄바꿈 측정·원인 분석 → [대기] Sonnet 구현 → [대기] 재측정·회귀 검증 → [대기] 기록(배포·커밋은 사용자 확인 후).
- 범위 확장(사용자 추가 요청): 전반적 완성도, 회원가입·계정 설정, 스크롤 문제까지 같은 방식(Opus 검수·계획 → Sonnet 구현 → Opus 검증)으로 진행. 사용량 95% 시점 예약 요청은 사용량을 볼 수 없어, 세션 안에서 매시간 이어서 실행하는 예약(CronCreate, 세션 종료 시 사라짐·최대 7일)으로 대체.
- 검수 결과·단계 계획: `QUALITY_PLAN.md` 신규. 핵심 원인: `main`이 content-box라 모든 폭에서 12~96px 가로 넘침(`html` overflow-x hidden으로 잘리고 스크롤 불가), `.topbar h1 { max-width: 250px }`로 1440·1600px에서 `학/습자님` 음절 끊김, 전역 keep-all 부재, 768px 상단 버튼 음절 끊김, 좁은 비터치 폭에서 hero-grid 두 열 찌그러짐, 학습 탭 줄 스크롤바 숨김, 로그인이 실제로는 기기 전용 프로필인데 문구가 계정처럼 보이고 게스트 기록 이전·로그아웃 확인 없음, 8~10px 글자 다수, 쓰이지 않는 기사 추가 저장.
- 세로 스크롤은 정상(대화상자 4종 모두 1440×700/390×664/360×560에서 overflow-y auto). 측정 스크립트는 세션 scratchpad `layout-audit.js`.
- 실패·복구: 첫 측정 탭에서 서비스워커 해제 스크립트가 응답 없이 멈추고 iframe 하위 리소스가 로드되지 않음 → 탭을 닫고 새 탭에서 onload 대신 준비 상태를 폴링하는 방식으로 재측정. 백그라운드 탭 타이머 지연으로 측정이 느려 비동기 실행 후 결과를 폴링.
- 진행 방식: 단계마다 검증 통과 후 로컬 커밋(원격 push·배포는 하지 않음).

### 1단계 · 가로 넘침 + 한글 줄바꿈 (완료)

- 구현(Sonnet): `index.html` 인사말 이름+님을 `.greeting-name`으로 묶음(`#learnerGreeting` 유지). `styles.css` `.topbar h1 { max-width: 250px }` 2곳 제거, 파일 끝에 Phase 1 블록 추가(body keep-all/break-word, `html body main` border-box, topbar·top-actions 줄 단위 감싸기, 짧은 컨트롤 nowrap, h1 clamp 크기).
- Sonnet 발견·Opus 확인: `styles.css` 103~114행 모바일 미디어 쿼리가 114행에서 닫혀 115~217행 모바일 규칙이 전 폭에 적용되고, 218행 짝 없는 `}` 때문에 220행 `* { box-sizing: border-box; }`가 무효. 가로 넘침의 근본 원인. 영향이 커서 `QUALITY_PLAN.md`에 1b단계로 분리.
- 검증(Opus, Chrome 같은 출처 iframe 15개 조합): 가로 넘침 0건(전 폭), 768~1600px·터치 390px·일상 회화·받아쓰기·소리 훈련·쉐도잉에서 한글 음절 중간 줄바꿈 0건. 430px 이하 비터치의 남은 끊김 8~13건은 두 열로 찌그러진 칸 내부라 2단계 대상. `#authButton`·`.script-toggle` 두 줄 판정은 아바타·체크박스 높이 차이로 인한 오탐(텍스트 줄 1개 확인). 1600/768px 화면에서 인사말 한 줄 확인.
- 테스트를 위해 캐시 버전을 `20260930-quality-1`로 올림(6단계에서 최종 버전으로 다시 올림). 측정 스크립트를 로컬 서버로 불러오려 `icons/`에 잠시 두었다가 바로 삭제.

### 1b단계 · styles.css 괄호 결함 복구 (완료)

- 구현(Sonnet): 103~114행 뒤에 미디어 조건 없이 남아 전 폭에 적용되던 모바일 규칙 약 100줄과 짝 없는 `}`를 제거(뒤쪽 1391행 부근의 올바른 760px 블록과 사실상 중복, `.sidebar`·`.nav-item` 등은 DOM에 없어 무효). 데스크톱에서 실제로 이기던 선언(`.topbar` 패딩, eyebrow 여백, h1 line-height, `.daily-progress` 카드 스타일 등)만 `@media (min-width: 761px)` 블록으로 옮기고, 높이가 변하지 않게 `.topbar`·`.daily-progress`는 content-box 유지. 이제 전역 `* { box-sizing: border-box; }`가 적용되어 1단계 임시 규칙 `html body main { box-sizing }` 제거.
- 효과: 대화상자 입력칸이 대화상자보다 28px 넓던 문제, 쉐도잉 플레이어가 옆 패널과 최대 90px 겹치던 문제 해결.
- 검증(Opus): 수정 전 기준값(1600/1280/1024/768/390/390 터치)과 요소 위치 비교 → 가로 위치·폭 변화 없음(390px 학습 탭 줄만 -9px로 카드 안에 들어옴). 세로는 min-height가 패딩으로 부풀던 카드들이 선언값으로 돌아와 페이지가 61~263px 짧아짐(의도된 변화). 1600/1024 쉐도잉 플레이어가 틀 안에 있고 옆 패널과 겹치지 않음, 로그인 입력칸 46~49px로 대화상자 안. 헤드리스 전체 측정 15조합: 가로 넘침 0, 768px 이상·터치 음절 중간 끊김 0, 쉐도잉 가로 잘림 0.
- 측정 방식 변경: Chrome 창이 숨겨져 탭 타이머가 멈추다시피 느려져, CDP로 헤드리스 Chrome을 띄워 폭별로 측정하는 `headless-audit.mjs`(scratchpad)로 전환. 확장 탭 방식 측정은 1/15에서 진행이 멈춤.
- 테스트 캐시 버전 `20260930-quality-2`.

### 2단계 · 좁은 비터치 화면 레이아웃 (완료)

- 구현(Sonnet): `styles.css` 끝에 Phase 2 블록. 원인은 `@media (max-width:1280px)`의 `.hero-grid` 두 열 규칙이 더 앞의 ≤1200px 한 열 규칙을 덮어 760px 이하에서도 두 열이 된 것. ≤760px에서 hero-grid 한 열·route-card 표시, `.content-mode-switch` 두 칸 그리드, 비터치 `.view-switch` 줄바꿈 허용·nowrap, 터치 `.view-switch` 패딩 축소로 390px에서 5개 탭이 한 줄에 들어감(≤374px는 오른쪽 페이드로 더 있음을 표시), `#recordButton` nowrap. 검수 후속 요청으로 ≤760px `.route-list` 한 열.
- 기존 `.hero-grid` 규칙 6곳은 통합하지 않고 뒤쪽 규칙 하나로 덮음(데스크톱 영향 최소화). 중복 정리는 남은 과제.
- 검증(Opus): 헤드리스 15조합 가로 넘침 0, 한글 음절 중간 끊김 0(이전 360/390/430px 12~13건), 가로 스크롤 영역 경고 0. 스크린샷: 390px 한 열 레이아웃, 390px 비터치 학습 탭 5개 한 줄, 360px 터치 마지막 탭 페이드, 390px 오늘의 루트 한 줄씩, 1440px 데스크톱 변화 없음. `#recordButton` 두 줄 판정은 아이콘 점 높이 차이로 인한 오탐(nowrap 적용 후에도 동일 판정).

### 3단계 · 학습 프로필 흐름 (완료)

- 구현(Sonnet): 버튼 `로그인`→`프로필`, 대화상자 `학습 프로필` + "이 브라우저에만 저장되며 다른 기기와 동기화되지 않아요." (서버 동기화 예정 문구 삭제). 새 프로필 `프로필 만들기`/편집 `저장`. 게스트 기록(학습 활동·단어장·받아쓰기)이 있으면 "지금까지의 학습 기록을 이 프로필로 옮기기"(기본 체크) → `migrateProfileData`로 병합 후 게스트 키 삭제. `로그아웃`→`프로필에서 나가기` + 대화상자 안 확인·취소. `showToast()` 하단 알림(role=status). 받아쓰기 기록 키를 프로필별(`echoDictationLog:<email>`/`:guest`)로 바꾸고 예전 전역 키는 게스트로 1회 이전. 칸 옆 오류 메시지·aria-invalid·첫 오류 칸 포커스. 프로필 변경 후 `refreshProfileViews()`로 새로고침 없이 연속 학습·복습 갱신.
- 검수 후속(Opus 지적): 편집에서 이메일을 바꾸면 기록이 옛 이메일 키에 남아 사라진 것처럼 보이는 문제 → 이메일 변경 시 기록 이전 + 입력 중 안내 문구 + 알림.
- 검증(Opus): 헤드리스 흐름 테스트 `profile-flow.mjs` 38/38 통과(이전 전역 키 이전, 문구, 기록 옮기기, 입력 오류·포커스, 새로고침 유지, 이름·이메일 편집과 기록 이전, 나가기 확인·취소, 나가기 후 게스트 상태, 390px 대화상자 폭, 콘솔 오류 없음). 1280/390px 대화상자 스크린샷 확인. 레이아웃 측정 15조합 회귀 없음.
- 남은 리스크: 이메일 검증은 브라우저 `type=email` 수준(`a@b` 통과). 문장 북마크(`saved-*`)는 여전히 전역 키. 실제 회원가입은 사용자 결정 필요.

### 4단계 · 최소 글자 크기 (완료)

- 구현(Sonnet): `styles.css`의 11px 미만 `font-size` 선언 약 100개(6~10.5px, `!important` 포함)를 제자리에서 11px로, 11px 미만으로 시작하던 `clamp()`·`--read-xs` 하한을 11px로 올림. 설명성 텍스트(쉐도잉 팁, 상태 줄, 코치·사전·복습 문구, 루트 설명 등)는 파일 끝 "Phase 4 minimum type scale" 블록과 일부 제자리 수정으로 12px. 레이아웃 보정 필요 없었음.
- 검증(Opus): 헤드리스 15조합 11px 미만 보이는 텍스트 0(이전 기본 화면 기준 1024/1440px 30건, 390px 터치 21건 등), 가로 넘침·음절 끊김 0 유지. 스크린샷 1440 기본, 390 터치 상단, 1024 소리 훈련 탭 확인. 390 터치에서 `2 MIN`이 레벨 버튼 줄 아래로 내려가는 것은 줄 단위 감싸기(글자 끊김 아님).
- 남은 리스크: 활성 탭 안의 작은 라벨(NEWS LAB) 보라 배경 대비가 낮은 기존 문제는 이번 범위 밖.

### 5단계 · 동작하지 않는 기능·과장 문구·잔여 코드 정리 (완료)

- Opus 확인: `기사 추가` 대화상자는 여는 버튼(`#openImport`)이 페이지에 없어 도달 불가, 저장한 `echoSources`도 읽는 곳이 없음 → 계획의 "문구 수정·목록 표시" 대신 통째 제거로 변경.
- 구현(Sonnet): importDialog 마크업·JS·전용 CSS(`.wide`) 제거, `#vocabularySectionLegacy` 자리표시와 id 제거 스크립트 삭제, 존재하지 않는 id 참조 3곳(`#learnerName`, `#learnerInitials`, `#sidebarStreak`, 모두 가드되어 오류는 없던 코드) 삭제. 문구: `WORD LAB · BETA`→`WORD LAB`, "베타 사전"→"사전", `AI SPEAKING COACH`→`SPEAKING CHECK`(Opus 확인: 채점은 브라우저 SpeechRecognition+단어 비교, AI 호출 없음). Chrome 경고 해소용 `mobile-web-app-capable` meta 추가.
- 검증(Opus): `smoke.mjs`(1280 마우스·390 터치에서 5개 탭, 일상 회화 전환, 레벨 1→3, 프로필·사전·복습 대화상자, 레슨 완료·단어 복습·플래시카드) 예외 0, 남은 콘솔 메시지는 정적 서버의 `/api/health` 404(앱이 서버 없는 모드로 정상 전환). `profile-flow.mjs` 38/38, 레이아웃 15조합 over 0·mid 0·tiny 0.
- 남은 리스크: Cloudflare Pages에도 `/api/health`가 없어 운영에서도 로드 시 콘솔에 404 1건이 남음(기능 영향 없음). 오디오 재생·마이크 권한 경로는 자동 테스트하지 않음.

### 6단계 · 전체 회귀 검수와 마무리 (완료)

- 캐시 버전 `20260930-quality-3`(index.html 2곳, service-worker.js 3곳), `build-pages.ps1`로 `pages-dist` 생성(측정 스크립트 등 불필요 파일 없음 확인). 버전 변경만 있어 Opus가 직접 수행.
- 최종 검증(헤드리스 Chrome, scratchpad 스크립트):
  - 레이아웃 15조합(`headless-audit.mjs`): 가로 넘침 0, 한글 음절 중간 줄바꿈 0, 11px 미만 글자 0, 숨은 가로 스크롤 0.
  - 받아쓰기 흐름(`dictation-flow.mjs`) 8/8: 탭 진입·제목, 정답 100점, 80점 미만 재출제, 다시 쓰기 미집계, 기록이 프로필별 키(`echoDictationLog:guest`)에 저장, 예외 없음.
  - 프로필 흐름(`profile-flow.mjs`) 38/38.
  - 스모크(`smoke.mjs`) 1280 마우스·390 터치: 예외 0, 콘솔은 정적 서버의 `/api/health` 404 1건(앱의 서버 없는 모드 전환, 정상).
  - 스크린샷 1600px: 사용자 스크린샷 지점의 인사말 한 줄, 오른쪽 컨트롤 모두 화면 안.
- 배포·원격 push는 하지 않음(사용자 확인 대기). 매시간 이어서 실행 예약(CronCreate)은 모든 단계 완료로 삭제.

### 남은 리스크 (전체)
- 실기기 iPhone Safari·Android에서의 터치·safe-area·TTS는 미검증(touch-mobile은 클래스 흉내).
- 실제 회원가입(비밀번호·인증·기기 간 동기화)은 백엔드 선택이 필요한 사용자 결정 사항.
- `.hero-grid` 등 중복 미디어 쿼리는 뒤쪽 규칙으로 덮었을 뿐 통합하지 않음. 운영에서도 `/api/health` 404 콘솔 1건. 문장 북마크는 전역 키. 이메일 검증은 브라우저 기본 수준.

## 2026-09-30 · Small · 품질 개선 배포

- 배포: `npx.cmd wrangler pages deploy pages-dist --project-name echo-english --branch main --commit-hash 7b09c92` (wrangler 4.144.0). Preview `https://93bb2ecd.echo-english-db6.pages.dev`, 운영 `https://echo-english-db6.pages.dev`.
- 원격 검증: 두 주소 HTTP 200, 캐시 버전 `20260930-quality-3`, `.greeting-name`·`학습 프로필` 반영, `importDialog` 없음, 원격 styles.css에 Phase 4 블록, app.js에 `migrateProfileData` 확인.
- push: 저장소에 원격(remote)이 설정되어 있지 않아 push 불가. gh CLI는 `SeongJun-Nam` 계정으로 로그인되어 있으나 이 앱의 GitHub 저장소는 없음 → 새 저장소 생성 여부·공개 범위를 사용자에게 확인.
- push: 사용자가 GitHub 저장소 생성·push를 취소함(2026-10-07). 원격 없이 로컬 커밋만 유지.

## 2026-10-07 · Medium · 디자인·학습 UX 전면 재검수와 개선 시안

- 목표: 현재 배포본(20260930-quality-3)을 Opus 5.5가 디자인·학습 UX 관점에서 다시 검수하고, 고친 방향을 동작하는 시안(Draft)으로 제시. 앱 코드 수정·배포는 이번 요청에 포함하지 않음.
- TODO: [진행 중] 현재 화면 전체 캡처·검수 → [대기] 시안 제작 → [대기] 검증·기록.
- 참고: 09-28 검토(`design-review-20260928.md`, A안 '집중 학습' 추천)는 구현되지 않은 상태. 이번 검수는 그 이후의 받아쓰기·프로필·레이아웃 개선을 포함한 현재 상태 기준.

### 2단계 · 시안 제작과 검증 (완료)

- TODO: [완료] 현재 화면 캡처·검수 → [완료] 시안 제작 → [완료] 검증·기록.
- 검수(Opus 5.5, 헤드리스 전체 화면 캡처 1440px·390px 터치): 첫 학습 문장까지 PC 1,180px·휴대폰 약 1,750px(전체 3,374px의 절반), 진도 표기 4종(2/4·50%·STEP 2·0일 연속/0 XP), 루트 4단계와 학습 탭 5개 불일치(‘먼저 듣기’ 탭 없음), 듣기 원칙과 달리 문장·번역 즉시 노출, 덩어리 박스와 패턴 카드 중복, `실생활 빈도 매우 높음` 하드코딩(index.html 162~164행), 기본동사 카드 오추출(‘chunk’), 말하기가 오른쪽 아래 보조 상자, TTS 시스템 정보 최상단·음성 이름 모순, 모드 선택 중복, SoundCloud 전체 플레이어가 문장 학습과 무관, 라벨 색 4종·카드 3단 중첩.
- 시안: https://claude.ai/artifact/MGbVCzDADT6rVAF6rJ7DXA (원본 scratchpad `echo-redesign.html`). 번호 핀을 올린 현재 화면 진단 10개, 개선 원칙 5개, 동작하는 새 흐름(홈=오늘의 레슨 하나 → 문장마다 듣기(자막 숨김·들린 대로 적기) → 확인(놓친 단어 물결 밑줄·덩어리 카드 하나) → 소리(연결 표기·강세 막대) → 말하기(원문→녹음→번갈아 듣기→스스로 판단, ‘조금 달라요’는 내일 복습) → 요약), 휴대폰/PC 3단 전환, 설정·레슨 고르기 시트, 현재→개선 대응표, 적용 순서(세션 L, 홈 M, 복습·요약 M, 시각 정리 S).
- 검증: 시안 스크립트 문법 검사, 헤드리스 클릭 흐름(놓친 단어 wants/to 검출, 스스로 판단 후 다음 활성, 5문장 후 요약, 예외 0). 390px에서 페이지가 371px 넘치던 문제(그리드 열이 표의 최소 폭을 따라감)를 `grid-template-columns: minmax(0, 1fr)`로 수정 후 넘침 0. 휴대폰 4화면·PC 확인 단계·진단 영역 스크린샷 확인.
- 앱 코드·배포 변경 없음. 녹음은 시안에서 진행 막대로만 표현, 레슨 목록 일부와 사용자 이름·연속 학습일은 예시.

## 2026-10-09 · Large · 학습 흐름 재설계 구현 시작

- 목표: 승인된 시안(2026-10-07)대로 홈·학습 세션·복습을 재구성. 계획과 단계 상태는 `REDESIGN_PLAN.md`(R1a~R5). 검수·검증은 Opus 5.5, 코드는 Sonnet 5.5 서브에이전트.
- 시작 상태: 작업 트리 깨끗(`design-review-20260928.md`만 미추적), 마지막 커밋 004c34f.
- 예약: 사용자는 "사용량 99.5% 직전에 4시간 11분 뒤 재실행"을 요청했으나 사용량 비율을 알 수 없음 → (1) 요청 시각 기준 4시간 11분 뒤(2026-10-09 13:17) 1회 실행 예약, (2) 언제 끊겨도 충전 후 1시간 안에 이어지도록 매시간 이어서 실행 예약(둘 다 세션 한정, 최대 7일). 작업 중이면 아무것도 하지 않도록 지시.
- R1a 진행 중.
- 예약 변경(사용자 요청 "5시간 뒤 자동 실행 반복"): 위 1회+매시간 예약은 만들지 않고, 5시간 간격 반복 1개로 대체(CronCreate `7 0,5,10,14,19 * * *`, 첫 실행 14:07, 10:07→14:07만 4시간 간격). 세션 한정·최대 7일, 모든 단계 완료 시 스스로 삭제.

### R1a · 학습 세션 뼈대 + 듣기·확인 (완료)

- 구현(Sonnet): `index.html`에 `#learningSession`(모드 탭 바로 아래, 뉴스·일상 회화 공통). 4단계 막대, 듣기(재생·느리게·자막 보기·단어 칸·들린 대로 적기), 확인(`interactiveSentenceMarkup` 단어 사전 유지, `gradeDictationText`로 놓친 단어 물결 밑줄, 덩어리 강조, 번역, 덩어리 카드), 소리·말하기 자리표시와 레슨 완료 자리표시. 상태는 프로필별 `echoSession:<email>`/`:guest`에 레슨 id(`news|기사|L레벨`, `daily|팩|날짜|L레벨`)별 저장, 새로고침 후 이어짐, `migrateProfileData`에 포함. 문장 완료 시 `recordStudyActivity`. 휴대폰에서 하단 버튼 sticky를 위해 `html, body { overflow-x: clip }`(@supports) 적용. `renderLevel`·`renderDailyPage`·`setContentMode`·`refreshProfileViews`에 연결, `#continueLearning`은 세션으로 이동.
- 문제·복구: 9/30에 만든 검증 스크립트(layout-audit.js, 38개 프로필 흐름 등)가 세션 temp 폴더 정리로 사라져 Sonnet이 새로 작성(프로필 15개, 레이아웃은 3폭·한글 끊김 검사 없음). Opus가 원래 15조합 레이아웃 검사를 대화 기록에서 복원해 `tools/qa/layout-check.mjs`+`layout-audit.js`로 저장소에 두고, Sonnet 스크립트도 `tools/qa/`로 이전.
- 검증(Opus): layout-check 15조합 PASS(넘침·음절 끊김·작은 글자 0, 360px 세션 제목 말줄임만 표시), session-flow 78/78(두 모드·1280/390 터치, 놓친 단어=wants,to, 자막 보기 시 표시 안 함, 새로고침 재개, 5문장 완료, 활동 +50, 예외 0), dictation-flow 8/8, profile-flow 15/15. 스크린샷 390 터치 듣기·확인, 1280 확인 단계가 시안과 일치.
- 남은 것(R1b로): 휴대폰에서 sticky 모드 탭이 세션 머리글을 가림(스크롤 이동 시), 프로필 흐름 검사를 이전 38개 수준으로 복원, `#continueLearning` 클릭 시 활동 +10 기록(R2), 기존 탭·일상 스튜디오와 문장 위치가 어긋날 수 있음(R1c).

### R1b · 중단과 재개

- 2026-10-09 R1b 진행 중 Sonnet 서브에이전트가 사용량 한도(429, 13:40 재설정)로 중단. 작업 트리에 부분 구현(app.js +439/-42 등, 문법 정상)이 남음. 13:41 한도 재설정 후 같은 서브에이전트를 이어서 실행(처음부터 다시 하지 않고 diff 확인 후 마무리 지시).

### R1b · 소리·말하기 + 요약 + 복습 저장 (완료)

- 구현(Sonnet): 소리 단계(`soundNotation` 연결 표기 want‿to‿FIND, 공용 `SOUND_SOFT_WORDS`로 강세 막대·단어 줄, 덩어리만 듣기 0.7·문장 느리게 0.6). 말하기 단계(원문 듣기 → 세션 전용 녹음기[기존 getMicrophone·preferredMimeType·alignWords 재사용, 기존 #recordButton 패널은 그대로] → 원문/내 목소리 비교 → 인식 결과는 "참고"로만 → 거의 같아요/조금 달라요/다시 해 볼래요, 선택 전 다음 버튼 비활성, 다시 해 볼래요는 같은 문장 듣기로). 마이크 없음·거부·미지원·file:// 안내 후 계속 가능. 레슨 요약(끝낸 문장, 놓친 단어, 조금 달라요 덩어리, 내일 복습 개수, 더 해 보기: 기사 원음·다른 레벨·연속 쉐도잉, 같은 레슨 다시). 복습 저장 `echoReview:<email>`/`:guest`(due=내일, count, 병합·프로필 이전 포함, `loadReviewItems()`). 휴대폰 sticky 탭이 세션 머리글을 가리던 문제는 `scroll-margin-top`(88px)으로 수정. QA: cdp.mjs 가짜 마이크 옵션, session-flow 123개, profile-flow 41개(이전 38개 범위 복원 + 세션·복습 키 이전).
- 중단·재개: 진행 중 사용량 한도로 서브에이전트 중단 → 13:41 재개해 같은 에이전트가 마무리.
- 검증(Opus): layout-check PASS, session-flow 123/123, profile-flow 41/41, dictation-flow 8/8, 문법·diff 검사 통과. 스크린샷 390 터치 소리·말하기, 1280 요약 확인.
- 남은 리스크: 실제 음성 인식 결과 경로는 헤드리스에서 텍스트가 나오지 않아 미검증(코드만). 번들 1번 문장은 phrase "want to find"와 본문 "wants to find"가 달라 강조 없음(데이터 문제). 일상 회화 모드에는 연속 쉐도잉 항목 없음(R1c).

### R1c · 기존 학습 화면 정리 (완료)

- 구현(Sonnet): 학습 탭 5개(`.view-switch`)와 문장 해부(`#sentencesView`)·소리 훈련(`#soundView`) 패널, 일상 회화 스튜디오의 학습 부분(`#dailyShadowPlayer`, 코치 카드 등) 제거. `.workspace-card` → 숨겨진 `#practiceTools`(레벨 비교·연속 쉐도잉·받아쓰기 중 하나씩, "세션으로 돌아가기"), 진입은 요약의 "더 해 보기"(+ 이 레슨 받아쓰기)와 세션 아래 "연습 도구" 링크, 두 모드 모두 사용 가능. 일상 회화 페이지는 카테고리·날짜·팩·레벨·출처만 남김. `currentSentence`/`currentStep`·renderSentence·updateStep·switchView·소리 훈련·예전 녹음 평가 등 함수와 CSS 규칙 약 257개 제거(-1,280줄). 오늘의 루트 카드는 세션 4단계를 따라감. 단어 복습 잠금 해제는 레슨 요약 도달 시. QA: smoke.mjs(두 모드·두 폭 예외 0), dead-code.mjs(app.js의 id 선택자 173개 존재, 함수 191개 모두 참조) 추가, layout-check 15조합을 새 상태(연습 도구·소리 단계·요약)로 갱신.
- Opus 판단: 받아쓰기(단어 배열·빈칸 모드)는 세션 듣기 단계로 대체되지 않으므로 연습 도구로 유지. 문장 ♡ 북마크는 저장만 하고 읽는 곳이 없던 기능이라 패널과 함께 제거해도 손실 없음(HEAD 코드에서 `saved-` 키 사용처 2곳 모두 해당 패널).
- 검증(Opus): layout-check PASS, session-flow 153/153, profile-flow 41/41, dictation-flow 8/8, smoke 4/4, dead-code PASS. 스크린샷: 뉴스 1280 전체(세션이 모드 탭·음성 패널 바로 아래), 390 터치 받아쓰기 연습 도구.
- 남은 것(R2): 음성 패널·콘텐츠 라이브러리·학습 리듬(XP)·오늘의 루트가 여전히 세션 아래·위에 있음, 일상 회화 페이지 제목 문구, `#continueLearning` 클릭 활동 기록, 속도 버튼 제거로 `speechRate` 0.8 고정(설정 시트에서 해결).

### R2 · 홈과 시트 (완료)

- 구현(Sonnet): 상태 3개(홈 → 세션 → 연습 도구). 홈: 앱 바(⚙·프로필), 인사, 오늘의 레슨 카드(모드·레벨·문장 수·약 n분, 레슨 시작/이어서 하기·n번째 문장/다시 하기), 연속 학습(이번 주 7칸), 오늘 복습 카드(기한 된 항목 있을 때만, 듣기 버튼), 단어장 버튼(저장 단어 있을 때만), 다른 레슨 고르기. PC 2단·휴대폰 1단. 레슨 고르기 시트(`<dialog>`, 휴대폰 하단 시트: 일상 회화/뉴스 원문, 레벨, 뉴스 카테고리·기사 목록·출처 링크 / 일상 카테고리·날짜·팩·출처, 고르면 홈으로). 설정 시트(목소리·미리 듣기, 기본 속도 0.8/0.9/1.0 `echoSpeechRate`, 듣기 자막 숨기기 `echoHideSubs`). 기사 원음(SoundCloud)은 연습 도구 4번째(뉴스·음원 있을 때만, 열 때 로드). 제거: 상단 TTS 패널, 큰 모드 탭과 중복 전환기, 콘텐츠 라이브러리·학습 리듬(XP)·오늘의 루트 카드, 오늘의 목표 n/4, `#continueLearning`(+클릭 시 활동 기록), 비활성 단어 복습 버튼과 잠금 개념, 일상 회화 페이지 머리말, 중복 정의된 `renderVocabularySection`/`openVocabularySection`. 관련 함수·CSS 규칙 약 320개 삭제.
- 검증(Opus): layout-check PASS(홈 8폭·터치·일상 회화·레슨/설정 시트·소리 단계·요약), session-flow 239/239(속도 0.8→1.0이 실제 재생 속도에 반영됨을 speak 감시로 확인 포함), profile-flow 41/41, dictation-flow 8/8, smoke 4/4, dead-code PASS. 스크린샷 1280 홈·390 터치 홈·레슨 시트·설정 시트가 시안과 일치.
- 남은 것: 설정 시트 목소리 제목('Microsoft David')과 선택값('Auto · Samantha') 표시 모순(R4에 추가). 실서버 카탈로그(`/api`) 경로와 실제 음성 인식은 미검증.

### R3 · 복습 (완료)

- 구현(Sonnet): `dueReviewItems()`가 `echoReview`(due≤오늘, retired 제외)와 저장 단어(`vocabularyDueEntries`)를 합침. 홈 오늘 복습 카드에 개수·최대 3개·외 N개·복습 시작. `#reviewSession`(최대 10개): 듣기(설정 속도, 문장으로 듣기) → 보기(뜻, 출처 문장 강조, 저장 단어는 품사·뜻) → 따라 말하기 안내 → 기억났어요/다시 볼래요(선택 전 다음 비활성). 일정 `scheduleReview`: 다시 볼래요=1일, 기억났어요=1→3→7→14, 14 이상에서 기억나면 retired. 저장 단어도 같은 규칙(예전 2/4/8/16/30 배수 규칙 대체, 기존 간격은 다음 단계로 매핑). 종료 화면(복습 수·기억남·다시 볼 것·다음 복습일, 오늘 레슨 미완료면 레슨 시작). 복습 세션 완료 시 활동 1회 기록. 조금 달라요 덩어리에 lesson meaning 저장(라이브 뉴스의 일반 문구는 저장 안 함). 병합 규칙: 이른 due·큰 interval·count 합산·둘 다 retired일 때만 retired. 예전 사전 시절 `#reviewDialog`/`renderReviewQueue`/`openReviewQueue` 제거로 복습 진입점 하나.
- 검증(Opus): layout-check PASS(430 홈 대신 390 터치 복습 세션), review-flow 73/73(신규: 손님·프로필, 1280·390 터치, 날짜·간격 계산, 은퇴, 종료 화면, 활동 1회, 키 분리), session-flow 239/239, profile-flow 42/42, dictation-flow 8/8, smoke 4/4, dead-code PASS. 스크린샷 390 터치 홈 복습 카드·복습 항목 확인.
- 남은 것(R4로): 복습 항목의 출처 문장 단어 간격이 고르지 않게 벌어져 보임.

### R4 · 중단과 재개

- R4 진행 중 Sonnet 서브에이전트가 사용량 한도(429, 18:40 재설정)로 중단. 작업 트리에 styles.css 부분 수정(+117/−348)과 검사 스크립트 3개(card-depth, contrast-check, states) 남음, app.js 문법 정상. 18:41 재설정 후 같은 에이전트로 이어서 진행.

### R4 · 시각 정리 (완료)

- 구현(Sonnet): 라벨 색 보라 하나(`--coral`/`--yellow` 제거), 의미색 토큰 `--ok`/`--bad`/`--warn`(+soft), `--muted` 진하게. 그림자는 오늘의 레슨 카드·주 버튼·대화상자에만, 설정 시트 안쪽 카드 → 구분선, 쉐도잉 플레이어 안쪽 알약 → 평평한 라벨, 레벨 비교 카드 단색. `deriveCoreVerb`와 미사용 필드 삭제. 설정 시트 목소리: 실제 사용 음성 한 줄("Microsoft David · 미국 영어"), 자동 옵션 "자동 선택 (이 기기에서 가장 자연스러운 음성)", Samantha 없을 때만 안내. 복습 문장 단어 간격(단어 버튼 좌우 패딩 2px 중복 + 14px 강제)을 수정. 죽은 CSS(사이드바·brand·nav-item 등 14개 토큰과 중복 규칙) 제거: styles.css 83,753B→73,980B(−11.7%), 규칙 850→775. QA 추가: `states.mjs`(공용 화면 상태), `contrast-check.mjs`(18px 미만 글자 4.5:1, 38상태), `card-depth.mjs`(카드 중첩 1단·허용 그림자).
- 중단·재개: 사용량 한도로 중단 → 18:41 재개해 같은 에이전트가 마무리.
- 검증(Opus): layout-check·contrast-check·card-depth PASS, review 73/73, session 239/239, profile 42/42, dictation 8/8, smoke 4/4, dead-code PASS. 전후 비교 스크린샷으로 복습 문장 간격·설정 목소리 표시 개선 확인.
- 남은 것(R5로): 쉐도잉 도구 안내 "초록 버튼 하나로 전체 문장을 진행합니다" — 버튼이 보라로 바뀌어 문구가 틀림.

### R5 · 전체 회귀 검수와 마무리 (완료)

- 구현(Sonnet): 쉐도잉 도구 안내의 "초록 버튼" 문구(index.html 171, app.js 1615·1641)를 색 없는 문구로 수정. 다른 색 언급(인식 범례 초록/노랑, 보라 밑줄)은 실제 색과 일치 확인.
- Opus: 캐시 버전 `20261009-redesign-1`(index.html 2곳, service-worker.js 3곳), `build-pages.ps1`로 `pages-dist` 생성(tools 미포함 확인).
- 최종 검증(Opus, tools/qa): layout-check PASS(15조합), contrast-check PASS(38상태), card-depth PASS, session-flow 239/239, review-flow 73/73, profile-flow 42/42, dictation-flow 8/8, smoke 4/4, dead-code PASS. 전체 화면 전후 비교: PC 1,822px·휴대폰 3,374px 길이에 첫 문장이 중간쯤 있던 화면 → 홈이 한 화면에 들어가고 "레슨 시작"이 첫 화면에 보임.
- 예약(CronCreate b75c9430) 모든 단계 완료로 삭제. 배포·원격 push 하지 않음(사용자 확인 대기, 원격 저장소 없음).

### 남은 리스크 (재설계 전체)
- 실제 음성 인식 결과 경로(말하기 단계 "인식된 문장")는 헤드리스에서 검증 불가 — 실제 브라우저 확인 필요. 실기기 iPhone/Android 터치·TTS·마이크 미검증.
- 실서버 카탈로그(`/api`)와 라이브 뉴스 레슨 경로는 정적 서버라 번들 레슨으로만 검증. 라이브 뉴스 레슨은 번역·뜻이 일반 문구.
- 번들 1번 문장 phrase("want to find")와 본문("wants to find") 불일치로 강조 없음(데이터). 쉐도잉 도구의 어두운 플레이어는 예전 레이아웃이 가장 많이 남은 부분.
- 단어장·사전 대화상자 일부 색은 토큰화되지 않은 고정값(대비는 통과).

## 2026-10-10 · Small · 재설계 배포

- 배포: `npx.cmd wrangler pages deploy pages-dist --project-name echo-english --branch main --commit-hash 364d28b` (wrangler 4.149.0). Preview `https://7c503f77.echo-english-db6.pages.dev`, 운영 `https://echo-english-db6.pages.dev`.
- 원격 검증: 두 주소 HTTP 200, 캐시 `20261009-redesign-1`, `learningSession`·`reviewSession`·`lessonSheet`·`settingsSheet` 존재, 예전 `globalModeTabs`·`hero-grid` 없음, app.js에 `scheduleReview`·`dueReviewItems`. Pages는 `/api/health`에 index.html(200, text/html)을 돌려주지만 앱은 JSON `ok:true`일 때만 서버로 인정하므로 내장 레슨 모드로 정상 동작.
- 운영 스모크: `tools/qa/cdp.mjs`에 `ECHO_URL` 환경 변수 지원 추가 후 `ECHO_URL=https://echo-english-db6.pages.dev/... node tools/qa/smoke.mjs` → 4/4(1280·390 터치, 두 모드, 예외 0).
- push: 원격 저장소 없음(사용자가 10-07 생성 취소) → 하지 않음.
- 남은 리스크: 실기기에서 녹음·음성 인식·TTS 확인 필요. 기존 방문자는 서비스워커 교체 후(재방문 또는 새로고침) 새 화면이 보일 수 있음.

## 2026-10-17 · Large · 배포본 버그 전수 검수와 재배포

- 사용자 제보: 레슨 고르기 시트(뉴스 원문)에서 기사가 "Starter English · Biodegradable alternatives" 하나뿐이라 다른 내용을 고를 수 없음. 그 밖의 버그도 UI/UX 전수 검수 후 재배포 요청.
- TODO: [진행 중] 원인 조사(뉴스 카탈로그의 서버 없는 동작) + 배포본 전 컨트롤 클릭 검수 → [대기] 수정 계획 → [대기] Sonnet 구현 → [대기] 검증 → [대기] 재배포.
- 조사 결과: 원인은 정적 배포라 뉴스 카탈로그 API가 없어 내장 레슨 1개만 있는 설계(DEPLOYMENT.md에 명시). 실시간 기사 연동은 서버 운영·제3자 사이트 수집 문제로 사용자 결정 필요 → 자체 제작 레슨 추가로 해결하기로 함.
- 새 QA: `tools/qa/control-audit.mjs`(19상태에서 보이는 모든 버튼·select·링크를 눌러 변화 없는 것, 보이는데 비활성인 것, 예외 수집; 상태마다 저장소 초기화). 1280 결과: 예외 0, 실제 문제 = 뉴스 ↻ 새로고침 무동작, 뉴스 카테고리·쉐도잉 콘텐츠 select 비활성 노출. 나머지 "변화 없음"은 이미 선택된 탭·선택지 재클릭(정상).
- 화면 검수(390 터치)로 레벨 비교 내용 오류·중복, 연속 쉐도잉 중복 컨트롤, 일상 회화 내부 이름 노출, 단어장의 중복 복습 등 발견. 계획은 `REDESIGN_PLAN.md` "후속 수정 F1~F4".
- F1~F3 구현을 새 Sonnet 서브에이전트에 위임(이전 에이전트는 문맥이 커서 새로 시작). 사용량 한도 대비로 5시간 간격 재개 예약(CronCreate `7 0,5,10,14,19 * * *`, 세션 한정·최대 7일, F4 재배포까지 포함, 완료 시 자동 삭제) 설정.

## 2026-11-07 · Medium · Supanova + taste skill 학습자 UI 재구성 샘플

- 시작 상태: 지난 세션의 F1~F3 Sonnet 작업이 중간에 멈춰 작업 트리에 미커밋 변경(app.js·index.html·styles.css·tools/qa 약 +550/−258, 신규 news-flow.mjs)이 남아 있음. 이번 요청과 별개이므로 손대지 않음(F1~F3 상태는 REDESIGN_PLAN.md 그대로). 이전 세션의 5시간 재개 예약은 프로세스 종료로 사라짐.
- 목표: Supanova와 taste skill로 학습자용 UI/UX를 재구성한 샘플(앱 코드 변경 없음).
- 판단: 화면은 사람이 매일 쓰는 앱 화면이라 taste skill의 app-screens 규칙을 기본으로, 스타일은 `editorial-greeting`(seed 890313260, 개인용 홈에 맞아 선택; 다른 후보 achromatic-ledger). Supanova(랜딩 페이지용)에서는 한글 타이포(keep-all·행간, Noto Sans KR 대신), 스프링 이징, 알약형 주 버튼만 채택. 두 스킬이 충돌하는 장식(아이브로 배지·유리·그라데이션·이중 테두리 카드·가짜 지표)은 taste 규칙으로 배제. taste가 보라색을 금지해 샘플은 딜된 짙은 청록 사용 — 현재 브랜드 보라색으로 되돌릴 수 있음을 보고에 명시.
- 샘플: https://claude.ai/artifact/MPEnvuNV6Yo2f2fYMxGauj (원본 세션 scratchpad `echo-learner.html`). 홈(인사말 h1에 오늘의 할 일 문장, 연속 학습·이번 주 목표·오늘 복습·이번 주 끝낸 문장 4칸, 오늘의 레슨 문장별 4단계 사다리 + 이어서 하기, 이번 주 7일·요일별 레슨, 오늘 복습 목록, 자주 놓치는 소리 막대[to 6회 등]) + 학습 세션(듣기·확인·소리·말하기, 놓친 단어 물결 밑줄, 덩어리 한 덩어리 강조, 이 레슨의 문장, 같은 덩어리 다른 문장). 데이터는 한 곳에서 계산(이번 주 17문장 = 5+5+5+2, 연속 3일, 놓친 단어 15개) + console.assert.
- 검증: taste `lint.mjs --app` 0 FAIL·0 WARN, `inspect.mjs --app` 홈 0 FAIL·1 WARN(인사말 44px — 스타일 시트의 세리프 인사말 크기라 유지), 세션 0 FAIL·0 WARN. 1차에서 고친 것: 오늘 표시 링·덩어리 강조의 그림자, ✓ 이모지/색 원 안 아이콘(icon-chips), 구분선, 첫 렌더에서 시트로 스크롤해 상단 바·Echo 표시가 가려지던 문제, 문장 단계 막대가 점처럼 작던 문제, 휴대폰 '이번 주' 패널 반폭, 덩어리 강조가 단어별로 끊기던 문제.
- 남은 것: 샘플의 이름(민지)·이번 주 레슨 기록·자주 놓치는 소리 수치는 예시. 녹음은 동작하지 않음. 보라색 브랜드 대신 청록(taste가 보라 금지) — 되돌릴 수 있음. 앱 코드 변경 없음, 미커밋 F1~F3 작업은 그대로.

## 2026-11-07 · Small · 샘플 v2: 언어별 스킬 분리 + 레슨 고르기 동작

- 목표: 한국어 문구는 Supanova, 영어 학습 내용은 taste skill 규칙으로 나눠 적용. 샘플의 "다른 레슨 고르기"가 아무 동작도 하지 않던 문제 수정.
- 수행: 영어 요소에 `lang="en"`을 달고, `[lang="en"]`는 Instrument Sans(taste 시트)로, 기본 한국어는 IBM Plex Sans KR로 지정했다. 한국어에는 keep-all, 제목 행간 1.375와 자간 -0.025em, 인사말 600 굵기, 등장 시 흐림 효과(Supanova)를 적용했다. Gowun Batang은 뺐다.
- 레슨 고르기: 레슨 6개(뉴스 원문 2, 일상 회화 2, 여행 2, Echo가 직접 쓴 예시 문장)를 넣었다. 분야 필터와 진행 상태가 있는 `<dialog>` 피커를 만들었고, 휴대폰에서는 아래에서 올라오는 시트로 연다. 레슨을 바꾸면 인사말, CTA, 세션이 그 레슨 기준으로 다시 그려진다. 이번 주 기록은 4·4·4·2로 바꿔 합계 14로 맞췄다(assert 갱신).
- 검증: headless Chrome에서 1440px와 390px 각각 피커 열기 → 여행 필터 → hotel 선택 → 홈 갱신 → 세션 확인 단계까지 진행했다. JS 오류 0, 가로 넘침 없음. taste lint --app 0/0, inspect --app 0 FAIL / 1 WARN(기존 인사말 크기).
- 아티팩트: https://claude.ai/artifact/MPEnvuNV6Yo2f2fYMxGauj (Version 2)
- 남은 리스크: 실제 앱(정적 배포)은 여전히 번들 레슨 1개뿐이다. F1(레슨 추가와 오프라인 분야 필터)은 커밋하지 않은 부분 작업으로 남아 있다.

## 2026-11-07 · Medium · Supanova 전용 학습 웹 샘플 (기능 UX 재설계 포함) — 시작

- 요청: taste skill 없이 Supanova만으로 언어 학습 웹사이트용 디자인을 적용한 샘플을 다시 만든다. 지금까지의 앱 기능을 기준으로 가장 좋은 UI/UX 흐름도 함께 설계한다.
- 앱에 있는 기능(index.html 기준): 홈(연속 학습·주간·복습), 4단계 세션, 복습 세션, 연습 도구(레벨 비교·연속 쉐도잉·받아쓰기 전체/빈칸/단어 고르기·기사 원음), 단어장, 사전 팝업, 레슨 시트(뉴스/데일리), 설정(속도), 프로필.
- TODO: 1) 정보 구조 결정 2) 샘플 작성 3) headless 흐름 검증 4) 게시와 기록.

## 2026-11-08 · Medium · taste skill 단독 학습자 UI 샘플 (기존 디자인 무관, 처음부터) — 시작

- 요청: Supanova 없이 taste skill만으로, 기존 디자인에 구애받지 않고 학습자 화면을 처음부터 다시 만든다. 직전의 "Supanova 전용 샘플"(11-07 시작 기록)은 결과물 없이 멈췄고, 이번 요청으로 대체해 진행하지 않는다.
- 분류: Medium(단일 HTML 샘플, 앱 코드·배포 변경 없음). 미커밋 F1~F3 작업 트리는 건드리지 않는다.
- TODO: 1) 데이터·작업 목록과 화면 질문 정하기 2) draw.mjs --app 스타일 고르기 3) 샘플 작성(app.js의 실제 Echo 레슨 문장 사용) 4) lint/inspect --app 검사와 스크린샷 검토 5) 게시와 기록.
- 결과(2026-11-08): 샘플 완성, 아티팩트 https://claude.ai/artifact/EUG6Sf9FURm7vY8Hh1Qb5D (Version 1). 원본은 세션 scratchpad `echo/index.src.html`이며, 빌드할 때 skill의 charts.js와 app.js에서 뽑은 레슨 JSON을 끼워 넣었다. 앱 코드 변경 없음.
- 스타일: taste `draw.mjs --app --kind workspace`, achromatic-ledger(seed 463613891)를 골랐다. editorial-greeting은 지난 샘플(11-07)에서 썼으므로 새로 시작하는 의미로 제외했다. 앱의 얼굴은 청회색 바탕(#f2f4f7)과 한 가지 데이터 색(#1d5fbf)이다. 이 색은 지금 하는 칸, 덩어리 밑줄, 가장 자주 놓친 소리에만 쓴다. 보라 브랜드색은 쓰지 않았다. 고유 요소는 "장면 사다리"(장면 1~5 × Level 1~3, 칸마다 4단계 표시)다. 앱의 실제 데이터에서 같은 문장 번호는 같은 장면이라는 점을 활용했다.
- 화면(해시 경로): 오늘(#home), 학습(#learn, 듣기→확인→소리→말하기, 단어를 누르면 사전 팝업, 말하기 뒤 놓친 단어를 스스로 표시하면 복습에 들어감), 복습(#review, 목록과 상세 화면, 기억함/또 놓침으로 간격 3·7·14일), 연습 도구(#practice, 레벨 비교 전체 표·연속 쉐도잉·받아쓰기 3방식·기사 원음), 단어장(#vocab), 레슨 고르기(#lessons, 레슨 11개), 설정(#prefs. `settings`는 claude.ai 예약어라 이름을 바꿈). 듣기는 브라우저 speechSynthesis를 쓴다. 학습 기록은 표본이고 모든 수치는 기록에서 계산한다(console.assert 3개).
- 검증: lint --app 0 FAIL / 4 WARN. inspect --app은 7개 화면 × 1440·768·390에서 모두 0 FAIL이다. 남긴 WARN은 다음과 같다. 홈 no-data-hue(데이터 색은 차트가 아닌 사다리·소리 목록에 있음), 학습·복습 ragged-row(오른쪽 보조 열과 목록-상세 화면은 높이가 내용을 따름, 상세는 sticky), 단어장 390 numeric-align(휴대폰에서는 표가 두 줄 목록이 됨). headless Chrome CDP 흐름 테스트 14단계를 통과했다(문장 끝내기 → 홈 수치 갱신 12→13, 연속 4→5, 사전 추가, 복습 6→5, 받아쓰기 정답·오답 비교(LCS), 레슨 전환, 설정 저장, 기록 지우기 → 빈 상태). JS 오류 0, 가로 넘침 없음. 다크 모드 스크린샷도 확인했다.
- 실패와 복구: 1차에서 숨긴 화면의 h1이 DOM 앞에 있어 inspect가 no-title FAIL을 냄 → 활성 화면을 main 맨 앞으로 옮겨 해결. 문장을 끝낸 뒤 안내 문구가 다음 장면 번호를 보여 주던 버그 수정. 받아쓰기가 위치 비교라 단어 하나만 빠져도 뒤가 다 틀리던 문제 → LCS 정렬로 수정. 레벨 비교 화면의 빈 공간(hero-void) → 장면 × 레벨 전체 표로 바꿔 채움. draw.mjs가 프로젝트에 만든 `.taste-skill/`은 scratchpad로 옮기고 저장소에서는 지웠다.
- 남은 리스크: 아티팩트 안에서는 마이크가 막혀 녹음이 안 된다(대신 안내 문구를 보여 주고 놓친 단어 표시로 진행). 사전은 샘플 단어 약 100개뿐이다. 이름(지윤)과 학습 기록·날짜는 예시다. 실제 앱 반영은 별도 작업이고, F1~F3 미커밋 작업은 그대로다.

## 2026-11-08 — Small: taste 샘플 색상을 따뜻한 톤으로

- 목표: 사용자 요청("색상 테마만 좀 따뜻했으면")에 따라 taste 학습 화면 샘플의 색만 바꾼다. 구성·문구·기능은 그대로.
- 1차 시도(실패): 크림 바탕 #f5f0e8 + 테라코타 #c2410c. taste inspect가 7개 화면 모두 `palette-cream` WARN을 냈다. 크림+테라코타 조합은 스킬이 금지하는 팔레트(`palette-claude` FAIL 조건)에 가까워 버림.
- 최종: 채도 낮은 웜 스톤 바탕 #f1efec, 표면 #fffffd, 갈색 기운의 잉크 #1d1a17·회색 #5c554d, 데이터 색은 앰버 #a35a00(다크 #e8a54b). 다크 모드는 웜 블랙 #14110e. 바탕이 따뜻해지면서 "4일 지남" 빨강의 대비가 4.4:1로 떨어져 --negative를 #b31d24로 진하게 바꿈. 패치 스크립트: scratchpad patch6-warm.mjs → patch7-stone.mjs.
- 검증: lint 0 FAIL / 4 WARN(이전과 같음), inspect 7개 화면 0 FAIL, 남은 WARN은 이전과 같은 3가지(home no-data-hue, learn·review ragged-row, vocab 390 numeric-align). CDP 흐름 테스트 1440·390 통과, JS 오류 0, 가로 넘침 없음. 라이트·다크 스크린샷 확인.
- 게시: https://claude.ai/artifact/M5Fe3wGgQXi3mF7fvF88TC (따뜻한 버전). 이전 청회색 버전 https://claude.ai/artifact/EUG6Sf9FURm7vY8Hh1Qb5D 은 비교용으로 그대로 둠.
- 남은 리스크: 기존 Echo 브랜드 보라색과는 여전히 무관. 실제 앱 코드와 미커밋 F1~F3 변경은 건드리지 않음.

## 2026-11-08 — Small: 진행 표시를 검정 대신 따뜻한 색으로

- 목표: 사용자 요청("글 말고 Progress를 나타내는 그래프 등에는 검정색을 쓰지 않고 따뜻한 색")에 따라 글자와 버튼은 그대로 두고, 진행 표시만 검정 계열이 아닌 따뜻한 색으로 바꾼다.
- 수행: 새 토큰 `--progress`를 추가했다(라이트 #c4842c 꿀색, 다크 #a87a3e). 장면 사다리의 끝낸 단계 막대(`.cell .marks i.on`)와 이번 주 막대그래프(`--chart-1`)에 적용했다. 지금 하는 칸은 더 진한 앰버 #a35a00과 테두리로 계속 구분된다. 자주 놓치는 소리 막대는 원래 검정을 쓰지 않아서 그대로 두었다.
- 검증: lint 0 FAIL. inspect 7개 화면 0 FAIL. 그래프에 색이 생기면서 home의 no-data-hue WARN이 사라졌고, 남은 WARN은 learn·review ragged-row와 vocab 390 numeric-align이다. CDP 흐름 테스트 통과, JS 오류 0. 라이트·다크 스크린샷을 확인했다.
- 게시: https://claude.ai/artifact/M5Fe3wGgQXi3mF7fvF88TC 에 같은 주소로 갱신했다.
- 남은 리스크: 꿀색 막대는 흰 배경과의 대비가 약 3.1:1로 그래픽 기준(3:1)을 겨우 넘는다. 사다리 칸마다 "끝냄·아직" 글자가 함께 있어 색만으로 정보를 전하지는 않는다.

## 2026-11-08 — Small: 이번 주 그래프 선형 시안

- 목표: 사용자 요청("왼쪽 하단에 막대 그래프 말고 선형으로 이어지는 느낌... 시안 보여줘")에 따라 오늘 화면의 "이번 주" 막대그래프를 선 그래프로 바꾼 시안을 따로 만든다. 본 샘플(M5Fe3wGgQXi3mF7fvF88TC)은 바꾸지 않았다.
- 수행: scratchpad patch8-line.mjs로 index.line.src.html을 만들었다. 이번 주 카드에 [누적 | 하루별] 전환을 넣었다(기본은 누적).
  - 누적: 끝낸 문장 누적 선(꿀색, 면 채움, 끝 값 표시)과 목표 속도 선(하루 목표 × 날짜, 회색)을 겹치고 범례를 단다.
  - 하루별: 하루 문장 수 선과 하루 목표 기준선.
  - 날짜 범위는 부제로 옮겨 카드 높이를 맞췄다.
- 실패와 복구:
  - 처음에는 오른쪽 위에 전환 버튼과 날짜를 세로로 쌓았다. 카드가 높아져 옆 카드("자주 놓치는 소리")에 빈 띠가 생겼다(panel-void WARN). 날짜를 부제로 옮겨 해결했다.
  - charts.js의 `dash` 옵션은 범례에만 점선을 그리고, 선 자체는 실선으로 그린다.
- 검증: inspect home 0 FAIL / 0 WARN. 전환 테스트(390·1440)는 aria-label이 바뀌고 aria-pressed가 갱신되는 것을 확인했다. 기존 14단계 흐름 테스트 통과, JS 오류 0. 라이트·다크 스크린샷을 확인했다.
- 게시: https://claude.ai/artifact/9uNoJLyVQppP2h7wuaMfBJ (시안. 본 샘플 반영은 사용자 선택 후)

## 2026-11-08 — Small: 이번 주 막대그래프 끝 라운드 처리 + 샘플 커밋

- 목표: 선 그래프 시안(9uNoJLyVQppP2h7wuaMfBJ)은 사용자 판단으로 채택하지 않고, 막대그래프를 유지한다. 막대 끝을 둥글게 한 뒤 커밋한다.
- 수행:
  - 샘플 charts.js의 `bars()`에 `radius` 옵션을 추가했다(기본 0, 기존 동작 유지). radius가 있으면 위쪽 두 모서리만 둥근 path로 그리고, 아래는 축에 붙인다. 반지름은 막대 너비의 절반과 막대 높이를 넘지 않는다.
  - 이번 주 그래프에 `radius: 8`을 적용했다. 6px은 너무 티가 나지 않아 8px로 올렸다.
  - 저장소에 `samples/taste-learner/`를 새로 만들었다: index.html(단독 실행 빌드본), index.src.html, charts.js, data.json, build.mjs. `node build.mjs index.src.html charts.js data.json index.html`로 다시 빌드한 결과가 커밋본과 같다는 것을 확인했다.
- 검증: inspect home 0 FAIL / 0 WARN. CDP 흐름 테스트 통과, JS 오류 0. 라이트 스크린샷을 확인했다.
- 게시: https://claude.ai/artifact/M5Fe3wGgQXi3mF7fvF88TC Version 3.
- Git 확인: 이 저장소에는 원격(remote)이 없다(`git remote -v` 결과 비어 있음). GitHub 계정의 저장소 목록에도 Echo 프로젝트는 없다. 즉 프로젝트는 이 PC에만 있으므로 로컬 삭제는 하지 않았다. 커밋하지 않은 F1~F3 변경(app.js, index.html, styles.css, tools/qa 3개, design-review-20260928.md, tools/qa/news-flow.mjs)은 이번 커밋에 넣지 않았다.

## 2026-11-08 — Small: F1·F3 변경 전후 비교 화면

- 목표: 커밋하지 않은 F1(뉴스 레슨)·F3(이름·문구·단어장) 작업이 지금 배포본과 비교해 화면에서 무엇이 달라지는지, 바뀐 부분을 표시한 비교 페이지로 보여 준다. 앱 코드는 수정하지 않는다.
- 수행:
  - scratchpad `cmp/`를 만들었다. `before/`에는 `git archive HEAD`로 마지막 커밋을 풀었고, `after/`에는 지금 작업 트리를 복사했다.
  - 두 버전을 각각 `python -m http.server` 8771·8772 포트로 띄웠다. /api가 없는 정적 서버라 배포본과 같은 조건이다.
  - 캡처는 `cmp/capture.mjs`로 했다. `tools/qa/states.mjs`의 상태 스크립트를 재사용해 390×844, 라이트 모드에서 7개 상태를 찍었다.
  - 테두리를 덧그렸다. 지금 배포본은 빨간 점선, 변경 후는 주황 실선이다. 선택자는 `cmp/hl.json`에 있다.
- 확인한 차이:
  - F1: 뉴스 레슨이 1개에서 8개로 늘었다(기사 원문 1 + Echo 자체 제작 7). 카테고리 필터가 동작하고(배포본은 select가 비활성), ↻ 버튼이 없어졌다. 안내 문구에 실제 개수가 나오고, 새 레슨으로 학습이 시작된다.
  - F3: 일상 회화 제목이 "Daily conversation refresh · 2026-11-08"에서 "오늘의 일상 회화 · 11월 8일"로 바뀌었다. 단어장의 플래시카드 복습(WORD LAB · REVIEW)은 사라지고 목록(뜻·저장일·다음 복습·듣기·삭제)으로 바뀌었다. 날짜 필터의 기본값은 "전체"다. 삭제할 때는 그 자리에서 확인을 받는다(배포본에는 삭제 기능이 없었다).
- 검증: 두 버전 모두 캡처 중 JS 오류 0. 비교 페이지는 1440 라이트와 390 다크 스크린샷으로 확인했다.
- 게시: https://claude.ai/artifact/7xWEDYwpbikMQq2kH5NMMu
- 남은 리스크: F1·F3는 여전히 커밋하지 않았고, F4 회귀 검수를 하지 않았다. 비교 페이지는 화면 차이만 보여 주며 기능 전체를 검증한 것은 아니다. F2(연습 도구)는 비교에 넣지 않았다.

## 2026-11-08 — Medium: F1~F3 커밋, GitHub 비공개 저장소 연결

- 목표: 사용자가 F1~F3 변경을 확인하고 승인함("F1 ~ F3 다 마음에 드는 것 같아 커밋하고 Git으로도 push할 수 있게 해줘"). 커밋하고 GitHub에 올린다.
- 검증(로컬 정적 서버 :8765, /api 없음):
  - smoke 4/4, review-flow 73/73, profile-flow 42/42, dictation-flow 8/8 통과.
  - layout-check PASS(넘침·단어 중간 줄바꿈·작은 글자 없음), dead-code PASS.
  - news-flow는 처음에 70/78이었다. 레벨 비교는 세션의 현재 문장에서 시작하도록 바뀌었는데(같은 테스트 뒤쪽에서 이를 확인함), 앞쪽 검사는 '문장 1 / 5'로 고정해 두고 있었다. 앞선 단계에서 이미 문장 2로 넘어간 상태라 실패했다. 검사를 시작 문장 기준 상대값으로 고쳐 78/78.
  - session-flow는 처음에 237/239였다. 원인은 테스트 버그였다. 브라우저로 보내는 JS 템플릿 문자열 안의 정규식 `\s+`가 `s+`로 전달되어 글자 s를 지웠다. 레슨 덩어리가 'want to find'에서 'wants to find'로 바뀌면서 드러났다. `\s+`로 고쳐 239/239.
  - control-audit는 처음 실행에서 8분 제한에 걸렸다. 백그라운드로 다시 돌렸지만 PC 메모리 부족으로 Claude Code가 중단시켰다. 결과가 없어 이번에는 실행하지 않은 것으로 남긴다.
- 커밋 전 비밀값 검사: 추적·미추적 파일에서 API 키·토큰 패턴과 .env 파일을 찾았고 없었다(.env는 .gitignore에 있음).
- REDESIGN_PLAN.md에서 F1~F3 상태를 '완료'로 바꿨다. F4(회귀 검수·캐시 버전·재배포)는 남아 있다.
- 남은 리스크: control-audit 미실행. 캐시 버전을 올리지 않았고 재배포도 하지 않았다(F4).
- 커밋: `521f023` (F1~F3), 이전 `5b93466` (taste 샘플).
- GitHub: 비공개 저장소 https://github.com/SeongJun-Nam/echo-english 를 만들었다(`gh repo create --private --source . --remote origin --push`). main이 origin/main을 추적한다. 이후에는 커밋 후 `git push`만 하면 된다.

## 2026-11-08 — Small: F4 회귀 검수·캐시 버전·재배포 (릴리즈)

- 목표: F1~F3를 운영(https://echo-english-db6.pages.dev/)에 반영한다. 사용자가 "네 진행"에 이어 "릴리즈"라고 지시했다.
- control-audit:
  - 전체 실행은 10분을 넘는다. 1차는 590초 제한에서 25개 상태 중 18개까지만 돌고 보고서 없이 끝났다.
  - `tools/qa/control-audit.mjs`에 `[from] [to]` 인자를 추가했다. STATES.slice로 나눠 돌릴 수 있다.
  - 1280에서 상태 0~8을 돌렸다: 예외 0, 비활성 0, 옵션 1개짜리 select 0. noEffect 8건은 이미 선택된 탭(뉴스 원문·일상 회화·Level 1)을 다시 누른 경우라 정상이다.
  - 사용자가 릴리즈를 지시해서 나머지(1280 상태 9~24, 390t 전체)는 실행하지 않았다.
- 캐시 버전: `20261009-redesign-1` → `20261108-f1f3-1` (index.html의 css·js 쿼리, service-worker.js의 ASSET_VERSION·APP_SHELL).
- 배포 전 확인: `node --check app.js`, `node --check service-worker.js`, `git diff --check` 통과. `build-pages.ps1`로 빌드했다.
- 배포: `npx.cmd wrangler pages deploy pages-dist --project-name echo-english --branch main --commit-dirty=true` → https://168137fd.echo-english-db6.pages.dev (운영 주소에 반영).
- 운영 검증: 운영 index.html에 새 버전 쿼리가 있고, 운영 app.js에 내장 뉴스 레슨 8개가 있다. `ECHO_URL=https://echo-english-db6.pages.dev/`로 smoke 4/4, news-flow 78/78 통과.
- 남은 리스크: control-audit 미완료 범위(1280 상태 9~24, 390 터치 전체). 이미 설치된 PWA는 서비스 워커가 바뀐 뒤 한 번 새로고침해야 새 버전을 받는다.

## 2026-11-21 — Medium: 단어 사전 팝업에 필요한 뜻만 보이게 조회 방식 변경

- 목표: 단어를 누르면 의미 없는 데이터가 잔뜩 나오던 문제를 고친다. 사용자 제보 화면에서 "for"를 누르면 품사 "n", "Initialism of Fellowship of Reconciliation…"이 나왔고, 이전에 드래그했던 단어 묶음(that/works/for/me)의 "개별 단어 뜻은 온라인 사전에서 확인" 목록이 그대로 남아 있었다.
- 원인 조사:
  - `.dictionary-breakdown { display: grid }`가 `hidden` 속성을 덮어써서, 이전 선택의 단어별 목록이 숨겨지지 않았다.
  - Free Dictionary API에는 "for"가 없다(404). 그러면 Datamuse로 넘어가는데, Datamuse의 첫 뜻이 약어(Fellowship of Reconciliation)였고, 품사 "n"도 Datamuse 형식이었다.
  - 단어 묶음에서는 내장 사전에 없는 단어마다 "온라인 사전에서 확인" 안내 문구만 반복해서 보여 줬다.
- 수행(app.js, styles.css):
  - 조회 순서를 바꿨다. `lookupWord`: 내장 사전(LOCAL_DICTIONARY + 새 `KOREAN_CORE_DICTIONARY` 약 230개 기초 단어의 한국어 뜻) → 이 기기 캐시(`echoDictionaryCache:v2`, 최대 400개) → Free Dictionary API 순이다.
  - Datamuse 대체 조회를 없앴다. API 응답에서 약어·고어·철자 변형 등의 뜻은 `USELESS_DEFINITION`으로 거르고, 대문자 표제어는 건너뛰고, 첫 품사의 첫 뜻 하나만 120자 이내로 보여 준다.
  - 단어가 수업의 핵심 표현(`<mark>`) 안에 있으면 "이 문장에서 on my way = 가는 중이다"처럼 문맥 뜻을 맨 위에 보여 준다. `interactiveSentenceMarkup`에 meaning 인자를 추가했고, 일반 안내 문구(GENERIC_CHUNK_MEANING)는 제외한다.
  - 단어 묶음에서는 단어마다 `lookupWord`로 뜻을 찾고, 뜻을 찾은 단어만 목록에 넣는다.
  - 발음 표기가 없으면 "발음 표기 없음" 대신 줄을 숨긴다. 연속으로 클릭했을 때 늦게 온 응답이 화면을 덮지 않도록 `dictionaryRequestId`로 막았다.
  - CSS: `[hidden]` 숨김을 복구했다. 한국어 뜻은 굵게, 영어 정의는 작게, 문맥 줄은 따로 스타일을 줬다.
- 시도했다가 버린 방법:
  - MyMemory 번역 API로 한국어 뜻을 붙여 봤다. 번역 메모리에서 엉뚱한 결과가 나와서 뺐다. 예: me → "넌 항상 내 사랑이 될거야", works → "보유 작품".
  - 처음에는 정의가 가장 많은 품사를 고르게 했는데, cozy가 "teapot 덮개" 명사로 나왔다. 그래서 사전 순서를 따르도록 바꿨다.
  - 두 번째 품사 줄도 보여 줬는데, deadline의 항공 용어 같은 잡음이 많아서 뺐다.
  - 수정 중 정리 스크립트가 `dictionaryContextMarkup` 정의를 지웠다. 브라우저 검증에서 ReferenceError로 발견했고 복구했다.
- 검증: `node --check app.js`와 `git diff --check`를 통과했다. 로컬 서버(`PORT=8765 python server.py`)를 띄우고 헤드리스 크롬으로 확인했다.
  - 단어 묶음을 연 뒤 "for"를 열면 목록이 숨겨지고, "전치사 · ~을 위해, ~에게; ~ 동안"과 문맥 뜻이 나온다.
  - deadline은 "명사 · A time limit…"와 발음이 나온다. 없는 단어(qwzxv)는 "사전에 없는 단어이거나 인터넷 연결이 끊겼어요"가 나온다.
  - 일상 회화 수업에서 핵심 표현 단어 way를 클릭하면 "이 문장에서 on my way = 가는 중이다 / 방법; 길"이 나온다. 1280과 390 폭 모두 예외 0이다.
  - `node tools/qa/smoke.mjs`: 4/4 통과했다.
- 남은 리스크:
  - 내장 한국어 사전에 없는 단어는 영영 정의만 나온다. Wiktionary 첫 뜻이 흔한 뜻이 아닐 수 있다(예: commute의 첫 뜻이 법률 용어인 '감형하다' 계열).
  - 캐시 버전을 올리지 않았고, 커밋·배포도 하지 않았다.

## 2026-11-21 — Medium: 소리 단계 끊어 읽기 묶음 UX

- 목표: 사용자 질문은 "덩어리가 여러 개인 것 같은데 눌렀을 때 하나만 나온다"였다. 원래 의도인지 확인하고, 설계에서 빠진 부분이면 가장 나은 UX로 바꾼다.
- 조사 결과:
  - 레슨 데이터는 문장마다 핵심 덩어리(`phrase`)가 정확히 하나다. 따라서 "덩어리만 듣기"가 그 하나만 재생하는 것은 의도대로다.
  - 문제는 아래 "문장 리듬" 막대였다. `I'M TRYING / to / CUT BACK / on / SUGAR`처럼 막대가 묶음처럼 보이는데, 누를 수도 들을 수도 없었다. 설계에서 빠진 부분으로 판단했다.
- 변경(app.js, styles.css):
  - `soundGroups(sentence, phrase)`를 추가했다. 핵심 덩어리는 한 묶음으로 두고, 나머지는 쉼표에서 끊는다. 5단어를 넘으면 접속사·전치사 앞에서 끊는다(`splitLongGroup`).
    - 연결어 둘 사이("so that")는 끊지 않는다.
    - 연결어가 없으면 가운데쯤에서 끊되, 약한 단어나 관사·소유격 바로 뒤에서는 끊지 않는다.
    - 약한 단어 하나만 남은 묶음은 옆 묶음에 붙인다.
  - 소리 단계 UI:
    - 위 패널은 "핵심 덩어리는 이렇게 들려요"로 바꾸고, 오른쪽에 ▶ 듣기(`data-act=chunk`)를 두었다.
    - 아래 패널은 "끊어 읽기 · N묶음 · 눌러서 하나씩 들어요"로 바꿨다. 묶음마다 버튼이고, 그 안에 단어별 강세 막대와 단어가 있다. 핵심 묶음은 보라 배경과 '핵심' 태그로 표시한다.
    - 칩은 "끊어서 차례로 듣기"(`data-act=groups`, 묶음 사이에 0.45초 쉼, 재생 중인 묶음 강조)와 "문장 느리게"로 바꿨다.
    - `soundPlayId`를 두어, 차례로 듣는 도중 다른 재생을 누르면 순차 재생이 멈춘다.
  - `tools/qa/session-flow.mjs`의 리듬 검사 선택자를 `#sessionRhythm .ls-beats i`와 `.ls-group-words b`로 바꿨다. 핵심 묶음이 정확히 1개인지도 검사한다.
- 실패와 복구:
  - node 스크립트로 치환하다가 `String.replace`가 `$$`를 `$`로 바꿔 `$$(...)`가 `$(...)`가 됐다. session-flow의 콘솔 예외(null.forEach)로 발견해 Edit로 고쳤다.
  - 셸 이스케이프 때문에 `/\s+/`가 `/s+/`가 되어 단어의 s가 사라졌다("bike lane"). 묶음 덤프로 발견해 고쳤다.
- 검증:
  - 내장·일상 문장 116개의 묶음을 덤프했다. 핵심 없는 문장 0개, 최대 5단어다. 사용자 예문은 `I'M TRYING to | [CUT BACK on] | SUGAR`로 나뉜다.
  - 헤드리스 크롬(1280, 390 터치)에서 확인했다. 묶음 하나를 누르면 그 묶음만 읽고, 차례로 듣기는 전 묶음을 순서대로 읽고, 도중에 ▶ 듣기를 누르면 멈춘다. 예외 0이다.
  - `smoke.mjs`: 4/4 통과했다.
  - `session-flow.mjs`: 소리 단계 항목 3개와 콘솔 예외 없음 항목은 통과했다.
    - 나머지 FAIL은 변경 전 코드(git stash)에서도 똑같이 난다. 로컬 서버가 실제 News in Levels 기사(6~11문장)를 받아와서 테스트가 기대하는 4~5문장과 다르기 때문이다. news 실행은 요약 화면 확인(session-flow.mjs:146)에서 중단된다. 기존 문제다.
- 남은 리스크:
  - 묶음 규칙은 휴리스틱이라 문장에 따라 의미 단위와 조금 다를 수 있다(예: "each night can | make mornings easier").
  - session-flow의 실데이터 의존 문제는 손대지 않았다.
  - 커밋·캐시 버전·배포는 하지 않았다. 앞의 사전 변경과 함께 대기 중이다.

## 2026-11-21 — Small: 기본 목소리를 Google US English로 변경 + 무료 자연 TTS 조사

- 목표: 사용자가 설정에서 고른 "Google US English"를 모든 학습의 기본 목소리로 한다. 무료로 더 자연스러운 TTS를 붙일 수 있는지 조사한다.
- 수행(app.js):
  - `DEFAULT_TTS_VOICE_NAME = "Samantha"`를 `DEFAULT_TTS_VOICE_NAMES = [Google US English, Samantha]` 우선순위로 바꿨다(en-US만 해당).
  - `defaultVoiceRank`를 추가했고, `voiceScore`와 `preferredVoice`가 이 순서를 따른다.
  - 기본 목소리가 없을 때의 안내 문구를 바꿨다. `refreshTtsVoices`에서 쓰지 않던 문구 치환 코드는 지웠다.
  - 모든 재생이 `speak()` → `preferredVoice()`를 거치므로 세션·쉐도잉·받아쓰기·사전·리뷰에 모두 적용된다.
  - 사용자가 직접 고른 목소리(`echoTtsVoice`)는 그대로 우선한다.
- 시도와 실패: 처음에는 node 스크립트(heredoc)로 치환했는데 `\s` 이스케이프가 깨져 매칭에 실패했다. 파일을 바꾸기 전에 멈췄고, Edit 도구로 다시 적용했다.
- 검증:
  - 가짜 목소리 목록으로 확인했다. Chrome(Windows)과 Mac Chrome은 Google US English, Safari는 Samantha, Edge는 Ava Online(Natural)을 고르고 안내가 나온다. 저장된 사용자 선택(Zira)은 유지된다.
  - `smoke.mjs`: 4/4 통과했다.
- 무료 TTS 조사 결과(2026-11-21 기준):
  - Cloudflare Workers AI(무료 플랜 하루 10,000 뉴런, 넘으면 오류만 나고 과금 없음):
    - `@cf/deepgram/aura-1`은 1k자당 1,363.64뉴런이라 하루 약 7,300자다.
    - `aura-2-en`은 1k자당 2,727.27뉴런이라 하루 약 3,600자다.
    - `@cf/myshell-ai/melotts`는 2026-11-20 deprecation 예정이라 제외했다.
    - 쓰려면 Pages Functions + AI 바인딩 + 생성 음성 캐시가 필요하다.
  - Google Cloud TTS: Chirp 3 HD와 Neural2는 월 100만 자, WaveNet은 월 400만 자 무료다. 결제 계정(카드)과 서버 쪽 키가 필요하고, 넘으면 과금 위험이 있다.
  - Kokoro-82M(Apache-2.0):
    - kokoro-js로 브라우저에서 돌릴 수 있지만 모델 다운로드가 수십~수백 MB라 휴대폰에 부담이 크다.
    - 대신 빌드 때 미리 MP3를 만들어 Pages 정적 파일로 두면 무료이고 무제한이다. 정적 운영은 내장 레슨만 쓰기 때문에 실제 운영 문장을 모두 덮을 수 있다.
  - edge-tts(Edge 읽기 서비스 비공식 사용)는 약관이 불분명해서 제외했다.
- 남은 리스크:
  - Google US English는 Chrome 계열에서만 있고 온라인 음성이다(오프라인에서는 다른 음성으로 바뀐다). Edge 사용자는 Natural 음성이 계속 쓰인다.
  - 외부 TTS 연동은 구조·배포가 바뀌는 Large 작업이라 사용자 결정을 기다린다.
  - 커밋·배포는 하지 않았다.

## 2026-11-21 — Medium: 확인 단계에 "내가 적은 문장" 비교 패널

- 목표: 확인 단계에서 듣기 때 적은 문장을 함께 보여 준다. 틀린 단어·빠진 자리를 강조하고 왜 헷갈렸는지 비교할 수 있게 한다(사용자 요청).
- 수행(app.js, styles.css):
  - `gradeDictationText`: 틀린 op마다 `op.tag`(기존 태그와 같은 이름)를 남긴다.
  - 정렬 갈림길(LCS 점수가 같은 경우)에서는 철자가 비슷한 단어끼리 짝짓게 했다(`similar`). 예: "a sugars"가 예전에는 a→sugar 교체 + sugars 추가였는데, 이제 a 추가 + sugars→sugar(-s)다. 받아쓰기 도구에도 같이 적용된다.
  - `sessionTypedCompareMarkup`(확인 단계, 다시 듣기 칩 아래)를 추가했다.
    - 적은 원문 단어를 그대로 보여 주고, 틀린 단어는 빨간 배경 + 취소선, 빠진 자리는 점선 빈칸으로 표시한다.
    - 아래 목록(최대 6개)에는 "then → them", "빠짐 → with", "a 추가"와 `DICTATION_REASON_TEXT`의 이유 문장을 보여 준다.
    - "▶ 앞뒤로"(`data-act=say`)는 정답 문장에서 앞뒤 한 단어씩 붙인 구간을 0.7 속도로 읽는다.
    - 자막을 엿봤거나 입력이 없거나 모두 맞으면 패널을 숨긴다.
  - session-flow 설정 시트 검사: 안내 문구 유무를 "기본 목소리가 없을 때만 안내"로 바꿨다. 직전 작업에서 기본 목소리를 Google US English로 바꿨고, 헤드리스 Chrome에 그 음성이 있어서 안내가 사라진 게 맞는 동작이다.
- 시도와 실패:
  - 첫 정렬에서 "a sugars"가 어색하게 짝지어져 갈림길 규칙을 추가했다.
  - 모바일에서 "빠짐 → 500,000"이 세 줄로 갈라졌다(grid 자식 문제). `.cmp-pair` 문단으로 감싸 고쳤다.
  - 테스트 스크립트를 셸로 넘길 때 백슬래시가 사라져서 Write 도구로 다시 썼다.
- 검증:
  - 정렬 사례 5개: 사용자 예문 "make then white chemicals"는 [then✗] white [__], 행은 then→them, 빠짐→with다. 축약형(I'm·They're)과 모두 맞은 경우(패널 없음)도 확인했다.
  - 실제 흐름(1280, 390 터치): 패널과 행 2개가 나오고, ▶ 앞뒤로가 'than 500,000 students'를 읽는다. 예외 0이다.
  - `dictation-flow.mjs` 8/8, `smoke.mjs` 4/4 통과했다.
  - `session-flow.mjs`: FAIL 21건이다. 직전 기록의 기존 FAIL 목록(실데이터 의존)과 같다. 설정 시트 항목은 다시 통과한다.
- 남은 리스크:
  - 단어가 쪼개지거나 붙은 경우("in to"/"into")는 교체 + 추가로 나뉘어 보인다.
  - 커밋·배포는 하지 않았다(사전·소리 묶음·기본 목소리 변경과 함께 대기 중).

## 2026-11-21 — Small: 응답 언어 규칙 강화 + 자연 TTS(A안) 비교 테스트 페이지

- 응답 언어:
  - 최종 보고 두 번이 영어로 나가 사용자가 지적했다.
  - 전역 `~/.claude/CLAUDE.md`의 응답 언어 항목을 "결과를 절대로 영어로 쓰지 않는다" 절대 규칙으로 강화했다. 표·목업 문구 포함, 도구 결과가 영어여도 한국어, 보내기 전 확인을 넣었다.
  - 두 보고를 한국어로 다시 정리해 전달했다.
- 목표: A안(Kokoro로 미리 만든 음성)을 앱에 넣기 전에 비교 테스트 페이지로 먼저 들어 보고 목소리를 고르게 한다.
- 수행(모두 세션 scratchpad, 저장소 변경 없음):
  - `kokoro-js@1.2.1`을 설치하고 `onnx-community/Kokoro-82M-v1.0-ONNX`(fp32, CPU)로 생성했다.
    - 대상 문장 4개(I'm on my way. / I'm trying to cut back on sugar. / It is not necessary to make them white with chemicals. / More than 500,000 students ...).
    - 목소리 4종: af_heart, af_bella, am_michael, bf_emma. 총 16개다.
  - 성능: 첫 실행 모델 내려받기·로드 31초, 이후 로드 0.6초. 문장 하나 생성에 0.2~1.1초다.
  - ffmpeg(winget Gyan.FFmpeg 9.0.2)로 64kbps 모노 MP3로 바꿨다. 16개 합계 약 650KB, 평균 약 40KB다.
  - 비교 페이지를 Artifact로 게시했다: https://claude.ai/artifact/Fww1X5qYwgRoM5Sy8eozmy (비공개).
    - 문장마다 지금 음성(브라우저 TTS, Google US English 우선)과 Kokoro 4종 재생 버튼이 있다.
    - 0.8/0.9/1.0 속도(MP3는 preservesPitch playbackRate)를 고를 수 있다.
    - 목소리를 고르면 "선택 문구 복사"로 채팅에 보낼 문구를 만든다.
- 실패와 복구: 첫 생성에서 `audio.save()`가 비동기라 직후 `statSync`가 ENOENT로 실패했다. `fs.writeFileSync(file, Buffer.from(audio.toWav()))`로 바꿔 해결했다.
- 남은 리스크:
  - 사용자 선택을 기다린다.
  - 전체 적용 시 크기를 다시 추정했다. 문장 약 116개 + 덩어리·묶음까지 한 목소리 기준 약 5~8MB다(이전 추정 3~5MB보다 크다).
  - 앱 코드·배포는 아직 손대지 않았다.

## 2026-11-21 — Large: 기본 목소리를 Kokoro Heart(미리 만든 음성)로 고정

- 목표: 사용자가 비교 페이지에서 Kokoro Heart(af_heart)를 골랐다. 앱 전체 기본 목소리로 하고, 설정이나 이후 작업으로 바뀌지 않게 고정한다.
- 수행:
  - `tools/tts/collect-texts.mjs`: 헤드리스 Chrome에서 내장 데이터를 훑어 읽어 줄 텍스트를 모은다. 데이터는 ECHO_NEWS_LESSONS, newsLevelSeeds, localPacks, LOCAL_DAILY_PACK_SEEDS, dailyBackDataPools다.
    - 종류: 문장 228, 덩어리 216, 예문 273, 끊어 읽기 묶음 414, 단어 616, 미리 듣기 1. 총 1,748개를 `tools/tts/texts.json`에 쓴다.
    - 앞뒤 구간(3단어 창) 2,574개는 약 25MB가 늘어나서 제외했다. 확인 단계 "▶ 앞뒤로"는 "▶ 묶음 듣기"로 바꿨다. 그 단어가 속한 끊어 읽기 묶음(`soundGroupForToken`)을 재생한다.
  - `tools/tts/generate-kokoro.mjs`: kokoro-js 1.2.1, Kokoro-82M-v1.0-ONNX fp32, CPU로 생성한다.
    - 출력은 ffmpeg 48kbps 모노 MP3 → `audio/tts/af_heart/<sha1 12자>.mp3` + `manifest.json`(열쇠 → 해시)이다.
    - 있는 파일은 건너뛰고 안 쓰는 파일은 지운다.
    - 결과: 1,748개, 19.8MB, 469초.
  - app.js:
    - `ttsKey()`(소문자·문장부호 제거)와 매니페스트 지연 로드를 추가했다.
    - `speak()`는 미리 만든 파일을 `<audio>`로 재생한다. playbackRate는 앱 속도를 그대로 쓰되 최소 0.65이고 preservesPitch다.
    - 목록에 없거나 재생에 실패하면 `speakWithBrowser()`(기존 브라우저 음성)로 넘어간다.
    - `stopSpeech()`는 두 소리를 다 멈춘다. 쉐도잉 정지에도 쓴다.
    - `speakSequence()`(받아쓰기 놓친 단어를 단어별 파일로 차례 재생)를 추가했다.
  - 설정: "Kokoro Heart · 미국 영어 (기본, 고정)"과 안내를 보여 준다. 기존 목소리 선택은 "예비 목소리 · 미리 만든 음성이 없을 때"로 바꿨다(index.html).
  - service-worker.js: `/audio/tts/` 파일은 별도 캐시(`echo-tts-af_heart-v1`, 배포 때 지우지 않음)에 캐시 우선으로 둔다. manifest는 네트워크 우선이다.
  - build-pages.ps1: `audio/tts/af_heart`를 배포 폴더로 복사한다. manifest가 없으면 실패한다.
  - AGENTS.md에 "3. 읽어 주는 목소리는 Kokoro Heart로 고정" 규칙과 다시 만드는 절차를 추가했다.
  - 테스트:
    - `tools/qa/tts-flow.mjs`를 새로 만들었다. 매니페스트, 파일 재생, 속도, 목록 밖 대체, 재생 실패 대체, 순차 재생, 설정 표시, 미리 듣기, 예외를 검사한다.
    - session-flow의 설정 시트 검사를 고정 목소리 표시 확인으로 바꿨다.
- 실패와 복구:
  - 생성 스크립트 첫 실행이 Windows 절대 경로 동적 import로 ERR_UNSUPPORTED_ESM_URL_SCHEME가 났다. `pathToFileURL`로 고쳤다.
  - tts-flow 390 실행에서 로컬 서버가 실시간 뉴스를 받아와 현재 문장이 내장 문장이 아니었고 3건이 실패했다. 검사 문장을 내장 문장 "That works for me."로 고정해 22/22가 됐다.
  - 서비스워커에 처음 영어 주석을 달았다가 한국어로 고쳤다.
  - 검증 명령에 섞인 `cat > /dev/null`이 입력을 기다리며 멈춰서 TaskStop으로 중단하고 다시 실행했다.
- 검증:
  - `tts-flow.mjs` 22/22, `smoke.mjs` 4/4, `dictation-flow.mjs` 8/8 통과했다.
  - `review-flow.mjs` 68/73: 실패 5건은 변경 전 코드(git stash)에서도 같다(meaning 저장, guest 복습 끝 화면).
  - `session-flow.mjs`: FAIL 21건이다. 이전과 같은 목록(실데이터 의존)이다.
  - `build-pages.ps1`가 pages-dist에 음성 1,749개 파일을 복사했다. ffprobe로 24kHz 모노임을 확인했다.
  - "묶음 듣기" 예: them·white·with 모두 "make them white with chemicals"(음성 있음)다.
- 남은 리스크:
  - 서버에서 받아오는 새 기사, 드래그한 표현, 앞뒤 구간은 브라우저 예비 목소리로 읽는다.
  - 저장소에 MP3 약 20MB가 추가된다(아직 커밋하지 않음).
  - 헤드리스 검사는 실제 소리를 듣지 않는다. 실기기 청취 확인이 필요하다.
  - 캐시 버전(index.html·service-worker.js)을 올리지 않았고 배포하지 않았다.
  - 생성 도구(kokoro-js)는 scratchpad에 설치되어 있다. 다시 만들 때는 `npm i kokoro-js@1.2.1`이 필요하다.

## 2026-11-21 — Small: 릴리즈 (사전·끊어 읽기·내 답 비교·Kokoro Heart 고정)

- 사용자가 "네"로 커밋·배포를 지시했다.
- 캐시 버전: `20261108-f1f3-1` → `20261121-kokoro-1` (index.html의 css·js 쿼리, service-worker.js의 ASSET_VERSION·APP_SHELL). 오디오 캐시 `echo-tts-af_heart-v1`는 버전과 따로 유지한다.
- 배포 전 확인:
  - `node --check app.js`, `node --check service-worker.js`, `git diff --check`를 통과했다.
  - 비밀값 패턴 검색에서 나온 것이 없다.
  - `build-pages.ps1`로 빌드했다(pages-dist에 음성 1,749개 파일).
- 커밋: `ed6c165` (오늘 작업 전체 + audio/tts/af_heart 1,749개 파일). `git push`로 origin/main에 반영했다.
- 배포: `npx.cmd wrangler pages deploy pages-dist --project-name echo-english --branch main --commit-dirty=true` → 1,753개 파일 업로드 → https://57d3f268.echo-english-db6.pages.dev (운영 https://echo-english-db6.pages.dev/ 반영).
- 운영 검증:
  - 운영 index.html에 `app.js?v=20261121-kokoro-1`이 있다. service-worker.js 버전이 같다.
  - manifest.json 200(62,814B). "that works for me" → a206294f43f0.mp3 200 audio/mpeg가 나온다.
  - `ECHO_URL=https://echo-english-db6.pages.dev/`로 `tts-flow.mjs` 22/22, `smoke.mjs` 4/4 통과했다.
- 남은 리스크:
  - 이미 설치한 PWA는 서비스 워커가 바뀐 뒤 한 번 새로고침해야 새 버전을 받는다.
  - 실기기 청취 확인은 사용자에게 요청했다.
  - review-flow 5건, session-flow 21건 실패는 이전부터 있던 것이다(변경 전 코드에서도 같다).

## 2026-11-21 — Small: 소리 단계 "이렇게 들려요"에 문장 전체 묶음 표기

- 문제(사용자 제보):
  - 끊어 읽기에는 3묶음(RIDERS HAVE / a SAFE PLACE to / RIDE)이 나오는데, 위 "핵심 덩어리는 이렇게 들려요"에는 핵심 덩어리 하나(a‿safe‿place‿TO)만 보였다.
  - 표기 규칙도 서로 달랐다. 위는 마지막 단어를 대문자로 썼고(TO), 아래는 강세 규칙대로 썼다(to 소문자).
- 수행(app.js, styles.css, tools/qa/session-flow.mjs):
  - `soundNotation(words)`: 배열이나 문장을 받아 약한 단어는 소문자, 힘을 주는 단어는 대문자로 ‿ 연결한다(끊어 읽기와 같은 SOUND_SOFT_WORDS 규칙).
  - `sentenceNotationMarkup(groups)`: 문장 전체를 묶음별로 ‿ 연결하고 묶음 사이는 " / "로 끊는다. 핵심 묶음은 보라 글자에 연보라 배경이다.
  - 위 패널 이름을 "문장 전체는 이렇게 들려요"로 바꾸고 "‿는 이어서, / 에서 살짝 쉬어요" 안내를 넣었다. 핵심 덩어리 소리 설명은 "핵심 · <덩어리>" 줄로 남겼다. 버튼은 "▶ 핵심 듣기"(nowrap)다.
  - session-flow 소리 단계 검사: 표기가 묶음별 soundNotation을 " / "로 이은 것과 같고, 핵심 덩어리 표기를 포함하는지 확인한다.
- 시도와 수정: 처음에는 안내를 라벨에 붙였다가 390 폭에서 버튼이 두 줄로 깨져서, 안내를 표기 아래 문단으로 옮겼다.
- 검증:
  - 내장 문장 210개 모두 전체 표기가 나오고 핵심 묶음이 빠진 문장이 0개다. 사용자 예문은 "RIDERS‿HAVE / a‿SAFE‿PLACE‿to / RIDE"다.
  - 1280·390 화면을 캡처해 확인했다.
  - `smoke.mjs` 4/4, `tts-flow.mjs` 22/22 통과했다. `session-flow.mjs`는 소리 단계 항목을 통과했고, FAIL 21건은 이전 목록과 같다.
- 남은 리스크:
  - 긴 문장은 묶음 분할 휴리스틱 때문에 의미 단위와 조금 어긋날 수 있다(예: "a NEW REPAIR / CAFE OPENED").
  - 커밋·배포하지 않았다.

## 2026-11-21 — Small: 릴리즈 (소리 단계 문장 전체 표기)

- 사용자가 "네"로 배포를 지시했다.
- 캐시 버전: `20261121-kokoro-1` → `20261121-kokoro-2` (index.html, service-worker.js).
- 배포 전 확인: `node --check app.js`·`service-worker.js`, `git diff --check`를 통과했다. `build-pages.ps1`로 빌드했다(음성 1,749개 파일 포함).
- 커밋: `7879e52`. `git push`로 origin/main에 반영했다.
- 배포: `npx.cmd wrangler pages deploy pages-dist --project-name echo-english --branch main --commit-dirty=true` → 새 파일 4개(나머지 1,751개는 이미 있음) → https://a6eb8d43.echo-english-db6.pages.dev (운영 반영).
- 운영 검증:
  - index.html과 service-worker.js가 `20261121-kokoro-2`이고, 운영 app.js에 `sentenceNotationMarkup`이 있다.
  - 390 터치 화면 소리 단계: 표기 "the‿EUROPEAN‿PARLIAMENT / WANTS‿to‿FIND / BETTER‿OPTIONS"가 끊어 읽기 3묶음과 같고 예외 0이다.
  - `ECHO_URL=https://echo-english-db6.pages.dev/`로 `smoke.mjs` 4/4, `tts-flow.mjs` 22/22 통과했다.
- 남은 리스크: 설치한 PWA는 한 번 새로고침해야 새 버전을 받는다.

## 2026-11-21 — Large: 실시간 News in Levels(일 단위 반영·전체 문장·썸네일·한국어 한 줄 요약)

- 문제(사용자 제보):
  - newsinlevels.com에는 기사가 매일 많이 올라오는데 앱에는 반영이 안 된다.
  - 레벨별 문장이 조금밖에 안 나온다.
  - 주제를 고를 때 썸네일이나 한국어 줄거리로 내용을 미리 알고 싶다.
- 원인: 운영은 정적 Pages라 `/api` 서버(server.py)가 없다. 그래서 뉴스는 내장 레슨 8개(레슨당 4~5문장)로만 동작했다. 실제 기사 Level 1은 8~27문장이다.
- 조사:
  - newsinlevels.com은 일반 요청을 허용한다(nginx 200, robots.txt Disallow 없음).
  - 카테고리 페이지는 `.news-block` 카드 10개/쪽에 썸네일·날짜·발췌문이 있다. 검색 기반 카테고리(경제·건강·과학)는 썸네일이 없다.
  - 본문은 `<div id="nContent">`의 `<p>`, 대표 이미지는 `og:image`에 있다.
  - Pages Functions에서 Cache API는 pages.dev에서도 동작한다(문서 확인).
- 수행:
  - `functions/_lib/nil.js`:
    - 목록 파서(카드 단위, 요청 레벨만, 중복 제거, 썸네일·날짜·발췌문)와 본문 파서(nContent 문단, 문장 분리는 server.py와 동일, og:image, SoundCloud 트랙)를 만들었다.
    - 원문 가져오기는 Cache API를 쓴다(목록 3시간, 본문 24시간). News in Levels 주소만 허용한다.
    - 한국어 요약은 Workers AI `@cf/google/gemma-4-26b-a4b-it`, 생각 모드 끔, 45자 안팎 한 문장이다.
  - `functions/api/health.js`(`features: { news: true, daily: false, summary }`), `articles.js`(최신순, 최대 40), `article.js`, `summaries.js`(최대 12개, KV `summary:v1:<슬러그>`에 한 번 저장)를 만들었다.
  - KV 네임스페이스 `echo-news-summaries`를 만들었다(id fc56433da60e46cf800e254b49213708). `wrangler.toml`에 AI·KV 바인딩과 pages_build_output_dir를 넣었다.
  - app.js:
    - `serverFeatures`를 추가했다. daily:false면 일상 회화는 앱 안의 팩을 경고 없이 쓴다.
    - `newsCatalogMeta`를 추가하고, 목록을 받으면 `loadNewsSummaries()`로 12개씩 요약을 받아 카드에 채운다(이 기기 localStorage에 최대 200개 저장).
    - 레슨 시트 뉴스 목록을 카드로 바꿨다(썸네일·제목·한국어 요약·"오늘/어제/날짜 · AI 요약"). 요약 전에는 영어 발췌문을 보여 준다.
  - styles.css: 뉴스 카드 스타일. `.lesson-list { grid-auto-rows: max-content; align-content: start }`.
  - `tools/qa/news-live-flow.mjs`(17개 검사)를 추가했다. DEPLOYMENT.md에 실시간 뉴스 구조와 확인 방법을 적었다.
- 시도와 수정:
  - 목록 파서가 `news-block-right`에서도 카드를 잘라 한 기사가 둘로 나뉘었다. `class="news-block(공백|끝)"`으로 고쳤다.
  - 검색 결과에 세 레벨이 섞여 나와서 요청 레벨만 거르게 했다.
  - 발췌문 끝에 `<div` 조각이 남아 잘린 태그를 지웠다.
  - "전체 최신"이 1쪽(10개)뿐이어서 2쪽을 추가했다.
  - 카드가 높이 제한 목록 안에서 눌려 요약이 다음 카드를 덮었다. grid-auto-rows max-content로 고쳤다.
  - 검사의 원음 확인이 원음 없는 안내 글("Learn English with Funny Jokes")에 걸려서 시사 카테고리 첫 기사로 바꿨다.
  - 테스트 출력에서 "s"가 빠진 것은 셸 heredoc의 백슬래시 문제였다. 화면 캡처로 앱은 정상임을 확인했다.
- 검증(로컬 `wrangler pages dev pages-dist --port 8788`, AI는 원격 호출):
  - 요약 예: "정부는 AI 부정행위를 막기 위해 시험 전 스마트 안경을 점검하는 등 규제를 강화한다." 첫 생성은 5개에 약 30초가 걸리고 이후는 KV를 쓴다.
  - `news-live-flow.mjs` 17/17 통과: 카드 20개·썸네일 20개, 겹침 없음, 카드 선택 시 전체 문장(11/11), Level 2 유지(6/6), 일상 회화 경고 없음, 예외 0(1280·390 터치).
  - 같은 환경에서 `smoke` 4/4, `tts-flow` 22/22, `dictation-flow` 8/8 통과했다.
  - 정적 모드(대체 경로): pages-dist를 단순 정적 서버(8790)로 띄워 `news-flow.mjs` 78/78 통과했다.
  - server.py(8765): `session-flow` FAIL 20건(이전 21건)이다. 바뀐 항목은 오늘 최신 기사가 "Learn English with Funny Jokes"("Do you like jokes?")로 바뀌어 생긴 실데이터 의존 실패다. `review-flow` 68/73(이전과 같음), `smoke` 4/4다.
- 남은 리스크:
  - 요약은 AI가 만들어 틀릴 수 있다("AI 요약"으로 표시).
  - 실시간 기사 문장은 미리 만든 Kokoro 음성이 없어 예비 브라우저 음성으로 읽는다.
  - 원문·이미지는 News in Levels에 있다. 원문 링크와 원음 임베드는 유지한다.
  - Workers AI 무료 할당(하루 10,000뉴런)을 넘으면 요약만 비고 목록은 쓸 수 있다.
  - 배포·커밋은 하지 않았다.

## 2026-11-21 — Large: 뉴스를 실시간 대신 "매일 생성 → 음성까지 끝나면 공개" 구조로 전환

- 사용자 지시: 실시간까지는 필요 없다. 업데이트된 기사로 콘텐츠를 만들고 Kokoro Heart 음성을 입히면 된다. 생성에 시간이 걸리는 동안은 이전 자료로 학습한다.
- 바로 앞 작업(실시간 Pages Functions: articles·article·summaries·health, KV echo-news-summaries)은 배포 전에 걷어 냈다. KV 네임스페이스(fc56433da60e46cf800e254b49213708)는 계정에 비어 있는 채로 남아 있다(바인딩 제거).
- 구조:
  - `tools/news/nil-parse.mjs`: 목록·본문 파서(앞 작업 것을 Node용으로 옮김, 요청 사이 1.2초 간격).
  - `tools/news/update-news.mjs`(1단계):
    - 전체 최신 2쪽 + 시사·스포츠(카테고리 2쪽) + 경제·건강·과학(검색)을 훑어 최근 60개를 대상으로 한다.
    - 새 기사는 최대 6개씩 처리한다: Level 1·2·3 전체 문장, 썸네일 다운로드(목록 썸네일 → og:image의 -300x150 → og:image 순), 한국어 요약, 12문장씩 번역·핵심 표현·뜻.
    - 덜 채워진 기사는 다음 실행에 보완한다. 카테고리가 없으면 news로 둔다. 60개를 넘는 오래된 기사는 지운다.
  - `functions/api/enrich.js`: 파이프라인 전용 Workers AI(gemma-4-26b-a4b-it).
    - 헤더 X-Echo-Key가 Pages 비밀값 ECHO_PIPELINE_KEY와 같아야 한다(키 없으면 403).
    - 핵심 표현은 문장에 실제로 있을 때만 쓴다.
  - `tools/news/collect-news-texts.mjs`(2단계): 헤드리스 Chrome에서 앱 함수(newsLessonFromGenerated·soundGroups·cleanToken)로 음성 텍스트와 기사별 열쇠를 모은다.
  - `tools/tts/generate-kokoro.mjs`: TEXTS·OUT·SKIP_MANIFEST 환경변수를 추가했다. 내장 음성에 있는 키는 건너뛴다. 임시 파일(.part.mp3)로 만든 뒤 이름을 바꾼다. KOKORO_DIR 기본값은 tools/tts(`npm install`로 kokoro-js 1.2.1을 영구 설치).
  - `tools/news/publish-catalog.mjs`(3단계): 기사별 필요한 음성이 모두 있는 기사만 `content/news/catalog.json`에 싣는다.
  - `tools/news/run-daily.ps1`(UTF-8 BOM, PS 5.1):
    - 1~4단계 → 빌드 → 배포 순서다. 실패하면 배포하지 않는다.
    - 커밋 안 된 코드 변경이 있으면 배포를 건너뛴다. 잠금 파일로 겹쳐 실행을 막는다. 로그는 tools/news/logs(30일).
  - app.js:
    - 생성 콘텐츠 카탈로그·기사 로드(`loadGeneratedNewsCatalog`, `loadGeneratedNewsArticle`)를 추가했다.
    - `newsLessonFromGenerated`(번역·표현·뜻 반영), `applyNewsLesson`(비동기)을 추가했다. 뉴스 목록에는 새 기사를 먼저(최신순) 두고 그 뒤에 내장 레슨을 둔다. 기본 레슨은 가장 최근 새 기사다.
    - 음성 목록은 내장 + news 두 개를 합친다. 앞 작업의 실시간 요약 코드는 제거했다.
  - service-worker.js: /content/news/*.json은 네트워크 우선, 썸네일은 캐시 우선이다. build-pages.ps1은 content/news와 af_heart 하위 폴더까지 복사한다.
  - .gitignore: content/news, audio/tts/af_heart/news, tools/tts/node_modules, tools/news/.pipeline-key, tools/news/logs, .dev.vars.
  - 문서: DEPLOYMENT.md "매일 뉴스 콘텐츠", AGENTS.md "4. 뉴스는 매일 만들어 음성까지 끝난 것만 공개".
  - 테스트: `tools/qa/news-daily-flow.mjs`(22개)를 추가했다. news-flow는 내장 레슨만 있는 빌드용이라고 주석을 달았다.
- 실패와 복구:
  - 로컬 `wrangler pages dev`가 앞 작업의 것과 두 개 떠서 같은 포트를 잡아 요청이 멈췄다. 두 작업을 TaskStop하고 하나만 다시 띄웠다.
  - 첫 실행에서 3개 기사의 카테고리가 비었다(전체 최신에만 있음). 기본값 news를 추가하고 NEWS_MAX_NEW=0으로 다시 돌려 채웠다.
  - 음성 생성이 느렸던 원인은 다른 프로젝트(InvestmentDashboard)의 wrangler dev가 CPU를 쓰고 있었던 것이다. 그 프로세스는 건드리지 않았다.
- 첫 생성(로컬 엔드포인트 사용):
  - 기사 4개(Jokes 81문장, South Korea 22, Czechs 19, Goosebumps 32)를 만들었다. 기사당 약 40초, 번역·표현은 모든 문장에 있다.
  - 음성 텍스트 950개 중 내장에 없는 785개를 Kokoro Heart로 만들었다(13MB). 4개 모두 공개됐다.
- 검증:
  - pages-dist를 정적 서버로 띄워 `news-daily-flow` 22/22 통과(1280·390 터치):
    - 기본 레슨이 최신 기사이고, 카드 4개(썸네일·요약)가 내장 8개 위에 있다.
    - 카드를 고르면 15/15문장에 번역·표현이 있고, 문장·표현·묶음 음성이 모두 있다. 재생은 Kokoro 파일이다. Level 3도 유지된다.
  - 새 기사가 있는 빌드에서 `smoke` 4/4, `tts-flow` 22/22, `dictation-flow` 8/8, `review-flow` 68/73(이전과 같음) 통과.
  - 새 기사가 없는 빌드(복사본에서 content/news 제거)에서 `news-flow` 78/78 통과.
  - 새 기사가 있는 빌드에서 news-flow는 66/78이다. 실패 12건은 "기본 레슨이 tampons", "내장 레슨만" 같은 내장 전용 가정이라 의도된 차이다.
- 운영 준비: `wrangler pages secret put ECHO_PIPELINE_KEY --project-name echo-english`(로컬 파일에서 읽음). 캐시 버전은 `20261121-news-1`.
- 남은 리스크:
  - 작업 스케줄러는 이 PC가 켜져 있고 로그인돼 있어야 돈다(꺼져 있으면 다음 로그인 때 실행).
  - 기사 60개 보관 시 음성은 약 150~200MB, 파일 약 1.2만 개로 추정한다(Pages 한 배포 2만 파일 제한 안).
  - AI 번역·요약은 틀릴 수 있다(카드에 "AI 요약" 표시).

## 2026-11-21~22 — Small: 매일 생성 작업 등록·첫 실행, 창 없이 실행하도록 변경

- 운영 배포(파이프라인 코드):
  - `7b7b8d6` 커밋 후 빌드·배포 → https://7d54a11f.echo-english-db6.pages.dev. Functions 번들(enrich)과 새 파일 794개를 올렸다.
  - 운영 확인:
    - 페이지가 `app.js?v=20261121-news-1`이다.
    - `/api/enrich`는 키 없이 403, 키 있으면 한국어 요약을 낸다. `/api/health`는 text/html이라 앱은 정적 모드다.
    - `news-daily-flow` 21/22였다. 썸네일 지연 로딩 때문에 개수 확인이 이르게 끝났고, 이미지 4개는 모두 200 image/jpeg였다.
    - 검사가 카드를 하나씩 보이게 하고 로딩을 기다리도록 고쳐(`844fb6d`) 22/22가 됐다. `tts-flow` 22/22, `smoke` 4/4 통과.
- 작업 스케줄러: `Echo 뉴스 콘텐츠 매일 생성`, 매일 08:00. StartWhenAvailable, 최대 4시간, 겹쳐 실행 안 함, 배터리에서도 실행한다. News in Levels 게시 시각(한국 시각 약 15시·23시) 다음 아침에 돈다.
- 첫 실행(2026-11-21 21:55, 수동 시작) → 22:10 완료:
  - 새 기사 6개를 운영 enrich로 만들었다(번역·요약·썸네일 모두 채움). 총 10개다.
  - 음성 텍스트 2,330개 중 새로 필요한 것만 만들었다(news 폴더 2,044 파일, 33MB). 10개 모두 공개했고, 미커밋 변경이 없어 자동 배포됐다.
  - 운영 catalog 10개, `news-daily-flow`(운영) 22/22 통과.
- 창 문제(사용자 제보): 기본 터미널이 Windows Terminal이라 `-WindowStyle Hidden`이 무시되어 창이 떴다.
  - S4U(로그아웃 상태 실행) 등록은 "Access is denied"(관리자 권한 필요)로 실패해서 쓰지 않았다.
  - `conhost.exe --headless powershell.exe ...`로 바꿨다. 결과 파일 쓰기로 창 없이 동작함을 확인했다. Set-ScheduledTask로 동작만 바꿨고, 진행 중인 실행은 그대로 끝났다.
  - 다른 에이전트 안내에 "아침 실행을 놓쳐 따라잡은 것"이라고 나왔지만, 실제로는 등록 직후 수동 시작한 첫 실행이었다.
- 진행 확인 메모: Start-Transcript 로그는 UTF-16이라 grep이 이진 파일로 본다. 또 node 자식 프로세스 출력은 로그에 남지 않는다(단계 표시만 남음). 확인은 content/news 파일로 했다.
- 남은 리스크:
  - PC가 꺼져 있으면 생성되지 않는다(켜진 뒤 실행).
  - 서버에서 돌리려면 GitHub Actions + 사용자가 만든 Cloudflare API 토큰이 필요하다.
  - node 단계별 상세 출력이 로그에 안 남으므로, 필요하면 run-daily.ps1에서 node 출력을 파일로 남기게 보완한다.

## 2026-11-22 — Medium: 안 쓰는 KV 삭제, PC 자원·용량 최적화

- 사용자 요청: 안 쓰는 KV 저장소 삭제, 컴퓨터 자원 최적화, 매일 늘어나는 음성·콘텐츠 용량을 최소로 쓰는 방법.
- KV 정리:
  - `echo-news-summaries`(fc56433da60e46cf800e254b49213708)가 키 0개이고 코드 참조가 없음을 확인한 뒤 `wrangler kv namespace delete --skip-confirmation`으로 삭제했다.
  - 다른 프로젝트 KV 4개(BOARDS, gongin-progress, investment-dashboard-cache, kr-property-flow-STATE)는 그대로 뒀다.
- 측정(전): 임시 폴더 755MB(첫 테스트용 kokoro 설치 721MB 포함), tools/tts/node_modules 721MB(모델 311MB, onnxruntime-node macOS·Linux 바이너리 141MB), pages-dist 59MB(배포 중복본), 뉴스 음성 27.3MB/기사 10개(문장 8.7, 묶음 8.9, 단어 7.0, 표현 2.7MB).
- 형식 실험(샘플 20개):
  - MP3 48k 무음 제거 −29%(재생 길이 44.2→30.8초).
  - MP3 32k 무음 제거 −52%.
  - Opus 24k 무음 제거 −60%.
  - 음질·호환성 영향이 없는 무음 제거만 적용했다.
- 수행:
  - `generate-kokoro.mjs`:
    - 형식 `mp3-48k-trim-v2`(silenceremove −45dB, 앞 0.05초·뒤 0.08초 여유)로 바꿨다. 파일별 형식은 `_formats.json`에 기록하고, 형식이 다르면 다시 만든다.
    - 내장 1,748개와 뉴스 2,043개를 낮은 우선순위(BelowNormal)로 다시 만들었다. 내장 19.8→12.9MB(−35%, 544초), 뉴스 27.3→19.3MB(−29%, 942초).
    - 단어 표본 234개 중 최단 0.39초("give")였고 0.2초 미만은 없다.
  - `build-pages.ps1`: `_formats.json`과 `*.part.mp3`를 배포본에서 뺀다. 배포본은 59→44MB, 3,833 파일이다.
  - `run-daily.ps1`:
    - 커밋과 catalog.json 해시가 지난 배포(`tools/news/logs/last-deploy.txt`)와 같으면 빌드·배포를 건너뛴다.
    - 배포 뒤 pages-dist를 삭제한다.
  - 예약 작업 우선순위를 7(보통 아래)로 바꿨다.
  - `service-worker.js`: 음성 캐시를 `echo-tts-af_heart-v2`로 올렸다(예전 무음 포함 음성 폐기). 최대 1,500개, 넣기 25번마다 오래된 것부터 정리한다.
  - `tools/tts/prune-node-modules.mjs`(새로 만듦): onnxruntime-node의 다른 운영체제 바이너리를 삭제해 141MB를 확보했다(721→581MB).
  - 임시 폴더 정리: 755MB → 1MB 이하. 목소리 비교 페이지 원본(tts-test)만 남겼다.
  - 문서: DEPLOYMENT.md "자원·용량 최적화", AGENTS.md 음성 생성 절차를 갱신했다.
- 캐시 버전은 `20261122-opt-1`.
- 검증(pages-dist 정적 서버): `news-daily-flow` 22/22, `tts-flow` 22/22, `smoke` 4/4, `dictation-flow` 8/8 통과.
- 용량 전망(기사 60개 보관 기준):
  - 뉴스 음성 약 115MB(전 약 165MB), 배포 파일 약 1.4만 개(Pages 한 배포 2만 개 제한 안).
  - 더 줄이려면 MP3 32k(약 75MB, 음질 약간 손해), Opus 24k(약 65MB, 아이폰 구형 Safari 호환 위험), 보관 30개(절반)를 고를 수 있다. 사용자 결정 대기.
- 남은 리스크:
  - 실제 청취로 무음 제거 결과(단어 앞 자음)를 확인하지 않았다. 자동 길이 점검만 했다.
  - git에 내장 음성 새 버전(약 13MB)이 한 번 더 쌓인다.

## 2026-11-22 — Large: GitHub Actions로 매일 생성 전환 준비, 동시 생성 사고 수습, 홍보 글 제외

- 사용자 요청: git(GitHub) 중심으로 하면 공간을 더 효율적으로 쓸 수 있을 것 같으니 비교해서 더 나은 방향으로 하라.
- 비교·결정:
  - 매일 생기는 음성을 git에 커밋하면 지운 파일도 기록에 남아 저장소가 계속 커진다 → 채택하지 않았다.
  - GitHub Actions에서 생성하고, 운영 사이트를 저장소로 쓴다(매번 되살린 뒤 새 기사만 추가). 음성 모델은 Actions 캐시에 둔다.
  - 이 PC 공간은 약 660MB에서 소스만 남기는 수준으로 줄일 수 있고, PC가 꺼져 있어도 돈다. 비공개 저장소 무료 한도 월 2,000분 중 약 360분/월로 추정한다.
- 수행:
  - `.github/workflows/daily-news.yml`:
    - 매일 23:00 UTC(08:00 KST), 수동 실행, main 푸시에 돈다.
    - 순서: 되살리기 → 수집(푸시 때 제외) → 텍스트 → 음성 → 공개 → 변경 확인 → pwsh 빌드 → wrangler@4.166.0 배포.
    - concurrency 그룹 하나. CLOUDFLARE_API_TOKEN이 없으면 안내만 남기고 끝난다.
  - `tools/news/restore-from-site.mjs`(새로 만듦):
    - 운영에서 catalog·articles·img·뉴스 manifest·_formats·mp3(16개 동시)를 받는다. 없는 파일은 Pages가 HTML로 답하므로 HTML이면 없는 것으로 본다.
    - 임시 폴더에서 1분 14초 만에 기사 10/10, 음성 2,705개를 받았다.
  - 운영체제 공통화:
    - `cdp.mjs`: CHROME_PATH 또는 운영체제별 기본 경로, Linux에서는 --no-sandbox.
    - `build-pages.ps1`: 경로를 "/"로 바꾸고 전체를 다시 썼다. 셸 치환 실수로 12번 줄이 "icons/*"로 잘못 바뀌었던 것을 Write로 바로잡았다. 뉴스 `_formats.json`은 배포에 포함한다(되살리기용).
  - GitHub 비밀값: `ECHO_PIPELINE_KEY`(로컬 키 파일에서), `CLOUDFLARE_ACCOUNT_ID`를 `gh secret set`으로 등록했다. `CLOUDFLARE_API_TOKEN`은 사용자가 만들어야 한다.
  - `run-daily.ps1`: `gh secret list`에 CLOUDFLARE_API_TOKEN이 보이면 PC 실행을 멈춘다(자동 인계).
  - git gc: .git 47MB(느슨한 객체 3,978개) → 33MB(팩 1개).
- 사고와 수습(동시 생성):
  - 2026-11-22 08:00 예약 작업(새 기사 6개 생성)이 같은 시각 수동으로 돌린 무음 제거 재생성과 겹쳤다. 재생성 쪽이 자기 목록에 없는 새 파일 775개를 "안 쓰는 파일"로 지웠다.
  - publish-catalog가 음성이 다 있는 기사만 공개하므로 운영 공개 기사 10개는 온전했다. 대기 기사 6개만 음성이 빠졌다.
  - 생성기로 빠진 775개를 다시 만들었다(299초).
  - `generate-kokoro.mjs`에 폴더별 잠금(`.generate.lock`, pid·4시간)을 추가했다. 실제 프로세스로 시험해 두 번째 실행이 종료 코드 3으로 막히는 것을 확인했다(Git Bash의 $$는 Windows pid가 아니라 첫 시험은 무효였다).
  - `news-daily-flow`에 "기사의 모든 음성 파일을 실제로 받아 본다" 검사를 추가했다. 기존 검사는 목록에 있는지만 봤다.
- 홍보 글 제외:
  - "Learn English with Funny Jokes", "Videos in Levels", "5 Canadian Universities…"는 Difficult words 문단이 없는 사이트 홍보·광고 글이었다. 페이지 아래 "© 2026, All rights reserved."가 문장으로 들어갔다.
  - 뉴스 13개는 모두 Difficult words가 있음을 확인했다. `nil-parse.mjs`에 `isNews` 판정과 저작권 문구 제외를 넣고, `update-news.mjs`는 isNews가 아니면 건너뛴다. 기존 3개는 삭제했다.
  - 숫자만 있는 묶음("2026")이 수집에서 빠지던 문제는 `collect-news-texts.mjs`가 숫자도 받게 고쳤다.
- 핵심 표현 대체 규칙:
  - AI가 표현을 못 만든 문장에서 derivePhrase가 쉼표를 지운 "1976 Amelia Simmons"를 골라 문장에서 찾을 수 없었다.
  - app.js에 `inSentencePhrase`를 추가했다. 문장부호를 건너지 않는 2~3단어를 고른다.
- 결과: 공개 13개(대기 0), 뉴스 음성 2,765개 26.2MB.
- 캐시 버전은 `20261122-git-1`.
- 검증(pages-dist 정적 서버):
  - `news-daily-flow` 24/24(실제 음성 파일 800개 내려받기 포함), `tts-flow` 22/22, `smoke` 4/4, `dictation-flow` 8/8 통과.
  - `news-flow` 66/78은 새 기사가 있는 빌드에서 예상되는 차이다(내장 전용 가정).
- 남은 일: 사용자가 CLOUDFLARE_API_TOKEN을 등록하면 workflow_dispatch로 첫 실행을 검증하고, PC 예약 작업 끄기와 로컬 무거운 파일 삭제를 진행한다.

## 2026-11-22 — Medium: GitHub Actions 수집 시험 실패(403), 전환 철회와 안전 조치

- 시험 실행 1(44981794335): onnxruntime-node가 Linux에서 CUDA 파일을 받다 404로 실패. `ONNXRUNTIME_NODE_INSTALL_CUDA=skip`으로 해결(`163efea`).
- 시험 실행 2(44981895766): 되살리기(13개·음성 2,765개)·빌드·검사(24/24, 22/22, 4/4)는 성공. 그러나 News in Levels가 목록 요청 15건을 모두 403으로 거부했다. 새 기사 0개인데 성공으로 표시됐다.
- 결정: 사이트의 거부이므로 우회하지 않고 수집 이전을 철회했다. 앞 기록의 "GitHub Actions 전환" 계획은 무효다. 매일 생성은 PC 작업 스케줄러를 유지한다.
- 조치:
  - 토큰 등록 시 PC 작업이 멈추던 자동 인계를 제거했다(그대로 두면 새 기사가 조용히 끊긴다).
  - update-news는 목록을 하나도 못 받으면 종료 코드 1. 모든 응답을 403으로 바꿔 확인했다.
  - daily-news.yml을 지우고 deploy.yml(되살리기→빌드→검사→토큰이 있을 때만 배포)로 바꿨다. 쓰지 않게 된 GitHub 비밀값 ECHO_PIPELINE_KEY를 삭제했다.
  - 수집 User-Agent에 프로젝트 이름과 사이트 주소가 들어가 있던 것을 일반 이름으로 바꿨다(사용자 허락 없이 외부에 노출한 실수).
- 남은 리스크: 기사 전문·썸네일을 공개 사이트에 다시 싣는 것에 대한 News in Levels의 허락은 확인되지 않았다. 사용자 결정이 필요하다.

## 2026-11-22 — Small: 기본 재생 속도 1.0배 고정

- 요청: 학습 설정의 기본 속도를 1.0으로 고정한다.
- 수행: `speechRate`를 상수 1로 바꾸고 저장값 `echoSpeechRate`는 지운다. 설정의 속도 버튼을 "1.0× (고정)" 표시로 바꿨다. 쉐도잉 상한 0.9, 받아쓰기 상한 0.95, 예비 목소리 0.94 배율을 없애 모두 1.0으로 재생한다. 느리게·핵심 듣기·묶음 듣기·사전 발음·놓친 단어는 기존 느린 속도를 유지했다.
- 검사 변경: smoke·session-flow의 속도 버튼 조작 제거, tts-flow에 "0.8이 저장된 기기에서도 수업·쉐도잉·받아쓰기·예비 목소리가 1.0" 추가. 처음에는 받아쓰기 도구를 열지 않고 숨은 버튼을 눌러 실패했고, 도구를 여는 절차로 고쳤다.
- 검증: tts-flow 24/24, smoke 4/4, dictation-flow 8/8, news-daily-flow 24/24, session-flow 설정·속도·콘솔 항목 통과. 캐시 버전 `20261122-rate-1`.
- 남은 리스크: 커밋·배포 전이다(미커밋이면 매일 작업이 배포를 건너뛴다). 390 화면에서 자막 숨기기 스위치가 원형으로 눌려 보인다(이번 변경과 무관, 미수정).

## 2026-11-22 — Large: 모바일 음량·마이크, 레슨 이전/홈 버튼, 홈 주제 고르기

- 속도 1.0 고정 배포: 커밋 `98cbd6d` → https://d57c4950.echo-english-db6.pages.dev, 운영 tts-flow 24/24.
- 음량(측정: 만든 음성끼리 최대 약 3.6dB 차이):
  - 생성기 형식 `mp3-48k-trim-loud-v3`: 파일마다 말소리 구간을 −18dB로 맞추고 리미터 0.9. 내장 1,748·뉴스 2,765개를 다시 만들었다. 표본 389개 −18.9~−18.0dB, 깨짐 0.
  - 한 번 녹음하면 마이크가 앱 종료까지 켜져 있던 것(휴대폰 소리가 작아질 수 있는 원인)을 녹음 뒤 바로 놓게 고쳤다. 지원 브라우저는 audioSession도 전환한다.
  - 음성 목록 대기 1.5→5초(늦으면 크기가 다른 예비 음성으로 바뀌던 것). 단계를 옮기면 재생 중이던 미리 만든 음성도 멈춘다(예전에는 브라우저 음성만 멈췄다).
- 마이크: 앱·탭 전환, 화면 꺼짐, 페이지 이탈 때 녹음·음성 인식·마이크를 즉시 끈다. 녹음한 부분은 남기고 이유를 알린다. 돌아와도 자동으로 켜지 않는다. 허락 대기 중 나가도 나중에 켜지지 않는다.
- 이동: 레슨 상단에 이전(sessionBack)과 홈(sessionHome)을 분리했다. 말하기→소리→확인→듣기→앞 문장 순이고 적은 답·평가를 보존한다. 첫 문장 첫 단계에서는 홈이다. 브라우저·휴대폰 뒤로 가기도 같은 순서다(열린 창 먼저 닫음). 복습의 ←는 홈 아이콘으로 바꿨다.
- 홈: 정해 준 레슨 대신 썸네일·제목·요약 카드(뉴스/일상 회화, Level). 누르면 바로 시작한다. 하던 레슨이 있을 때만 "이어서 하기"를 보여 준다.
- 검증: 새 `nav-flow` 46/46, news-daily-flow 24/24, tts-flow 24/24, smoke 4/4, dictation-flow 8/8. 변경 전후 비교(같은 정적 조건): session-flow 239/239 동일, news-flow 78, profile-flow 42, review-flow 실패 2건은 변경 전과 같음 → 새 실패 0.
- 캐시 `20261122-home-1`, 음성 캐시 v3.
- 남은 리스크: 실제 휴대폰에서 듣지 못했다. 기사 원음(SoundCloud), 내 녹음, 예비 음성의 크기는 앱이 맞출 수 없다. git에 내장 음성 새 버전이 한 번 더 쌓인다.

## 2026-11-22 — Small: 이어서 하기 카드에 썸네일·한국어 요약

- 요청: 이어서 하기 카드에서 무엇을 공부하던 중인지 바로 알 수 있게 썸네일과 한국어 요약을 넣는다.
- 수행: 카드에 기사 썸네일과 요약("AI 요약" 표시)을 넣었다. 요약이 없는 내장 레슨·일상 회화는 "지금 문장: <한국어 뜻>"을 보여 준다. 홈 주제 목록의 레벨을 하던 레슨에 맞춰 "학습 중" 표시가 보이게 했다(목록에서 직접 고른 레벨은 유지).
- 검증: nav-flow 54/54(새 항목 포함), news-daily-flow 24/24, tts-flow 24/24, smoke 4/4, 1280·390 캡처 확인. 캐시 `20261122-home-2`.
- 남은 리스크: 커밋·배포 전이다(미커밋이면 매일 작업이 배포를 건너뛴다).

## 2026-11-22 — Medium: 데스크톱 홈 합치기, 일상 회화 썸네일(AI 그림·단어)

- 요청: 데스크톱에서 연속 학습을 왼쪽 위로 합쳐 한눈에 보이게 한다(뉴스·일상 회화 동일). 일상 회화 썸네일을 AI 그림으로 만들 수 있는지 확인하고, 비싸면 압축한 단어로 표시한다.
- 홈: 761px 이상에서 인사와 연속 학습을 왼쪽 위 한 카드(`home-overview`)로 합치고 이어서 하기를 옆에 뒀다. 하던 레슨이 없으면 복습이 그 자리에 오고, 둘 다 없으면 한 줄 카드로 펼친다. 주제 카드는 넓은 화면 3열. 모바일 순서는 그대로다.
- 그림: Workers AI `@cf/black-forest-labs/flux-2-klein-4b`로 오늘 카드에 쓸 10장을 만들었다(장당 5~10초, 480x320 webp 2.4~5.9KB). 비용은 문서 단가로 계산해 장당 약 52뉴런이며 실제 사용량은 대시보드에서 확인하지 않았다. 무료 한도는 하루 10,000뉴런이고 매일 뉴스 작업과 공유한다. 문장은 모두 105개다.
- 추가: `tools/art/`(scenes.json, generate-daily-art.mjs, 배포하지 않는 로컬 작업자), `images/daily/`(그림·manifest.json). 그림이 없는 문장은 핵심 표현과 뜻을 쓴 단어 썸네일을 보여 준다. 카드 요약은 그날 4문장의 표현 뜻이다. build-pages.ps1이 images/daily를 함께 묶고, 서비스 워커는 그림 목록을 새 내용 우선으로 받는다.
- 실패와 복구: Bash heredoc이 깨져 수정 스크립트를 파일로 만들어 실행했다(파일 변경 없음). 로컬에 뉴스 목록이 있는 상태의 session-flow 실패는 같은 정적 조건(뉴스 없음)에서 변경 전후를 비교해 둘 다 239/239임을 확인했다.
- 검증: nav-flow 64/64(새 항목 포함), news-daily-flow 24/24, tts-flow 24/24, smoke 4/4, session-flow 239/239(변경 전 239/239). 1280·800·390 캡처 확인. 캐시 `20261122-home-3`.
- 남은 리스크: 커밋·배포 전이다. 그림은 105문장 중 10문장뿐이라 다른 날에는 단어 썸네일이 많이 나온다. 실제 휴대폰은 확인하지 않았다. 뉴스 기사·사진의 저작권 문제(앞 대화에서 안내)는 그대로다.

## 2026-11-22 — Large: 초대받은 사람만 쓰는 잠금

- 요청: 나와 내가 공유한 몇 명만 쓸 수 있게 환경을 다시 설정한다.
- 조사: wrangler 로그인에는 Cloudflare Access 권한이 없어 Pages Functions 초대 코드 방식을 골랐다. GitHub 저장소는 비공개다. 배포 목록 25개의 옛 해시 주소가 모두 공개 상태였다.
- 수행: `functions/_middleware.js`(사람별 코드, 서명 쿠키 180일, 설정이 없으면 모두 차단, 잠긴 기기의 저장본 정리), `tools/access/invites.mjs`, `tools/qa/access-flow.mjs`, 되살리기 열쇠 전송, GitHub Actions 조건, 문서. 초대 4개(me, friend1~3)를 만들고 비밀값 `ECHO_INVITES`·`ECHO_SESSION_KEY`를 올렸다.
- 실패와 복구: 첫 검사에서 `/icons/..%2fapp.js`로 잠금을 지나가는 구멍을 찾아 정확한 파일 이름만 열게 고쳤다. 잠금 화면 CSP가 시험용 서비스 워커 등록을 막아, 잠금 화면이 저장본을 직접 지우게 했다. 되살리기의 process.exit가 Windows에서 assertion을 내어 예외로 바꿨다.
- 배포: 운영 코드 625956a에 잠금만 더해 https://06820165.echo-english-db6.pages.dev 로 배포했다(승인 전인 홈 화면 변경은 제외).
- 검증: 로컬·운영 access-flow 46/46, 브라우저(1280·390) 초대 링크 입장·레슨 시작·틀린 코드·저장본 정리(학습 기록 유지), 운영 AI 주소 정상, 열쇠를 쓴 되살리기 13/13.
- 남은 리스크: 옛 배포 24개는 아직 열려 있다(삭제 또는 access policy 필요, 사용자 결정 대기). Fail closed 설정은 대시보드에서 확인해야 한다. 잠금 코드는 아직 커밋하지 않았다. 실제 휴대폰은 확인하지 않았다.

## 2026-11-22 — Large: 4자리 초대 코드, 그림 나머지, 배포, 옛 배포 삭제

- 요청: 옛 배포 삭제·커밋과 배포·그림 95장을 모두 적용하고, 초대 코드를 4자리처럼 간단하게 바꾼다.
- 코드: 글자·숫자 4자리로 다시 발급했다. D1 `echo-access`를 만들고 시도 제한(주소당 한 시간 5번, 전체 하루 30번, 횟수를 먼저 올리고 확인)을 넣었다. 로컬에서 동시에 40번 시도하면 5번만 확인되고 35번은 막혔다.
- 그림: 105문장 중 103장. 어색한 4장을 지우고 다시 만들다가 Workers AI 하루 무료 한도를 다 써서 `Turn it down a little.`, `Hold on a second.` 2장은 없다(단어 썸네일). 장당 52뉴런으로 계산한 예상이 틀렸고 실제 사용량이 더 컸다.
- 영향과 조치: 한도는 09:00(한국 시간)에 풀려 2026-11-23 08:00 뉴스 작업은 번역·요약을 못 만들 수 있다. 번역·요약이 빈 기사는 공개하지 않게 `publish-catalog.mjs`를 고쳤다(사본으로 12개 공개·1개 대기 확인, 현재 13개는 그대로).
- 검증: nav-flow 64/64, news-daily-flow 24/24, tts-flow 24/24, smoke 4/4, session-flow 239/239, access-flow 로컬 47/47·운영 45/45. 운영 1280·390에서 홈 합치기와 Level 1~3 그림 카드 3/3 확인. GitHub 검사 성공.
- 배포: 커밋 08cb46c → https://b0e54437.echo-english-db6.pages.dev (main 푸시).
- 삭제: 잠금 없는 옛 배포 24개(승인). 06820165(잠금 있음)는 남겼다. 지운 뒤 목록 한도(25개)에 가려졌던 옛 배포 10개(1734c762, e80c3a8c, 55631431, 8e6e4d59, 2b8cdde2, e6f271d0, bc4ad821, beb20615, a55acb6d, 2eca2fa7)가 더 나왔다. 승인한 수에 없어 지우지 않았다. 표본 2개는 잠금이 없고 매일 만든 뉴스 콘텐츠는 없다.
- 남은 리스크: 위 10개 배포 공개, Fail closed 설정 확인, 그림 2장, 실제 휴대폰 미확인.

## 2026-11-22 — Medium: 남은 옛 배포 삭제, 후속 작업 예약

- 요청: 더 오래된 옛 배포 10개를 지운다. 남은 그림과 뉴스 재실행은 가능한 시간이 되면 자동으로 진행한다.
- 삭제: 승인된 10개를 지웠다(누적 34개). 남은 배포는 잠금 있는 b0e54437(운영)·06820165뿐이고 둘 다 401, 지운 주소는 404다.
- 예약: 작업 `Echo 후속 작업 1회`(2026-11-23 09:10부터 1시간마다, 최대 12번, 놓치면 켜진 뒤 실행, 창 없음). `tools/news/logs/followup.ps1`(git 제외)이 08:00 작업을 기다린 뒤 그림 → 그림 폴더만 로컬 커밋 → `run-daily.ps1`(뉴스·배포) → 잠금 확인을 하고, 모두 끝나면 예약을 스스로 지운다. 로그 `tools/news/logs/followup.log`. 09:00 전 시험 실행은 아무 일도 하지 않고 종료 코드 0.
- 정정: 앞 기록의 "105문장 중 103장, 2장 없음"은 틀렸다. 실제는 102장이고 `Turn it down a little.`, `Hold on a second.`, `Clear it up before Friday.` 3장이 없다(목록 파일 수를 잘못 셌다).
- 남은 리스크: 자동으로 만든 그림 3장은 사람이 보지 않고 올라간다. 추적 파일에 다른 미커밋 변경이 있으면 배포를 건너뛰고 다시 시도한다. PC가 꺼져 있거나 로그아웃이면 다음 로그인 뒤 실행된다. Fail closed 설정 확인 필요.

## 2026-11-27 — Medium · 앱 이름을 듣고 한마디로 변경

- 목표는 사용자 화면에 `듣고 한마디`를 표시하고 개발 프로젝트에는 `ListenAndSay`를 쓰는 것이다.
- 브라우저 탭, 앱 상단, 초대 화면, 자체 제작 레슨 안내, iOS 홈 화면 제목, 설치 매니페스트에 새 앱 이름을 적용했다. 파비콘과 설치 아이콘에는 한글 `듣`을 사용했다.
- README, 개발·배포 문서, 로컬 실행기와 서버의 프로젝트 표기를 `ListenAndSay`로 맞췄다. 기존 초대 링크와 저장된 학습 데이터에 호환되도록 앱 셸 캐시 버전만 `20261127-brand-1`로 갱신했다.
- 첫 화면 검사에서 320px와 390px의 새 이름이 두 줄로 표시됐다. 상단 이름의 줄바꿈을 막고 재검사해 두 화면과 1280px에서 한 줄 표시를 확인했다.
- 검증은 제목·헤더·설치 정보·아이콘·서비스 워커 캐시, 로컬 초대 화면 401 응답과 로컬 서버 진입, `node tools/qa/smoke.mjs` 4/4, `node tools/qa/news-flow.mjs` 78/78, JavaScript·Python·SVG 문법과 `git diff --check`를 포함했다.
- 남은 사항은 운영 배포와 기존 설치 바로가기의 실제 기기 갱신 확인이다. 미커밋 변경이 있는 동안 예약 작업의 배포 단계는 보류된다.

## 2026-11-27 — Large · 운영 이름과 공유 링크

- 목표는 `ListenAndSay` 이름의 공유 주소를 열고 기존 주소의 초대 로그인과 학습 기록을 이어 쓰는 것이다. Cloudflare Pages 기본 주소의 이름 변경 제한을 확인해 새 공유 주소를 기존 앱으로 연결하기로 했다.
- 앱 이름은 `fdf1bef`를 운영에 배포했다. `npx.cmd --yes wrangler@4.166.0 pages deploy pages-dist --project-name echo-english --branch main` 실행 결과는 `https://6ecf8372.echo-english-db6.pages.dev`다.
- PowerShell의 직접 스크립트 실행은 정책에서 막혔다. 저장소에 안내된 `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\build-pages.ps1`로 빌드했다. 배포 전에 기사 31개의 번역·요약·썸네일과 Kokoro Heart 음성 6,348개의 존재를 확인했다.
- 운영 제목, 초대 화면, 설치 이름과 아이콘, 서비스 워커 버전과 공개 목록 31개를 확인했다. 운영 `tools/qa/access-flow.mjs`는 45/45 통과했다.
- 공유 프로젝트 `listenandsay`의 최초 생성 명령은 Workers로 위임되면서 정적 진입점 오류로 실패했다. Wrangler의 `pages project create listenandsay --production-branch main --force`로 Pages 프로젝트를 만든 뒤 정적 파일 두 개를 배포했다. 공유 주소는 `https://listenandsay.pages.dev/`, 배포 기록은 `https://6bbbca51.listenandsay.pages.dev`다.
- 새 주소가 302로 기존 운영 주소의 `듣고 한마디` 초대 화면에 도달하고 401로 보호되는 것을 확인했다. Chrome으로 링크 조각이 전달되는 것도 확인했다.
- 초대 도구와 PC에 저장된 초대 링크 4개를 새 공유 주소로 갱신했다. `git check-ignore --quiet`에 두 파일을 함께 넘긴 첫 검사가 실패해 파일별로 다시 확인했다. 코드 원문이나 쿠키 없이 공개 공유 주소를 전달한다.
- 남은 확인 사항은 실제 기기에 이미 설치된 바로가기의 이름 갱신이다. 공유 링크에서 이동한 후에는 앱 운영 주소가 주소창에 표시된다.

## 2026-11-27 — Large · 자체 제작 뉴스 레슨 삭제, 일상 회화 그림·뉴스 보완 자동화

- 요청: 홈의 사진 없는 "S·A" 카드(자체 제작 레슨)를 정리한다. 뉴스는 News in Levels 기사 사진·요약만 쓰고, AI 그림은 일상 회화에만 만든다. 매일 자동으로 반복되게 문서에 남기고, 옛 데이터의 빠진 부분도 채운다.
- 실패한 첫 접근: 요청을 "자체 제작 카드에 그림 넣기"로 이해하고 뉴스 레슨 8개에 AI 그림·요약을 만들었다. 사용자가 뉴스는 기사 사진, 그림은 일상 회화만이라고 정정해 그림 8장(시험 생성 포함)과 코드 변경을 모두 되돌렸다.
- 삭제: `app.js`의 `ECHO_NEWS_LESSONS`(레슨 7개), `echoLessonFromRow`, `ORIGINAL_LESSON_LABEL`, 자체 제작 안내(`#echoSourceNote`). 앱에 든 기사 1개(`bundled:biodegradable-tampons`)는 매일 기사 목록을 못 받을 때만 보이는 비상용으로 남겼다. 지운 레슨이 저장된 사용자는 가장 최근 기사(목록이 없으면 비상용 기사)로 열린다. 캐시 `20261127-news-only-1`.
- 음성: `collect-texts.mjs`에서 지운 레슨을 뺐다. 다시 모으고 생성해 내장 음성이 1,748개에서 756개가 됐다(지운 레슨 전용 992개 삭제). 남은 레슨의 긴 문장 중 빠진 것은 0개.
- 발견과 조치: 뉴스 음성은 내장 음성에 있는 텍스트를 건너뛰므로(`SKIP_MANIFEST`), 지운 레슨과 겹치던 뉴스 묶음 음성이 비었다(`news-daily-flow` groups missing 2). main의 뉴스 콘텐츠에 뉴스 음성 생성 단계를 직접 돌려 208개를 새로 만들었고 24/24로 돌아왔다. 매일 작업 3단계가 같은 일을 하므로 합친 뒤 첫 실행에서도 배포 전에 채워진다.
- 일상 회화 그림: 그림이 없던 3장(`Turn it down a little.`, `Hold on a second.`, `Clear it up before Friday.`)을 만들어 105문장 모두 그림이 있다. `tools/art/collect-daily-sentences.mjs`(새 파일)가 앱의 일상 회화 전체 문장을 모으고, `generate-daily-art.mjs`는 사람이 쓴 장면이 없는 새 문장에 자동 장면을 만들고 앱에서 빠진 문장의 그림을 지운다. 자동 장면은 시험 문장 1개로 확인한 뒤 지웠다(정리 기능도 확인). `LIMIT=0`이 40으로 바뀌던 문제(`||`)를 `??`로 고쳤다.
- 매일 작업(`run-daily.ps1`): 뉴스 공개 뒤 그림 단계(문장 모으기 → 하루 20장까지 그리기 → `images/daily`만 로컬 커밋)를 넣었다. 실패해도 뉴스 배포는 계속한다. PowerShell 구문 검사 0건. 전체 실행은 하지 않았다(오늘 AI 한도·운영 배포 때문).
- 뉴스 보완(`update-news.mjs`): 옛 기사의 빠진 썸네일을 목록 사진으로 다시 받고, 번역·핵심 표현·뜻의 빈 칸만 채운다(이미 채운 칸은 그대로). 핵심 표현 보완은 기사마다 3번까지만(`fillTries`). main의 공개 기사 37개는 썸네일·요약·번역이 모두 있고, 14개 기사의 21문장만 핵심 표현·뜻이 비어 있어 다음 실행부터 채운다.
- 문서: `AGENTS.md` 4-1절, `DEPLOYMENT.md` "매일 일상 회화 그림" 절과 뉴스 보완 설명.
- 검사(정적 서버 :8765): 뉴스 목록 없는 조건에서 news-flow 48/48(다시 씀), session-flow 239/239, tts-flow 24/24, smoke 4/4, dictation-flow 8/8, profile-flow 42/42, review-flow 71/73(속도 1.0 고정 이전부터의 실패 2건). main 뉴스 콘텐츠를 연결한 조건에서 news-daily-flow 24/24, nav-flow 64/64, smoke 4/4. `node --check`, `git diff --check` 통과. 검사 기준을 바꾼 곳: news-daily-flow(내장 레슨 0개), nav-flow(카드 수·더 보기), session-flow(목록 1개 이상), tts-flow(내장 음성 500개 초과).
- 남은 리스크: 이 브랜치를 main에 합치기 전에는 매일 작업에 반영되지 않는다. 합치면 다음 08:00 실행이 음성 보완 → 그림 → 배포를 한 번에 한다. 자동 장면 그림은 사람이 보지 않고 올라간다. 그림 단계의 자동 커밋은 실제 매일 실행에서 아직 확인하지 않았다. 비상용 기사 카드 제목(`Starter English · ...`)과 레슨 제목(`Biodegradable tampons`)이 다른 것은 예전부터 그대로다.

## 2026-11-27 — Medium · main 합치기, 홈 학습 지표(연속 일수·누적)

- 합치기: 사용자 승인으로 `6b85539`(자체 제작 레슨 삭제·매일 자동화)를 main 작업 폴더에 fast-forward로 합쳤다. 푸시는 하지 않았다(GitHub Actions 배포 대신 다음 08:00 매일 작업이 음성 보완 → 그림 → 배포를 한다).
- 질문: 홈 왼쪽 위 카드의 빈 칸. 데스크톱에서 인사·연속 학습 카드가 옆 복습 카드 높이만큼 늘어나고 `align-content: space-between`으로 위아래가 벌어져 생긴 빈 공간이었다(넣을 내용이 정해진 자리가 아님).
- 결정: 사용자가 세 안 중 "연속 일수 크게 + 누적 3개"를 골랐다.
- 수행: 연속 학습 칸 위에 불꽃 아이콘과 "N일 연속", 상태 문구(오늘 완료 / 오늘 한 문장이면 N+1일 / 시작), 누적 3개(총 학습일·누적 문장·말하기)를 넣었다. 오늘 학습하면 불꽃이 켜진다. 주간 줄의 요약은 "이번 주 x/5일"만 남겨 중복을 없앴다. 모바일은 기존 연속 학습 자리(주제 아래)에 함께 나온다.
- 데이터: `echoStudyStats:<프로필>`(기기 브라우저 저장)에 끝낸 문장 수(`completeSessionSentence`)와 녹음 완료 횟수(세션 녹음 `onstop`, 빈 녹음 제외)를 센다. 총 학습일은 기존 활동 기록의 날짜 수. 지표를 처음 쓰는 기기는 레슨별 진도에 남은 끝낸 문장 수로 시작하고, 말하기는 기록이 없어 0부터다. 캐시 `20261127-stats-1`.
- 검증: 1280px 캡처(빈 칸이 채워짐)와 Orca 탭 모바일 폭 캡처. 직접 확인한 상태: 처음(0일·0·0·0), 진도 4문장 기기(누적 4개), 말하기·문장 1회 뒤(1일 연속·5개·1번·불꽃 켜짐), 어제만 학습(1일 연속, "오늘 한 문장이면 2일 연속"), 오류 0. session-flow 239/239(연속 문구 검사를 새 표시로 갱신), review-flow 71/73(이전부터의 2건), news-flow 48/48, tts-flow 24/24, dictation-flow 8/8, profile-flow 42/42, smoke 4/4, 기사 콘텐츠 연결 시 nav-flow 64/64·news-daily-flow 24/24.
- 남은 리스크: 기록이 기기별 브라우저에만 있어 휴대폰과 PC의 숫자가 다르다(계정 동기화 없음). 데스크톱에서 복습 항목이 2개뿐이면 오른쪽 복습 카드 안에 빈 공간이 생긴다. 실제 휴대폰 확인과 배포 뒤 운영 access-flow는 다음 매일 배포 뒤에 해야 한다.

## 2026-11-27 — Small · 푸시, 지난 배포 정리

- 푸시: `git push origin main`(6049cb0..3a05c94). GitHub Actions 검사·배포는 시작되지 않았다. 원인은 코드가 아니라 GitHub 계정 결제("recent account payments have failed or your spending limit needs to be increased")이고, 2026-11-26 푸시(45857001182)부터 같다. 운영 반영은 다음 08:00 매일 작업이 한다(HEAD가 바뀌어 빌드·배포함).
- 초대 코드 안내: 사용자 요청으로 `tools/access/초대링크.local.txt`를 메모장으로 열어 보여 줬다(코드 원문은 대화에 출력하지 않음).
- 배포 정리: 사용자에게 대상을 확인받고(초대 코드는 유지) echo-english의 지난 배포 16개를 지웠다: 6ecf8372, 0bd84299, 3e63c5c0, 49bceece, 834f2415, 33104e4f, 55395ed2, 950de867, 26498f63, 62ab9027, ea179af2, 993fbb99, 48958289, cd0ab25e, b0e54437, 06820165. 남은 배포는 운영 6131fba9 하나. 공유 프로젝트 listenandsay는 배포가 6bbbca51 하나뿐이라 그대로 뒀다.
- 확인: 지운 주소 404, 운영 기본 주소·6131fba9 401(잠금), 공유 주소 302, 운영 `GATE_URL=https://echo-english-db6.pages.dev node tools/qa/access-flow.mjs` 45/45.
- 남은 리스크: GitHub 결제를 고치기 전까지 푸시로는 배포·검사가 돌지 않는다. 매일 배포가 새 배포를 계속 쌓으므로 가끔 정리가 필요하다.

## 2026-11-27 — Medium · 레슨 고르기 창 정리(종류별로만, 날짜별 미리보기)

- 요청: 홈에서 일상 회화를 보다가 "카테고리·날짜로 찾기"를 누르면 뉴스 원문 탭까지 나와 맥락이 맞지 않는다. 일상 회화·기본동사·듣기 속도 탭은 눌러도 아래 카드 1개만 바뀌어 의도를 알 수 없으니, 필요 없으면 없애고 날짜별 주제를 미리 보여 준다.
- 원인: 레슨 시트는 홈 탭이 아니라 마지막 학습 종류(`currentContentMode`)로 열렸고, 일상 회화 세 탭은 같은 날짜의 팩 3개 중 하나만 목록에 거르는 필터였다.
- 수행:
  - 시트 안의 "일상 회화 | 뉴스 원문" 전환(`#sheetModeSeg`)을 없앴다. 홈에서 열면 홈 탭의 종류·레벨로 맞춘 뒤 연다(`openLessonSheet`). 레슨 화면에서 열면 지금 레슨 종류를 따른다. 제목은 "뉴스 고르기" / "날짜별 일상 회화", 홈 링크는 "카테고리별로 찾기" / "날짜별로 찾기".
  - 일상 회화 세 탭(`#dailyCategoryTabs`)과 날짜 버튼 칸(`#dailyDateList`), 팩 목록(`#dailyPackGrid`)을 없애고 `#dailyDayList`로 바꿨다. 날짜마다 일상 회화·기본동사·듣기 속도 카드 3개를 그림(없으면 핵심 표현)·핵심 표현 3개·문장 수로 보여 준다. 7일씩, "이전 날짜 더 보기"로 30일까지. 다른 날짜는 앱에서 날짜로 계산한 팩으로 미리 보여 준다(네트워크 없음). 카드를 누르면 그 날짜·주제로 바꾸고 홈으로 돌아간다(뉴스 목록과 같은 방식).
  - 팩 선택에서 카테고리 필터를 뺐다(`applySelectedDailyPacks`, `loadCatalog`의 일상 회화). 학습 종류가 바뀌면 홈 탭도 맞춘다(`homeSyncedMode`). 쓰지 않는 상태 문구는 숨겼다. 캐시 `20261127-sheet-1`.
- 실패와 복구: 수정 스크립트(`String.replace`)가 바꿀 문자열 속 `$$`를 `$`로 바꿔 `$$(...)` 두 곳이 `$(...)`가 됐다(홈 렌더 오류 8건). 두 줄을 바로잡고, 이후 수정은 split/join으로 했다. 이전 작업의 수정 스크립트들도 확인했고, 바꿀 문자열에 `$$`가 없어 영향이 없었다. Bash heredoc이 깨져 스크립트를 파일로 만들어 실행했다.
- 검증: 1280·390 캡처(일상 회화 시트, 뉴스 시트), 오류 0. session-flow 237/237(옛 세 탭·날짜 버튼 검사를 미리보기 선택·어제 날짜 적용 검사로 바꿈), smoke 4/4, news-flow 48/48, tts-flow 24/24, dictation-flow 8/8, profile-flow 42/42, review-flow 71/73(이전부터의 2건). 기사 콘텐츠 연결 시 nav-flow 64/64, news-daily-flow 24/24, smoke 4/4. layout-check·states는 새 열기 방식으로 고쳤고 실행하지 않았다.
- 남은 리스크: 뉴스 레슨을 하던 중 홈 탭을 일상 회화로 바꾸고 "날짜별로 찾기"를 열면 학습 종류가 일상 회화로 바뀐다(닫아도 유지). 진도는 레슨별로 남는다. 실제 휴대폰은 확인하지 않았다.

## 2026-11-30 — Medium · 약어 발음 통일(COP31), 블루투스·카플레이 앞부분 잘림

- 요청: 원문은 COP31을 "씨오피 써리원"으로 읽는데 레슨의 묶음 소리는 "캅 31"이라 어느 쪽이 맞는지 알기 어렵다. 아이폰(카플레이 연결 때 확인)에서 쉬었다가 재생하면 앞 몇 단어가 안 들리고, 연달아 누르면 괜찮다. 2일 안에 반영.
- 원인 1: Kokoro의 발음 변환기(espeak)가 대문자 약어를 문맥에 따라 다르게 읽는다. 문장 중간(`It is called COP31.`)은 글자 단위(sˌiːˌoʊpˈiː)지만, 단독·문장 맨 앞(`COP31`, `COP31, the United…`)은 단어 cop(kˈɑːp)이다. 그래서 같은 화면의 문장과 묶음 소리가 달랐다.
- 수정 1: 음성을 만들 때만 2~4글자 대문자 약어를 글자 단위로 푼다(`COP31` → `C-O-P 31`, `TVs` → `T-V's`). 단어처럼 읽는 약어(NATO·NASA·NICU 등)와 5글자 이상 이름(NATUNAKIDS·MIHAD)은 그대로 둔다. `generate-kokoro.mjs`·`app.js`(예비 브라우저 음성)에 같은 `spokenText`를 쓴다. 이렇게 만든 파일은 형식에 `+spell1`을 붙여 해당 파일만 다시 만든다. 뉴스 음성 144개를 다시 만들었고 내장 음성은 해당 없음. 발음 기호로 모든 문맥이 같아진 것을 확인했고, Workers AI whisper가 새 음성을 `COP31.`, `COP31 Climate Talks`로 받아 적었다.
- 원인 2: 블루투스·카플레이는 소리가 없으면 출력이 잠들고, 깨어나는 동안의 앞부분이 버려진다. 음성 파일은 앞 무음을 잘라 둬서 더 드러난다.
- 수정 2: 2.5초 넘게 조용했다가 재생할 때만 같은 재생기로 0.8초 무음(앱 안 data URI 3.6KB)을 먼저 틀고 이어서 음성을 재생한다. 같은 재생기를 써야 아이폰이 두 번째 재생을 막지 않는다. 재생 중·연달아 누르면 바로 재생한다. 무음 중 멈추면 음성은 나오지 않는다. 끝 알림이 안 와도 1.5초 뒤 재생한다.
- 실패와 복구: 첫 뉴스 음성 생성은 PC 여유 메모리 1.3GB에서 onnxruntime "bad allocation"으로 멈췄고, 다시 실행해 끝냈다. 정적 서버의 뉴스 검사가 썸네일 응답을 읽지 않아 Node가 멈춰, 검사에서 응답을 끝까지 읽게 했다.
- 검증: tts-flow 26/26(무음 깨우기 새 항목: 쉰 뒤 1회, 연달아 0회, 재생 중 0회, 무음 중 멈추면 음성 없음), nav-flow 64/64, news-daily-flow 24/24, session-flow 237/237(뉴스 없는 조건), smoke 4/4.
- 배포: 커밋 뒤 2026-11-30 08:00 매일 작업이 빌드·배포한다.
- 남은 리스크: 실제 아이폰·카플레이에서 듣지 못했다. 0.8초로 부족하면 늘려야 한다. 브라우저 예비 음성(미리 만든 음성이 없는 문장)과 내 녹음 재생에는 무음 깨우기가 없다. 무음 깨우기 때문에 쉬었다 누르면 0.8초 늦게 들린다.
## 2026-12-02 — Medium · 말해서 적기(Whisper), 캐시 버전 누락 수정

- 요청: 아이폰 키보드의 마이크로 받아쓰면 영어 인식률이 낮다(`COP31` → `P31`). 인식률 좋은 받아쓰기를 무료로만 쓰게 넣는다.
- 원인: 아이폰 키보드 받아쓰기는 켜져 있는 키보드 언어(한국어)로 알아듣는다. 앱에서는 바꿀 수 없어서 앱 안에 영어 전용 받아쓰기를 넣었다.
- 수행: 듣기 단계 "들린 대로 적기" 옆에 "🎤 말해서 적기" 버튼(`toggleTypedDictation`). 누르면 녹음(32kbps, 최대 30초), 다시 누르면 `/api/transcribe`로 보내 받아 적은 글을 적은 글 뒤에 붙인다. 단계·화면 이동과 다른 앱 전환 때 녹음을 끄고 보내지 않는다(`cancelTypedDictation`, 마이크 규칙). 서버는 Whisper(language en, vad_filter, 기사 제목만 힌트), 하루 100번 상한, 무료 한도 소진 오류는 429로 알린다.
- 발견한 실수: 2026-11-30 수정 때 캐시 버전(`?v=`)을 올리지 않아, 이미 쓰던 휴대폰에는 앞부분 잘림 수정이 담긴 새 app.js가 가지 않았을 수 있다(음성 파일은 새로 받음). 이번에 `20261202-dictate-1`로 올렸고 AGENTS.md 7절에 규칙을 적었다.
- 실제 시험(로컬 `wrangler pages dev`, 원격 Workers AI): Kokoro 음성을 아이폰 형식(m4a/aac)·크롬 형식(webm/opus)으로 바꿔 보냈다. "The United Nations COP31 climate talks in Turkey failed to …", "It is called COP31", "Could you give me a second?"를 모두 정확히 받아 적었다. 잠금 없이 401, 녹음 아닌 본문 415, 하루 상한 초과 429 확인.
- 검증: 새 dictate-flow 16/16, tts-flow 26/26, nav-flow 64/64, news-daily-flow 24/24, smoke 4/4, session-flow 237/237(뉴스 없는 조건), access-flow 45/45(로컬). 390px 캡처 확인.
- 남은 리스크: 실제 사람 목소리·아이폰에서는 시험하지 못했다(합성 음성으로만 시험). 홈 화면 앱(PWA)에서 마이크 허락이 다시 뜰 수 있다. 받아쓰기 연습 도구(#dictationView)에는 아직 넣지 않았다.

## 2026-12-02 — Small · 복습에서 짧은 기능어 빼기

- 요청: 홈의 오늘 복습에 `a`, `in` 같은 단어가 올라온다. 사용자가 "빼기"를 골랐다. 연속 학습·복습 배치(아래 탭/맨 위 요약/복습만 위로)는 아직 답을 받지 못했다.
- 수행: `REVIEW_SKIP_WORDS`(관사·전치사·대명사·be/조동사 등)를 복습 단어로 저장하지 않고(`addReviewItems`), 이미 저장된 것도 오늘 복습·다음 복습일에서 뺀다. 덩어리(chunk)는 그대로. 확인 단계의 "듣기에서 놓친 단어" 표시는 그대로. 캐시 버전 `20261202-review-1`.
- 검증: 브라우저에서 기존 a·in 숨김, 새 `The` 저장 안 됨, `climate`·덩어리 `in the` 유지 확인. tts-flow 26/26, nav-flow 64/64, smoke 4/4, dictate-flow 16/16. review-flow 66/73은 변경 전 코드에서도 같은 7개가 실패한다(실패 목록 동일, 이번 변경과 무관, 미조사).
- 남은 리스크: review-flow 기존 실패 7개 원인 미조사.

## 2026-12-02 — Medium · 휴대폰 홈 아래 탭(학습·내 기록)과 위쪽 요약 버튼 (혼합 B)

- 요청: 휴대폰에서 연속 학습·오늘 복습이 주제 카드 맨 아래에 있어 안 쓰게 된다. 1안(아래 탭 3개)·2안(맨 위 요약 줄)·혼합 A·B 예시 화면을 실제 앱에 입혀 보여 드렸고, 사용자가 혼합 B를 골랐다.
- 수행(휴대폰·터치 화면만, 데스크톱은 그대로):
  - 아래 탭 `#homeTabbar`: [학습] [내 기록]. 내 기록 탭에 오늘 복습 개수 배지(`#tabBadge`). 레슨·복습 화면에서는 숨긴다.
  - 학습 탭: 인사 아래 요약 버튼 두 개(`.home-quick`). "N일 연속"은 내 기록으로, "복습 N개 →"는 복습을 바로 시작(없으면 "오늘 복습 끝" → 내 기록).
  - 내 기록 탭: 제목 → 오늘 복습(없으면 안내 문구 `#recordsEmpty`) → 연속 학습·누적 지표·이번 주 → 단어장.
  - 휴대폰 뒤로 가기: 내 기록 → 학습(앱에서 나가지 않음). 탭을 바꾸면 위로 올리고 제목에 포커스.
  - 화면 상태는 `<body data-home-screen>`. 처음에 `data-home-tab`으로 했다가 탭 버튼 속성과 이름이 겹쳐 검사가 body를 집어서 바꿨다.
- 함께 고친 것: 직전 배포(기능어 빼기) 때 session-flow를 돌리지 않아, 복습 저장 개수 기대값 2개 항목이 기능어까지 세고 있었다. 기대값을 새 규칙(`isReviewSkipWord`)에 맞췄다(앱 동작 문제 아님).
- 검증: nav-flow 67/67(새: 내 기록 탭 표시·포커스·현재 탭, 뒤로 가기, 🔥 버튼, 학습 탭 복귀), session-flow 237/237, tts-flow 26/26, news-daily-flow 24/24, smoke 4/4, dictate-flow 16/16, review-flow 66/73(기존 실패 7개 그대로). 390 캡처(학습·내 기록·복습 없음)와 1280 캡처(변화 없음). 캐시 `20261202-tabs-1`.
- 남은 리스크: 실제 휴대폰(특히 아이폰 홈 화면 앱의 아래 여백)은 확인하지 못했다. review-flow 기존 실패 7개 원인 미조사.

## 2026-12-02 — Small · 아이폰 검수 반영 4건

- 요청: 실제 아이폰 화면 검수 결과 4건을 모두 고친다. 친구에게 줄 초대 코드 하나.
- 수정:
  1. 프로필 글자: 이름 앞 두 글자(남성준 → "남성")가 성별처럼 읽혀 `avatarInitials`로 바꿨다. 한글 3~4글자는 성을 뺀 뒤 두 글자(성준·민수), 2글자는 그대로, 영문은 단어 첫 글자(JS).
  2. 휴대폰 이어서 하기 카드: 사진을 화면 너비(2:1)에서 왼쪽 84px 정사각 썸네일로 줄이고 요약을 두 줄로 제한했다. 390px에서 카드 높이 214px, "오늘은 어떤 주제로" 제목이 첫 화면 448px 위치.
  3. 설정 버튼: 아이폰이 컬러 이모지로 그리던 `⚙`를 선 아이콘(Feather settings, MIT)으로 교체(홈·레슨 두 곳).
  4. 내 기록 탭: 앱 이름 아래 "오늘도 한 레슨"을 숨겨 제목이 겹쳐 보이지 않게 했다.
- 검사: profile-flow 19번 기대값을 새 규칙(테스터 → 스터)으로 바꿨다. profile-flow는 뉴스 없는 조건에서 42/42(뉴스 있는 조건에서는 원래 실패하는 검사라 조건을 맞춰 다시 돌림). nav-flow 67/67, session-flow 237/237, tts-flow 26/26, news-daily-flow 24/24, smoke 4/4, dictate-flow 16/16. 390 캡처(학습·내 기록·레슨). 캐시 `20261202-polish-1`.
- 초대: 사용자 요청으로 friend1 공유 링크(공유 주소 listenandsay.pages.dev)를 대화에서 안내했다.
- 남은 리스크: 실제 아이폰에서 다시 보지 못했다.

## 2026-12-03 — Small · 친구용 초대 1개 추가

- 공유 주소 `https://listenandsay.pages.dev/`의 연결을 확인하고 `node tools/access/invites.mjs add friend4`로 친구용 초대 1개를 추가했다. 코드와 전용 링크는 Git에서 제외하는 로컬 초대 링크 파일의 `friend4` 항목에 있다.
- 배포 전 `/index.html`이 308로 루트에 연결돼 비교가 멈췄다. 운영 `/`를 조회해 로컬 배포본과 앱 파일, 설치 정보, 음성 목록, 일상 회화 그림과 기사 44개 목록이 일치하는 것을 확인했다.
- Wrangler 4.166.0의 `pages secret put ECHO_INVITES --project-name echo-english --env production`에 기존 코드와 새 코드의 해시를 표준 입력으로 전달했다. 운영 소스 `2d6223f`의 배포본을 `pages deploy pages-dist --project-name echo-english --branch main`으로 재배포했다. 배포 기록은 `https://d11df87a.echo-english-db6.pages.dev`다.
- 운영 `tools/qa/access-flow.mjs` 46/46. 새 초대와 기존 초대 4개로 입장을 확인했다. 공유 주소에서 초대 화면으로 연결되고 기사 목록이 배포 전과 같은 것을 확인했다.

## 2026-12-03 — Medium · 말하기 단계의 음성 인식 누락

- 원인 재현. 말하기 단계는 녹음과 별도로 브라우저 음성 인식을 시작했다. 오류를 화면에 표시하지 않고 녹음 종료 500ms 뒤에 결과를 한 번 확인했다. 결과를 1.3초 지연시켰더니 녹음과 인식 값이 모두 있었는데도 사용자 화면에 실패가 표시됐다.
- 수정. 말하기 녹음이 끝나면 마이크를 놓고 녹음 파일을 기존 영어 Whisper 엔드포인트로 한 번 전달한다. 받아쓰기와 하루 무료 100회를 공유하고 기사 제목만 힌트로 쓴다. 늦게 도착한 결과를 표시하고 앱이나 단계 이동 때 진행 중인 말하기 인식은 취소한다. 연결 오류, 말소리 미검출, 한도 소진 때도 녹음은 다시 들을 수 있다.
- 재검증. 다른 앱과 연습 도구로 이동하면 마이크를 끄고 중단된 녹음을 전송하지 않는다. 앱을 벗어난 말하기 녹음은 그때까지 녹음한 부분을 들을 수 있다. 느린 마이크 허락이 뒤늦게 도착해도 새 녹음 스트림을 건드리지 않는다.
- 검사. `dictate-flow` 28/28, `session-flow` 237/237, `nav-flow` 67/67, `tts-flow` 26/26, `news-daily-flow` 24/24, `smoke` 4/4. 사진 속 문장의 합성 음성을 MP4·WebM으로 인코딩해 운영 Whisper로 보냈고 두 파일에서 문장을 정확히 받아 적었다.
- 캐시 `20261203-speaking-1`. 실제 아이폰 마이크로 녹음하는 검증은 남아 있다.
- 운영 배포 `2021860` → `https://32e431ac.echo-english-db6.pages.dev` (`npx.cmd --yes wrangler@4.166.0 pages deploy pages-dist --project-name echo-english --branch main`). 운영 `access-flow` 46/46. 390px 크롬에서 사진 속 레슨 2번째 문장을 Kokoro 음성으로 녹음하고, 마이크를 놓은 뒤 인식 요청 한 번으로 문장이 표시되고 내 녹음을 들을 수 있는 것을 확인했다.

## 2026-12-17 — Medium · iPhone 말해서 적기 권한 요청 (1/3 조사 완료)

- 목표와 순서. 마이크 요청 경로·iOS 정책 확인 → 중복 요청 방지·안내·캐시 변경 → 회귀 검사 및 PR. 시작 시 origin/main 678750e와 동일하고 작업 트리는 깨끗했다. 운영 https://echo-english-db6.pages.dev/ 는 비로그인 401, 공개 manifest는 standalone, 시작 주소는 /?source=pwa였다.
- app.js의 실제 getUserMedia 호출은 한 곳이고 정상적인 첫 탭은 한 번만 요청했다. python -m http.server 18764 --bind 127.0.0.1 및 tools/qa/cdp.mjs에서 응답을 보류하니 듣기 → 말해서 적기 → 다음 → 뒤로 → 다시 탭 시 아직 끝나지 않은 요청이 1개에서 2개가 됐다. 숨김 상태에서 받아쓰기 시작을 막는 검사도 빠져 있었다.
- [Apple iPhone 설명서](https://support.apple.com/ko-kr/guide/iphone/iphb01fc3c85/ios)에서 Safari 페이지 메뉴의 웹사이트 설정과 마이크 허용을 확인했다. [WebKit 327237](https://bugs.webkit.org/show_bug.cgi?id=327237)은 홈 화면 앱을 완전히 종료한 뒤 다시 물으며 Safari의 사이트별 설정이 적용되지 않는다는 공개 제보다. 모든 iOS 버전에서 같은 동작이 보장되진 않는다. iPhone 실기기는 확인하지 못했다.

### 2/3 수정 완료

- 듣기와 말하기가 아직 응답을 받지 못한 getUserMedia 요청만 공유하고 마지막 명시적 녹음 동작이 결과를 처리한다. 취소 후 새 동작이 없으면 늦은 스트림은 폐기한다. 허용·거부 시 대기 상태를 비우며 권한 캐시나 재접속 시 자동 녹음은 없다. 숨김·비학습 화면의 시작을 차단하고 레슨 교체 시 받아쓰기를 취소한다. 받아쓰기 종료와 시간제한 시 즉시 트랙을 해제한다.
- iPhone Safari와 홈 화면 앱의 듣기 입력란 아래에 접이식 안내를 추가하고 거부 시 문맥에 맞는 안내와 직접 입력 방법을 표시한다. 캐시 20261217-mic-1로 index.html과 service-worker.js를 맞췄다.
- node --check app.js, node --check service-worker.js, git diff --check 통과. 같은 CDP 재현에서 재탭 뒤에도 요청 1개, 가상 마이크 녹음 후 종료 클릭 직후 트랙 live → ended를 확인했다. 실제 iOS 요청 창은 모의 검사 범위 밖이다.

### 3/3 회귀 검사 및 PR 준비

- Chrome의 가상 마이크와 CDP로 검사했다. Browser.setPermission에 audioCapture를 쓰면 descriptor 오류가 나고, microphone으로 바꿔도 기존 가상 UI가 거부를 무시했다. cdp.mjs에 자동 허용을 끄는 선택지를 추가해 브라우저 거부 → 명시적 재시도 → 허용 및 새 문서의 기존 허용 사용을 확인했다. 추가 검사에서 설정 창 뒤로 녹음이 지속되는 것을 재현해 설정을 열 때도 중단하도록 고쳤다.
- 서버 실행 후 PowerShell에서 `$env:ECHO_URL='http://127.0.0.1:18764/'`로 `node tools/qa/mic-permission-flow.mjs` 15/15, dictate-flow 28/28, session-flow 237/237, tts-flow 26/26, smoke 4/4 통과. nav-flow는 일일 뉴스가 빠져 기사 선택과 요약이 63/67이었다. 이 PC의 main 작업 폴더에서 생성된 content/news와 audio/tts/af_heart/news만 읽는 임시 로컬 서버(18765)를 연결해 67/67 통과. 임시 서버와 파일은 정리했다.
- 추가로 390px 안내 표시, 시간제한 단축 모의 후 전송 전 트랙 종료, 새 문서에서 권한 철회 반영을 확인했다. iPhone UI는 사용자 에이전트와 standalone 상태 모의에 한정했다. 실기기 Safari와 홈 화면 앱 완전 종료 후 재실행은 미확인이다. SeongJun-Nam/iphone-mic-permission → main PR로만 제출하며 병합·배포하지 않는다.
- 제출 결과. 수정 커밋 `1ccac2e`로 [PR #1](https://github.com/SeongJun-Nam/echo-english/pull/1)을 열었다. `gh pr view 1`에서 OPEN, MERGEABLE, CLEAN이며 확인 시점에 요청된 리뷰·댓글·등록된 PR 검사는 없었다. 기존 워크플로는 main 푸시 또는 수동 실행용이다.

## 2026-12-28 — Large · 학습 고리 개선(복습·말하기·레슨 흐름·홈 오늘 할 일)

- 요청: UI/UX에서 고칠 곳을 진단하고, 가장 효과적인 학습 도구가 되도록 조언한 뒤 허락을 받아 고친다.
- 진단(브랜치 `SeongJun-Nam/ux-learning-improvements`, 시작 시 작업 트리 깨끗, 앱 코드는 main과 같음): 로컬에서 390px로 홈 → 레슨 4단계 → 완료 → 복습을 돌려 봤다.
  1. 7문장 레슨을 "거의 같아요"만 눌러 끝내면 복습 0개·말하기 0번이다. 복습은 선택 사항인 "적기"와 "조금 달라요"로만 채워졌다.
  2. 복습이 소리 듣기 → 보기 → 스스로 평가라서 두 번 누르면 통과한다(영어로 꺼내 말하는 연습 없음).
  3. 말하기 단계에서 "원문 듣기"와 "녹음 시작"이 같은 크기의 보조 버튼이고, 받아 적은 결과가 평가와 이어지지 않는다.
  4. 13문장 레슨은 "다음"만 52번에 문장마다 재생을 따로 누른다. 레슨 전체 진행 표시는 작은 글씨뿐이다.
  5. 소리 단계가 같은 내용을 두 칸으로 보여 주고, 핵심 설명은 모든 문장이 같은 자동 문구다.
  6. 홈에 "오늘 무엇부터"가 없고, 복습이 한 번도 없어도 "오늘 복습 끝"이라고 나온다. 완료 화면의 주 버튼은 "같은 레슨 다시"다.
- 사용자 결정: 네 묶음(① 복습 고리 ② 말하기 단계 ③ 레슨 흐름 ④ 홈 오늘 할 일) 전부 진행. "거의 같아요" 덩어리는 3일 뒤부터 복습에 넣기. 문장 자동 재생은 기본 켜기(설정에서 끌 수 있음).
- TODO: 기준선 검사 → ① → ② → ③ → ④ → 캐시 버전·줄바꿈 검사·전체 회귀 검사. 연습 도구(쉐도잉·받아쓰기·레벨 비교)는 이번에 고치지 않는다.
- 검사 방법: 작업 폴더를 그대로 내보내는 임시 정적 서버(대화 임시 폴더의 `serve.mjs`). 뉴스 없는 조건 18771, main 작업 폴더의 `content/news`·뉴스 음성을 읽기 전용으로 연결한 조건 18770. 긴 검사는 앱 파일 사본을 내보내는 18772·18773에서 돌렸다. 실행: `ECHO_URL=http://127.0.0.1:<포트>/ node tools/qa/<이름>.mjs`.
- 기준선(수정 전): session-flow 237/237, review-flow 71/73(속도 1.0 고정 이전의 기대값 2건), tts-flow 26/26, dictation-flow 8/8, dictate-flow 28/28, profile-flow 42/42, news-flow 48/48, smoke 4/4, mic-permission-flow 15/15, 뉴스 연결 조건 nav-flow 67/67·news-daily-flow 24/24·smoke 4/4.

### ① 복습 고리 (완료)

- 끝낸 문장의 핵심 덩어리를 복습에 넣는다(`completeSessionSentence` → `addReviewItems`). "조금 달라요"는 지금처럼 내일(간격 1), "거의 같아요"는 3일 뒤(간격 3, `origin: "lesson"`, `REVIEW_KEPT_FIRST_DAYS`)이고 이후 7일 → 14일 → 졸업이다. 뜻이 자동 문구뿐인 덩어리는 "거의 같아요"로는 넣지 않는다. 이미 복습에 있는 덩어리를 다시 "거의 같아요"로 끝내면 일정을 그대로 두고, "조금 달라요"로 고르면 내일로 당긴다.
- 레슨 요약에 "잘 따라 한 핵심 덩어리 N개는 3일 뒤부터 복습에 나와요."를 넣었다(`keptChunks`, 세션 저장에 포함).
- 뜻이 있는 덩어리의 복습 카드를 "한국어 뜻 + 빈칸 문장을 보고 영어로 말하기 → 정답 보기(정답을 바로 읽어 줌) → 말했어요/다시 볼래요"로 바꿨다(`mode: "say"`, `reviewSayMarkup`, `reviewClozeMarkup`). 놓친 단어·저장한 단어·뜻 없는 덩어리는 지금처럼 소리 먼저다.
- 한 번에 10개까지인 복습을 끝냈는데 오늘 복습이 남아 있으면 주 버튼이 "남은 복습 N개 이어서"가 된다.
- 홈 복습 목록의 이유 문구에 "레슨에서 익힌 핵심 덩어리"를 추가했다.
- 검사: review-flow 81/81(새 검사 10개: 뜻 보고 말하기 카드, 정답 읽어 주기, 3일 뒤 일정, 다시 "거의 같아요"·"조금 달라요" 때의 일정. 이전부터 실패하던 속도 기대값 2건은 고정 속도 1.0에 맞게 고침), session-flow 239/239(복습 저장 개수 기대값을 새 규칙으로 고치고 3일 뒤 덩어리 검사 추가), profile-flow 42/42, news-flow 48/48, smoke 4/4.

### ② 말하기 단계 (완료)

- 말하기 단계를 번호 붙은 순서로 다시 짰다(`sessionSpeakMarkup`): 1 원문 듣기 → 2 녹음(`#sessionRecBtn`, 주 버튼. 녹음 중·다시 녹음 상태 표시) → 녹음 뒤 3 원문과 내 목소리 비교. 예전에는 "원문 듣기"와 "녹음 시작"이 같은 크기의 보조 버튼이었다.
- 받아 적은 결과를 평가와 이었다(`sessionSelfSuggestion`, `sessionChoicesMarkup`). 인식된 단어가 모두 맞으면 "거의 같아요", 아니면 "조금 달라요"에 "추천" 표시만 붙인다. 자동으로 고르지는 않는다(받아 적기가 틀릴 수 있어서 최종 판단은 학습자가 한다). 결과 위에 한 줄 판정 문구(`#sessionRecVerdict`)를 넣었다.
- "거의 같아요" 설명을 "이 덩어리는 3일 뒤 복습에 나와요"로 바꿨다(뜻이 자동 문구뿐이면 "다음 문장으로 넘어가요").
- 마이크 규칙은 그대로다(녹음하는 동안만 켬, 돌아와도 자동으로 켜지 않음). 받아 적기 요청 방식·하루 상한·힌트(기사 제목만)는 건드리지 않았다.
- 검사: ③과 함께 사본 서버에서 전체 회귀(아래).

### ③ 레슨 흐름 (완료)

- 문장 자동 재생: 다음 문장의 듣기 단계로 넘어가면 바로 읽어 준다(`autoPlaySessionSentence`, 기본 켜기, 학습 설정 "문장 자동 재생" 스위치 `#autoPlaySwitch`, 저장 키 `echoAutoPlay`). 속도는 기본 1.0배 그대로이고 `speak()`를 거친다. 자동 재생에서 미리 만든 파일 재생이 막히면 브라우저 음성으로 대신 읽지 않고 조용히 끝낸다(`speak(…, { fallback: false })`). 직접 누른 재생은 지금처럼 예비 목소리로 넘어간다.
- 레슨 전체 진행 막대(`#sessionLessonBar`, 끝낸 문장 + 현재 단계/4)를 위쪽에 넣었다.
- 소리 단계를 한 칸으로 합쳤다: "끊어 읽기 · N묶음" + "▶ 차례로 듣기" + 리듬 줄 + 설명 한 줄, 칩은 "핵심만 듣기"·"문장 느리게". 모든 문장에 똑같이 붙던 자동 설명 문구는 숨기고, 레슨에 직접 쓴 설명만 보인다. 안 쓰게 된 `soundNotation`·`sentenceNotationMarkup`과 `.ls-notation` 계열 CSS를 지웠다.
- 완료 화면: 주 버튼 "홈으로", 보조 버튼 "같은 레슨 다시"(`restartLearningSession`), "▶ 전체 이어 듣기"(`toggleSessionReplay`, `speakSequence`로 레슨 전체, 다시 누르면 멈춤).
- 검사(사본 서버 18772·18773): session-flow 265/265(새 `flow` 묶음 24개: 자동 재생·끄기·진행 막대·평가 추천·같은 레슨 다시·전체 이어 듣기), review-flow 81/81, tts-flow 26/26, dictation-flow 8/8, dictate-flow 28/28, profile-flow 42/42, news-flow 48/48, smoke 4/4, mic-permission-flow 15/15, 뉴스 연결 조건 nav-flow 67/67·news-daily-flow 24/24.

### ④ 홈 "오늘 할 일" (완료)

- 휴대폰 홈의 요약 칩 두 개를 "오늘 할 일" 카드로 바꿨다(`index.html` `.home-plan`): 연속 학습일, 하루 목표 막대(`#planGoal`, "오늘 N / 5문장" → "오늘 목표 달성 · N문장"), 복습 줄(`#quickReview`), 새 레슨 줄(`#planNew`). 데스크톱 홈은 그대로다.
- 하루 목표는 5문장이다(`DAILY_SENTENCE_GOAL`, `echoStudyStats`에 `day`·`daySentences` 추가, 날짜가 바뀌면 0부터). 5문장째에 "오늘 목표 5문장을 채웠어요!" 알림이 한 번 뜬다.
- 복습 줄 문구를 상태에 맞췄다: 복습이 있으면 "복습 N개 →"와 "레슨 전에 먼저 해요", 오늘 복습을 실제로 했을 때만 "오늘 복습 끝", 한 번도 없으면 "복습 없음"과 "레슨을 하면 생겨요". 다음 복습 날짜가 있으면 "다음 복습 · 내일/M월 D일"을 보여 준다.
- 이어서 할 레슨 카드가 없을 때는 진도가 없는 첫 주제를 "새 레슨 시작 →"으로 권한다(`renderPlanLesson`). 복습이 없으면 이 줄이 강조된다.
- 요약 버튼의 불꽃 색 변수(`--flame`)가 다른 패널에만 정의돼 있어 켜지지 않던 것을 `.home-plan`에 정의해 고쳤다.
- 검사: session-flow `plan` 묶음 10/10(처음 상태·문장 완료 뒤 개수·목표 달성·복습 문구·새 레슨 줄·알림 한 줄).

### 마무리 검증 (완료, 커밋·합치기·배포는 하지 않음)

- 캐시 버전 `20261217-mic-1` → `20261228-loop-1`(`index.html` 2곳, `service-worker.js` 3곳).
- 글 줄바꿈: 화면에 나오는 새 문구의 본용언·보조 용언을 줄바꿈 없는 공백으로 묶고("말해 보세요", "볼 수 있어요", "틀릴 수 있으니", "골라 주세요" 등), 본문 요소에 `text-wrap: pretty`를 넣었다. 알림(`.toast`)이 `left: 50%` 때문에 좁게 꺾이던 것은 `width: max-content`와 `text-wrap: balance`로 고쳤다. `~/.claude/tools/wrap-audit.js`를 360·390·768·820·1024·1280·1440px에서 홈·레슨 4단계·완료·복습·설정 상태로 돌려 0건. 처음에는 360px 2건(새 문구의 보조 용언 갈라짐), 390px 2건(예전부터 있던 "(AI 요약)"·속도 안내의 외톨이 어절)이 나와서 고쳤다.
- 수정 전(HEAD 파일을 내보내는 사본 서버 18777)과 비교한 화면 검사:
  - contrast-check: 전후 같음(예전부터 있던 탭 배지 3.91:1 한 건뿐).
  - layout-check(주소만 바꾼 임시 사본으로 실행): 넘침·낱말 중간 끊김 없음. 예전부터 있던 10px "핵심" 꼬리표 한 건은 그대로. 새로 나온 것은 360px에서 "새 레슨 시작" 보조 문구가 말줄임으로 잘리는 것 하나였다. 처음에는 줄바꿈을 허용했더니 둘째 줄이 "· 뉴스 Level 1"로 시작해서, 보조 문구를 주제 이름만 적도록 바꿨다(종류와 레벨은 바로 아래 탭에 보인다).
  - card-depth: 새 녹음 버튼의 그림자가 허용 목록(오늘 카드·주 버튼·대화 상자) 밖이라 걸렸다. 검사 기준을 넓히지 않고 그림자를 뺐다. 다시 돌려 통과.
  - control-audit 390t·1280: 예외 0, 비활성 0. 효과 없음으로 나온 24개·22개는 이미 선택된 탭·선택지를 다시 누른 경우이고, 이번에 넣은 버튼은 없다.
  - dead-code: 선택자 210개 모두 있음. 안 쓰는 함수 `formatDailyDate`, `hasPrerenderedAudio`는 HEAD에서도 정의만 있던 것이라 이번에는 건드리지 않았다.
- 최종 파일 기준 전체 회귀(사본 서버, 단독 실행): session-flow 275/275, review-flow 81/81, tts-flow 26/26, dictation-flow 8/8, dictate-flow 28/28, profile-flow 42/42, news-flow 48/48, smoke 4/4, mic-permission-flow 15/15, 뉴스 연결 조건 nav-flow 67/67·news-daily-flow 24/24·smoke 4/4. `node --check`(app.js, service-worker.js, 검사 스크립트), `git diff --check` 통과.
- 캡처로 확인(390·1280, 일부 360): 소리 단계 한 칸, 말하기 단계 번호·주 버튼·추천 표시, 복습 "영어로 말해 보세요" 카드, 레슨 완료 화면, 홈 오늘 할 일(처음·진행 중·복습 있음·목표 달성), 목표 알림. 데스크톱 홈은 그대로.
- 실패와 복구:
  - 파일이 CRLF라서 `\n`으로 쓴 치환 스크립트가 0건이었다. 줄 끝을 파일에 맞춰 다시 적용했다.
  - `sed -i`로 CSS 두 줄을 지웠더니 `styles.css` 전체가 LF로 바뀌었다. 전체를 CRLF로 되돌렸다. 이 저장소의 앱 파일에는 `sed -i`를 쓰지 않는다.
  - 백그라운드로 띄운 검사 서버가 30분 제한으로 꺼져 줄바꿈 검사 첫 결과를 믿을 수 없었다. 서버를 분리 실행으로 다시 띄우고 처음부터 다시 돌렸다.
  - 알림 줄 수 검사식이 안쪽 여백까지 세어 2줄로 계산했다. 여백을 빼도록 검사식을 고쳤다.
  - 전체 회귀의 마지막 항목(뉴스 조건 smoke)이 다른 화면 검사와 동시에 돌 때 두 번 멈췄다(390 폭에서 응답 없음). 단독으로는 두 서버에서 4/4였고, 항목마다 시간 제한을 걸어 단독으로 다시 돌린 최종 회귀에서도 통과했다. 여러 헤드리스 Chrome을 동시에 띄울 때 생기는 검사 도구 쪽 문제로 보이지만 원인은 확정하지 못했다.
- 남은 리스크:
  - 실제 iPhone에서는 확인하지 못했다. 헤드리스 Chrome은 사용자 동작 없는 `audio.play()`를 막아서, 자동 재생이 실제로 소리를 내는지는 검사에서 "재생 요청이 갔는지"까지만 봤다. iPhone에서 주제 카드로 레슨을 시작할 때 첫 문장 자동 재생이 막히면 조용히 넘어가고, 재생 버튼을 누르면 지금처럼 들린다.
  - "거의 같아요" 덩어리가 3일 뒤부터 복습에 들어오므로 복습 개수가 전보다 많이 는다(한 번에 10개까지, 남으면 "남은 복습 N개 이어서").
  - 하루 목표 표시는 휴대폰 홈에만 있다(데스크톱 홈은 그대로).
  - 연습 도구(쉐도잉·받아쓰기·레벨 비교)는 이번에 고치지 않았다.
  - 변경은 작업 브랜치 `SeongJun-Nam/ux-learning-improvements`의 작업 트리에만 있다(커밋 없음). main에 합치고 배포해야 운영 사이트에 반영되며, 배포 뒤에는 운영 주소로 `tools/qa/access-flow.mjs`를 돌려야 한다.

## 2026-12-29 — Large · 레슨 흐름 다시 짜기(미리 듣기 → 문장 연습 → 꺼내 말하기 → 다시 듣기)

- 요청: 다른 영어 학습 방법·앱을 참고해 가장 좋은 방법만 가져와 학습 흐름과 UI/UX를 고친다. 코드 수정은 Opus 5.6으로 한다(Opus 에이전트에게 맡기고, 설계·검증·기록은 이 대화에서 한다).
- 시작 상태: 브랜치 `SeongJun-Nam/ux-learning-improvements`, 2026-12-28 작업(학습 고리 개선)이 커밋되지 않은 채 작업 트리에 있다. 그 위에 이어서 고친다.
- 참고한 것(웹 검색으로 확인):
  - 글자 없이 전체를 먼저 듣고 나서 자세히 보기: Vandergrift의 듣기 수업 순서(metacognitive cycle), Nation의 네 갈래 중 "의미 중심 입력".
  - 따라 하기 전에 먼저 떠올려 말하기: Pimsleur의 예상 원리(principle of anticipation), 스픽(Speak)의 말하기 우선·Learn → Practice → Apply.
  - 배운 직후에 꺼내 보고 될 때까지 다시: 듀오링고의 레슨 끝 오답 복습, 연속 재학습(successive relearning, Rawson·Dunlosky).
  - 같은 글 반복 듣기로 유창성 기르기: Nation의 유창성 갈래(쉬운·익숙한 자료 반복).
  - 간격 복습: 말해보카(망각 곡선), Glossika(문장 단위 간격 반복). 이미 있는 1·3·7·14일 일정을 그대로 쓴다.
  - 조심할 점으로 확인한 것: 간격을 점점 늘리는 일정이 고른 간격보다 낫다는 근거는 엇갈린다(일정은 바꾸지 않음). 쉐도잉은 듣기에는 도움이 된다는 수업 연구가 많지만 발음 효과는 불분명하다(연습 도구는 그대로 둠).
- 설계(내가 정함, 사용자가 "가장 좋다고 생각하는 흐름으로"라고 맡김):
  1. 미리 듣기: 새 레슨을 시작하면 글자 없이 전체 문장을 이어 듣고 "얼마나 들렸나요?"를 고른다. 건너뛸 수 있고 설정에서 끌 수 있다.
  2. 문장 연습: 4단계(듣기 → 확인 → 소리 → 말하기)는 그대로. 말하기 단계에 "글자 가리고 말하기"(한국어 뜻만 보고 말하기)를 넣는다.
  3. 꺼내 말하기: 마지막 문장을 끝내면 이 레슨의 핵심 덩어리를 뜻만 보고 말해 본다(최대 6개, 못 말한 것은 뒤에 한 번 더, 내일 복습으로 당김).
  4. 다시 듣기: 완료 화면에서 전체를 다시 듣고 처음 고른 것과 비교한다.
- 새 영어 문장을 만들지 않으므로 음성 재생성은 없다. 목소리·속도·마이크·받아 적기 한도 규칙은 건드리지 않는다.
- TODO: ① 미리 듣기와 완료 화면 비교 → ② 글자 가리고 말하기 → ③ 꺼내 말하기 → ④ 캐시 버전·줄바꿈 검사·화면 검사·전체 회귀. 단계마다 검사하고 기록한다.
- 검사 서버: 작업 폴더를 그대로 내보내는 임시 서버 18781(뉴스 없음), 18782(main 작업 폴더의 뉴스 콘텐츠를 읽기 전용으로 연결).

### ① 미리 듣기와 완료 화면 비교 (완료)

- 구현은 Opus 에이전트가 했고, 이 대화에서 검사와 캡처로 확인했다.
- 새 레슨을 시작하면 "먼저 전체를 들어 보세요" 화면이 먼저 나온다(`sessionGistOpen`, `sessionGistMarkup`, `data-step="gist"`). 글자 없이 전체 문장을 이어 듣는 버튼(`#sessionGistPlay`, `speakSequence`, 기본 속도)과 "얼마나 들렸나요?" 선택지 세 개(거의 안 들려요·절반쯤 들려요·대부분 들려요)가 있다. 고르지 않아도 "문장 연습 시작 →"으로 넘어간다. 이 화면에서는 첫 문장을 저절로 재생하지 않는다.
- 상태는 `learningSession.gist = { seen, before, after }`로 레슨 상태와 함께 저장한다. "같은 레슨 다시"와 홈에서 끝낸 레슨을 다시 열 때는 미리 듣기 없이 첫 문장부터 간다. 이 기능 전에 진행하던 레슨도 미리 듣기를 지난 것으로 본다.
- 완료 화면의 "마무리 · 자막 없이 전체 듣기" 칸: 미리 듣기에서 고른 값이 있으면 "지금은 얼마나 들리나요?"를 고르고 "처음 ‘절반쯤 들려요’ → 지금 ‘대부분 들려요’" 비교가 나온다(`#sessionGistCompare`). 고른 값이 없으면 예전 모습 그대로다.
- 설정에 "레슨 시작 때 전체 미리 듣기" 스위치(`#gistIntroSwitch`, 저장 키 `echoGistIntro`, 기본 켜짐).
- 전체 재생은 완료 화면의 "전체 이어 듣기"와 같은 함수(`toggleWholePlay`)를 쓴다. 설정을 열거나 탭이 숨겨지면 전체 재생을 멈춘다.
- 검사 도구: 기존 검사는 "미리 듣기 꺼짐"(실제 설정) 상태로 돈다(`cdp.mjs`의 `launch({ gistIntro })`, 기본 꺼짐. `layout-check.mjs`에도 같은 설정). 기본값 그대로 보는 새 묶음 `gist`를 session-flow에 넣었다(1280·390 터치·360 터치).
- 검사(에이전트 실행, 18781): session-flow 359/359(첫 실행은 358/359. `home@1280: Esc closes the sheet and focus returns to 다른 레슨 고르기` 한 건이 실패했고 그 묶음만 6번 다시 돌려 모두 60/60. 이번에 고치지 않은 레슨 고르기 시트의 타이밍 문제로 보이나 원인은 확정하지 못함), review-flow 81/81, smoke 4/4, tts-flow 26/26, dictation-flow 8/8, dictate-flow 28/28, profile-flow 42/42, news-flow 48/48, mic-permission-flow 15/15, (18782) nav-flow 67/67·smoke 4/4·news-daily-flow 24/24, card-depth 통과, contrast-check·dead-code는 예전부터 있던 항목만.
- 검사(이 대화에서 다시): `session-flow gist` 84/84, `node --check app.js`, `git diff --check` 통과. 390·1280 캡처로 미리 듣기 화면과 완료 화면 비교를 확인(콘솔 오류 0).
- 캡처에서 찾은 것: 390px에서 설명 글이 "…들어요. 다 / 알아듣지 못해도 괜찮아요."로 문장 중간에서 꺾인다. 다음 단계에서 문장 단위로 줄을 나누게 고친다.

### ② 글자 가리고 말하기 (완료)

- 구현은 Opus 에이전트, 확인은 이 대화에서 했다.
- 말하기 단계의 문장 아래에 "글자 가리고 말하기" 버튼(`#sessionHide`, `data-act="hide-text"`)을 넣었다. 누르면 문장 글자 대신 단어 수만큼의 빈칸 막대(`#sessionHiddenSlots`)와 한국어 번역(`#sessionKoPrompt`, 라벨 "뜻을 보고 말해 보세요")이 나온다. 다시 누르면 문장이 돌아온다. 상태(`learningSession.speakHidden`)는 저장하지 않고 문장·단계가 바뀌면 꺼진다.
- 토글은 문장 자리·버튼·권유 문구만 바꾼다(`toggleSessionHidden`). 녹음 중에 눌러도 녹음이 끊기지 않고, 고른 평가도 그대로다. 마이크 규칙·받아 적기 요청은 건드리지 않았다.
- 글자를 본 채 녹음을 끝내면 "이번에는 글자를 가리고 한 번 더 말해 보세요." 권유가 나온다(`#sessionHideNudge`). 가려 본 뒤에는 나오지 않는다.
- 번역이 비었거나 번역 대신 안내 문구("선택한 News in Levels 원문의 정확한 문장입니다.")만 있는 문장에는 버튼을 보여 주지 않는다.
- ①의 손질: 미리 듣기 설명과 완료 화면 안내가 문장 사이에서만 꺾이게 했다(`.ls-by-sentence`). 처음과 지금이 모두 "대부분 들려요"면 "처음부터 잘 들렸어요. 이제 말하기에 더 집중해 보세요."가 나온다.
- 검사(에이전트 실행, 18781): session-flow 407/407(새 `hide` 묶음 39개. 첫 실행의 실패 9건은 검사 코드의 정규식 오타였고 앱은 그대로 두고 검사만 고침), smoke 4/4, mic-permission-flow 15/15, dictate-flow 28/28, card-depth 통과, `node --check`, `git diff --check` 통과. ①에서 한 번 실패했던 Esc 검사는 이번 전체 실행에서는 나오지 않았다.
- 검사(이 대화에서 다시): `session-flow hide` 39/39, 390·1280 캡처로 글자를 본 화면과 가린 화면 확인(콘솔 오류 0).

### ③ 꺼내 말하기 (완료)

- 구현은 Opus 에이전트, 확인은 이 대화에서 했다.
- 마지막 문장을 끝내면 요약 화면 앞에 "마지막으로 꺼내 말하기" 관문이 나온다(`sessionRecallOpen`, `sessionRecallMarkup`, `data-step="recall"`). 대상은 이 레슨에서 끝낸 문장의 핵심 덩어리 중 뜻이 있는 것(`sessionRecallTargets`), "조금 달라요" 먼저, 최대 6개(`LESSON_RECALL_MAX`). 대상이 없으면 관문 없이 바로 요약이다. 버튼은 "꺼내 말하기 N개 →"와 "건너뛰고 마치기".
- 라운드는 복습 화면을 레슨 맥락으로 다시 쓴다(`reviewSession.lesson`, `startLessonRecall`, `rateLessonRecall`, `finishLessonRecall`). 카드는 "한국어 뜻 + 빈칸 문장 → 말하기 → 정답 보기(덩어리를 읽어 줌) → 말했어요/다시 볼래요"다. "말했어요"는 복습 일정을 그대로 두고, "다시 볼래요"는 그 카드를 라운드 끝에 한 번 더 넣고("한 번 더" 표시) 복습 일정을 내일·간격 1로 당긴다(`pullReviewToTomorrow`, 이미 오늘·내일이면 그대로). 레슨 라운드는 간격을 올리지 않는다(`applyReviewRating`을 부르지 않음). 끝나면 복습 끝 화면 없이 레슨 요약으로 돌아온다.
- 상태는 `learningSession.recall = { status, total, first, missed }`로 저장한다. "같은 레슨 다시"로 다시 끝내면 관문이 또 나온다. 이 기능 전에 끝낸 레슨은 건너뛴 것으로 본다.
- 요약 화면에 "꺼내 말하기 · N개 중 M개를 한 번에 말했어요."(`#sessionRecallNote`)가 나오고, 못 말한 덩어리는 "3일 뒤 복습" 개수에서 뺀다.
- 관문에서 홈으로 나가면 홈의 "이어서 하기" 카드가 "N문장 완료 · 꺼내 말하기 N개 남음"으로 보이고, 누르면 관문으로 돌아온다. 레슨 시트에서 다시 골라도 같다.
- 말하기 단계에서 글자를 가리면 설명이 "뜻을 보고 떠올려 말한 뒤, 원문과 비교해요."로 바뀐다. 복습 화면은 카드가 없을 때 예외가 나지 않게 막았다(검사가 숨은 버튼을 눌렀을 때 `Cannot read properties of undefined (reading 'mode')`가 났었다).
- 캐시 버전 `20261228-loop-1` → `20261230-flow-1`(`index.html` 2곳, `service-worker.js` 3곳).
- 검사(에이전트 실행): 3단계 직후 전체 회귀 — session-flow 482/482, review-flow 81/81, tts-flow 26/26, dictation-flow 8/8, dictate-flow 28/28, profile-flow 42/42, news-flow 48/48, smoke 4/4, mic-permission-flow 15/15, (18782) nav-flow 67/67·news-daily-flow 24/24·smoke 4/4, card-depth 통과. 마무리 손질 뒤 — session-flow 503/503(`recall` 묶음 93개), review-flow 81/81, profile-flow 42/42, smoke 4/4, (18782) nav-flow 67/67·smoke 4/4.
- 6개 제한은 18782의 실제 15문장 뉴스 레슨에서도 확인했다. 뜻이 없는 레슨은 실제 레슨에서 찾지 못해 검사 안에서 뜻만 안내 문구로 바꿔 확인했다. `recall` 묶음은 5문장 레슨을 전제로 하므로 18781(내장 레슨)에서만 돈다.
- 검사(이 대화에서 다시): 3단계 직후 `session-flow recall` 72/72, 390·1280 캡처로 관문·카드·정답·요약 확인(콘솔 오류 0).
- 남은 점: 꺼내 말하기가 남은 레슨은 홈 카드에서는 "이어서 하기", 아래 주제 카드에서는 "완료"로 함께 보인다(완료 표시는 문장 기준 그대로 둠).

### ④ 마무리 검증 (완료, 커밋·합치기·배포는 하지 않음)

- 줄바꿈 검사(`~/.claude/tools/wrap-audit.js`, 임시 스크립트로 화면 상태 25개를 만들어 evaluate. 새 화면 포함: 미리 듣기, 글자 가린 말하기, 권유 문구, 관문, 라운드 카드·정답·다시 나온 카드, 요약의 비교 세 가지, 꺼내 말하기가 남은 홈):
  - 첫 실행에서 3건. 390·360px "말하기(가림)"의 한국어 뜻이 24px이라 한 줄에 12자를 못 담음(squeezed), 360px "확인" 단계의 문장이 26px이라 같은 문제(오늘 뉴스 레슨의 긴 첫 문장에서 드러남. 어제 레슨에서는 안 나왔다).
  - 고침(Opus 에이전트, `styles.css` 맨 끝): 760px 이하에서 `#sessionKoPrompt` 20px, 380px 이하에서 확인 단계 문장 23px. 처음 쓴 규칙이 360px에서 듣기 자막을 20px → 23px로 키워서 자막·말하기 문장을 제외하도록 다시 고쳤다.
  - 최종: 360·390·768·820·1024·1280·1440px 모두 0건.
- 최종 파일 기준 전체 회귀(하나씩 차례로 실행): session-flow 503/503, review-flow 81/81, tts-flow 26/26, dictation-flow 8/8, dictate-flow 28/28, profile-flow 42/42, news-flow 48/48, smoke 4/4, mic-permission-flow 15/15, (18782) nav-flow 67/67·news-daily-flow 24/24·smoke 4/4.
- 화면 검사: contrast-check는 예전부터 있던 탭 배지 3.91:1 한 건뿐, card-depth 통과, layout-check(주소만 바꾼 임시 사본)는 예전부터 있던 10px "핵심" 꼬리표 한 건뿐, dead-code는 선택자 217개 모두 있고 미참조 함수는 예전부터 있던 `formatDailyDate`·`hasPrerenderedAudio`뿐.
- control-audit 390t·1280: 예외 0. 효과 없음 23·24개는 이미 선택된 탭·선택지를 다시 누른 경우(새로 나온 "절반쯤 들려요"도 그 상태를 만들 때 이미 고른 것). 비활성 1개는 "말하기(글자 가림)" 상태의 "다음 문장 →"으로, 평가를 고르기 전이라 꺼져 있는 것이 맞다.
- `node --check`(app.js, service-worker.js), `git diff --check` 통과.
- 실패와 복구:
  - session-flow 첫 전체 실행에서 `home@1280: Esc closes the sheet and focus returns to 다른 레슨 고르기` 한 건이 실패했다. 그 묶음만 6번 다시 돌려 모두 통과했고, 이후 전체 실행 세 번(482·503·503)에서는 나오지 않았다. 원인은 확정하지 못했다.
  - `hide` 묶음 첫 실행의 실패 9건은 검사 코드의 정규식 오타였다. 앱은 그대로 두고 검사를 고쳤다.
  - `recall` 묶음을 뉴스 조건(18782)에서 돌리면 18/72다. 5문장 레슨을 전제로 한 시나리오라 15문장 뉴스 레슨에서는 관문까지 못 간다. 이 묶음은 내장 레슨 조건에서만 쓴다.
  - 레이아웃 검사 임시 사본이 새로 생긴 `./cdp.mjs` 가져오기 때문에 실패해, 사본의 경로를 절대 주소로 바꿔 다시 돌렸다.
- 남은 리스크:
  - 실제 iPhone에서 확인하지 못했다. 미리 듣기·전체 이어 듣기·정답 읽어 주기가 실제로 소리를 내는지는 "재생 요청이 갔는지"까지만 봤다(헤드리스 Chrome이 사용자 동작 없는 재생을 막음).
  - 레슨 한 번의 길이가 늘었다(미리 듣기 약 1분, 꺼내 말하기 약 1~2분). 둘 다 건너뛸 수 있고, 미리 듣기는 설정에서 끌 수 있다.
  - "얼마나 들렸나요?"는 스스로 고르는 값이라 실력 측정이 아니다. 처음과 끝의 느낌을 비교하는 용도다.
  - 꺼내 말하기는 뜻이 있는 덩어리만 대상이다. 뜻이 자동 문구뿐인 레슨은 관문 없이 끝난다.
  - 꺼내 말하기가 남은 레슨은 홈 카드에서 "이어서 하기", 아래 주제 카드에서 "완료"로 함께 보인다.
  - 기존 검사는 "미리 듣기 꺼짐" 설정으로 돈다(`cdp.mjs`의 `gistIntro`). 기본값 그대로의 흐름은 `gist` 묶음만 본다.
  - 변경은 작업 브랜치의 작업 트리에만 있다(2026-12-28 변경과 함께 커밋 없음). main에 합치고 배포해야 운영에 반영되며, 배포 뒤에는 운영 주소로 `tools/qa/access-flow.mjs`를 돌려야 한다.

## 2026-12-31 — Medium · 새 레슨 흐름 커밋·PR·시험 배포

- 목표: 운영에 올리기 전에 실제 아이폰에서 새 흐름을 써 볼 수 있게 PR과 초대 잠금이 걸린 시험 주소를 만든다. 시험 주소는 공개 저장소에 적지 않는다.
- 커밋 `d7fc8d1`, PR #2. 커밋 전에 초대 코드·키·이메일이 없는지 확인했다. 마지막 전체 회귀 뒤 앱 파일이 그대로라 `node --check`와 `git diff --check`만 다시 돌렸다.
- 잠금 확인: `functions/_middleware.js`는 비밀값이 없으면 503으로 막는다. Preview에는 비밀값이 하나도 없었고, `fail_open`은 운영과 Preview 모두 `true`였다(`DEPLOYMENT.md`의 Fail closed 방침과 달랐음).
- 운영 설정 변경(사용자 승인, 이 항목 하나): 운영과 Preview의 `fail_open`을 `true` → `false`로 바꿨다. Cloudflare는 두 값이 같아야 받아 준다(오류 8000066). 무료 요청 한도를 넘은 날에는 파일이 열리는 대신 오류가 난다. 되돌리려면 두 환경에 함께 `true`를 보낸다.
- Preview에만 `ECHO_INVITES`(해시), `ECHO_SESSION_KEY`, `ECHO_PIPELINE_KEY`를 넣었다. AI와 D1 연결은 `wrangler.toml`이 배포 때 넣었다. D1이 운영과 같아서 받아쓰기 하루 100번과 코드 시도 제한도 운영과 함께 쓴다.
- 배포: 매일 배포 폴더의 뉴스·음성을 읽어서 복사하고 `build-pages.ps1` 실행 뒤 `npx --yes wrangler@4.166.0 pages deploy pages-dist --project-name echo-english --branch <main이 아닌 이름>`.
- 검사(고정 주소와 배포별 주소 모두): 초대 없이 첫 화면·뉴스 목록·기사·음성·그림·API 모두 401/403, `access-flow` 46/46. 초대 링크로 들어가 390px 터치로 16문장 뉴스 레슨을 미리 듣기부터 다시 듣기까지 끝냈다. 재생 29번 모두 실제로 진행됐고 예비 목소리 사용 0번, 예외·콘솔 오류·실패한 요청 0건. 받아쓰기는 레슨 음성 1개로 확인했다(오늘 횟수 1번 사용).
- 운영은 배포가 바뀌지 않았고 캐시 버전도 `20261217-mic-1` 그대로다. 초대 없이는 막히고 초대로는 열린다.
- 실패와 복구: 처음 `fail_open`을 바꿨을 때 운영 설정에서 `wrangler_config_hash`(`wrangler.toml` 내용의 SHA-256 표식)가 빠져 바로 되돌렸다. 비밀값과 연결은 돌고 있는 배포의 기록과 같았다. wrangler처럼 이 표식을 요청에 함께 넣어 다시 바꾸니 나머지 설정이 모두 그대로였다. Pages 설정을 API로 고칠 때는 `wrangler_config_hash`를 함께 보낸다.
- 남은 리스크:
  - 실제 아이폰의 화면·소리·마이크는 확인하지 못했다.
  - 병합할 때 매일 배포 폴더의 앞선 커밋 5개와 `WORK_LOG.md`가 충돌한다. 병합 뒤 그 폴더에 origin/main을 합치지 않으면 매일 배포가 옛 코드로 나간다.

### 정정 (2026-12-31, 바로 위 기록)

- "재생 29번 모두 실제로 진행됐고"는 틀린 말이다. 재생 요청 29번 가운데 끝까지 받아들여진 것은 고정 주소 15번, 배포별 주소 20번이고, 나머지 14번과 9번은 `AbortError`로 끊겼다. 검사가 재생 도중 다음 버튼을 빠르게 누른 탓으로 보인다. 재생 시간을 재는 코드가 앞뒤 재생을 겹쳐 세서 29번으로 잘못 나왔다.
- 재생 시간이 늘어난 것까지 확인한 것은 고정 주소의 미리 듣기, 첫 문장 자동 재생, 정답 음성, 다시 듣기다. 배포별 주소의 다시 듣기는 재생 요청 성공까지만 봤다.
- GitHub 저장소 비밀값에 `CLOUDFLARE_API_TOKEN`과 `ECHO_PIPELINE_KEY`가 없어서, main에 병합해도 `deploy.yml`은 빌드·검사만 하고 배포를 건너뛴다. 운영 반영은 매일 배포 폴더에 origin/main을 합친 뒤에 된다.

## 2026-12-31 — Medium · 말하기는 한국어 먼저, 마이크 허용 안내

- 요청: 주인이 아이폰(카카오톡 안의 브라우저)에서 시험 주소를 써 보고 두 가지를 말했다. ① 말하기 단계에서 한국어를 먼저 보고 영어로 떠올리게, 막히면 바로 아래에 영어가 나오게. ② 마이크 허용을 자꾸 묻지 않게.
- ① 말하기 단계(커밋 `5abc869`): 처음부터 한국어 뜻과 빈칸이 보인다. "영어 보기"(`#sessionReveal`, `learningSession.speakShown`)를 누르면 한국어는 남고 영어가 바로 아래에 펼쳐진다. "영어 가리기"로 다시 가린다. 문장이나 단계를 옮기면 한국어만 보이는 상태로 돌아간다. 순서는 1 녹음, 2 원문 듣기, 3 비교다. 들어올 때 저절로 재생하지 않는다. 한국어 뜻이 없는 문장은 영어를 바로 보여 준다. 받아 적기 비교, 복습 일정, 목소리, 속도는 그대로다.
- ② 원인: 우리 코드는 단추를 누를 때만 녹음마다 한 번 요청한다. 페이지를 열 때 요청하거나 새로 고치는 곳은 없다. WebKit이 허용을 짧게만 기억한다.
  - [WebKit 소스](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/UserMediaPermissionRequestManagerProxy.cpp): 허용은 열려 있는 페이지에만 붙는다. 새 문서를 열면 지우고(`resetAccess`), 마이크를 끈 뒤 10분이 지나도 지운다(`InactiveMediaCaptureStreamRepromptIntervalInMinutes` 기본 10). `history.pushState` 같은 같은 문서 이동에서는 지우지 않는다. main 소스 기준이라 설치된 iOS와 다를 수 있다.
  - Safari: [Apple 설명서](https://support.apple.com/ko-kr/guide/iphone/iphb01fc3c85/ios)의 페이지 메뉴 → 웹사이트 설정, 또는 설정 앱 → 앱 → Safari → 마이크에서 "허용"을 고르면 먼저 묻지 않는다.
  - 홈 화면 앱: [WebKit 327237](https://bugs.webkit.org/show_bug.cgi?id=327237)에 다시 열 때마다 묻고 Safari의 사이트별 설정이 적용되지 않는다는 제보가 있다. 2026-12-28에도 iOS 27.0.1에서 마이크만 써도 같다는 댓글이 있고 상태는 NEW다.
  - 다른 앱 안의 브라우저: 그 앱이 허용을 대신 답하지 않으면 매번 묻는다([Apple 문서](https://developer.apple.com/documentation/webkit/wkuidelegate/webview(_:requestmediacapturepermissionfor:initiatedbyframe:type:decisionhandler:))의 기본값이 prompt). 카카오톡이 어떻게 답하는지는 확인하지 못했다.
- ② 수정: 아이폰에서 다른 앱 안의 브라우저(`inAppBrowser`)면 마이크를 처음 누를 때 안내(`#micHelp`)를 한 번 펼친다. 카카오톡이면 "Safari로 열기" 단추(`kakaotalk://web/openExternal`)도 보인다. 이 주소는 카카오 공식 문서에서 확인하지 못했고 개발자들이 쓰는 방식이라, 공유 단추로 여는 방법을 함께 적었다. 안내는 말하기 단계에도 넣었다. 마이크를 녹음하는 동안만 켜는 규칙은 그대로다.
- 캐시 `20261230-flow-1` → `20261231-speak-1`.
- 검사: session-flow 512개(묶음별 home 60, news·daily 170, mic 10, narrow 1, flow·plan 34, gist 93, hide 51, recall 93), review-flow 81/81, mic-permission-flow 21/21(새 검사 6개), dictate-flow 28/28, dictation-flow 8/8, profile-flow 42/42, news-flow 48/48, tts-flow 26/26, 뉴스 연결 조건 nav-flow 67/67·news-daily-flow 24/24, smoke 4/4씩. card-depth 통과. contrast-check·layout-check·dead-code는 예전부터 있던 항목만. control-audit은 말하기 상태 두 개만 돌렸고 예외 0. 줄바꿈 검사는 7개 폭, 영어를 가린 상태와 펼친 상태, 안내를 펼친 상태까지 294번에 0건.
- 실패와 복구:
  - 검사를 세 줄로 동시에 돌리니 녹음 시작과 페이지 열기가 늦어 마이크·복습·화면 이동 검사 일부가 실패했다. CPU가 90%를 넘는 상태였다. 하나씩 다시 돌려 모두 통과했다. 녹음 검사는 다른 묶음과 동시에 돌리지 않는다.
  - 뉴스 묶음 2건은 말하기에서 영어 문장이 보이기를 기대하던 옛 기대값이라 새 동작으로 고쳤다.
  - 360px에서 영어 문장의 마지막 줄에 단어 하나가 남아 글자를 18px로 줄였다.
- 시험 배포: 같은 시험 주소에 다시 올렸다. 초대 없이는 모두 401/403, 초대로 들어가면 새 버전과 새 말하기 화면이 뜬다. 운영 배포는 그대로다. 틀린 코드를 넣는 검사는 주인까지 막을 수 있어 돌리지 않았다.
- 남은 리스크: 실제 아이폰에서 "Safari로 열기" 단추와 Safari의 "허용" 고정을 확인하지 못했다. Safari에서는 초대 코드를 다시 넣어야 하고 학습 기록도 카카오톡과 따로 쌓인다.

### 이어서 고침 (2026-12-31): 작은 화면에서 마이크 안내가 가려짐

- 카카오톡 안에서 실제로 보이는 높이(약 656px)로 재현하니, 마이크를 처음 누를 때 펼쳐지는 안내의 "Safari로 열기" 단추가 말하기 744px, 듣기 613~659px에 있어 573px에서 시작하는 아래 막대에 가려졌다. 앞의 검사는 844~900px 높이라 잡지 못했다.
- 처음 펼칠 때 안내가 보이는 곳까지 화면을 옮긴다(`showMicHelpOnce`, `.ls-mic-help`의 `scroll-margin-bottom`). 마이크 단추도 함께 보인다. 커밋 `a62c22c`, 캐시 `20261231-speak-2`.
- 검사: mic-permission-flow 22/22(656px 위치 검사 추가), session-flow mic 10/10·hide 51/51, dictate-flow 28/28, smoke 4/4, 안내를 펼친 줄바꿈 21번에 0건. 나머지 묶음은 `5abc869`에서 돌린 결과다.
- 같은 시험 주소에 다시 배포했다. 초대 없이는 401/403, 초대로는 새 버전이 내려온다. 녹음과 받아쓰기는 로컬에서만 검사했다.
