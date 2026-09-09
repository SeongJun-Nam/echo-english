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
