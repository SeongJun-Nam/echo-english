# Cloudflare Pages 배포

운영 주소: https://echo-english-db6.pages.dev/

이 배포는 별도 Python 서버 없이 정적 파일로 동작한다. 영어 레슨, 일상 회화, TTS(Kokoro Heart 미리 만든 음성), 로그인 프로필, 주간 목표·XP·연속 학습 기록은 브라우저에서 동작한다. Cloudflare Pages Functions는 콘텐츠 생성용 AI 엔드포인트(`functions/api/enrich.js`) 하나만 있다.

## 매일 뉴스 콘텐츠 (2026-11-21부터)

실시간으로 기사를 가져오지 않는다. 이 PC의 작업 스케줄러가 하루 한 번 `tools/news/run-daily.ps1`을 실행해 콘텐츠를 만들고, **음성까지 다 만든 기사만** 공개한다. 만드는 동안 학습자는 이미 공개된 기사로 공부한다.

1. `tools/news/update-news.mjs`: News in Levels 목록(전체 최신·시사·스포츠·경제·건강·과학)에서 최근 기사를 찾는다. 새 기사는 한 번에 최대 6개(`NEWS_MAX_NEW`)씩 Level 1·2·3 전체 문장, 썸네일(사이트에 복사), 한국어 한 줄 요약, 문장별 한국어 번역·핵심 표현·뜻을 `content/news/articles/<slug>.json`에 저장한다. 요청 사이 1.2초를 쉰다. 최근 60개(`NEWS_RETAIN`)만 보관한다.
2. `tools/news/collect-news-texts.mjs`: 앱 함수로 읽어 줄 텍스트(문장·핵심 표현·끊어 읽기 묶음·단어)를 모은다.
3. `tools/tts/generate-kokoro.mjs`(`TEXTS=content/news/tts-texts.json OUT=audio/tts/af_heart/news SKIP_MANIFEST=audio/tts/af_heart/manifest.json`): 새 텍스트만 Kokoro Heart로 만든다.
4. `tools/news/publish-catalog.mjs`: 필요한 음성이 모두 있는 기사만 `content/news/catalog.json`에 싣는다.
5. 빌드 후 배포. 커밋하지 않은 코드 변경이 있으면 배포만 건너뛴다. 어느 단계든 실패하면 배포하지 않는다. 로그: `tools/news/logs/`.

- `content/news/`와 `audio/tts/af_heart/news/`는 git에 넣지 않는다(매일 다시 만든다).
- AI: `functions/api/enrich.js`(Workers AI `@cf/google/gemma-4-26b-a4b-it`)는 헤더 `X-Echo-Key`가 Pages 비밀값 `ECHO_PIPELINE_KEY`와 같을 때만 동작한다. 로컬 키는 `tools/news/.pipeline-key`, 로컬 개발용은 `.dev.vars`(둘 다 git 제외).
- 작업 스케줄러 작업 이름: `Echo 뉴스 콘텐츠 매일 생성`(매일 08:00, 놓치면 켜진 뒤 실행, 최대 4시간). 실행은 `conhost.exe --headless powershell.exe ... -File tools
- 자원·용량 최적화(2026-11-22):
  - 예약 작업은 우선순위 7(보통 아래)로 돌아 다른 프로그램을 방해하지 않는다.
  - 코드 커밋과 `catalog.json`이 지난 배포와 같으면 빌드·배포를 건너뛴다(`tools/news/logs/last-deploy.txt`). 배포 뒤 `pages-dist`는 지운다(디스크에 음성 두 벌 방지).
  - 음성 형식 `mp3-48k-trim-v2`: 앞뒤 무음 제거 + MP3 48kbps 모노. 음질 그대로 약 29% 작다. 파일별 형식은 각 음성 폴더의 `_formats.json`에 있고 배포하지 않는다. 형식 상수를 바꾸면 다음 실행에서 해당 파일만 다시 만든다.
  - 서비스 워커는 음성 캐시를 1,500개까지만 둔다(휴대폰 저장 공간 보호). 캐시 이름 `echo-tts-af_heart-v2`.
  - `npm install`(tools/tts) 뒤에는 `node tools/tts/prune-node-modules.mjs`로 다른 운영체제용 실행 파일(약 140MB)을 지운다.
ewsun-daily.ps1`라서 창이 뜨지 않는다(기본 터미널이 Windows Terminal이면 -WindowStyle Hidden이 무시되기 때문). 로그아웃 상태 실행(S4U)은 관리자 권한이 필요해 쓰지 않았다. 수동 실행: `powershell -NoProfile -ExecutionPolicy Bypass -File .	ools
ewsun-daily.ps1`.
- 확인: 빌드 후 `pages-dist`를 정적 서버로 띄워 `node tools/qa/news-daily-flow.mjs`. 새 기사 콘텐츠가 없을 때(내장 레슨만)의 흐름은 `news-flow.mjs`.

## GitHub Actions로 매일 생성 (2026-11-22부터, 배포 토큰 등록 후 전환)

`.github/workflows/daily-news.yml`이 매일 08:00(한국 시각), 수동 실행, main 푸시 때 돈다. 이 PC는 켜져 있지 않아도 되고 무거운 도구(Kokoro 약 580MB)도 필요 없다.

- 저장 방식: 운영 사이트가 곧 저장소다. `tools/news/restore-from-site.mjs`가 공개된 기사·썸네일·뉴스 음성(+`_formats.json`)을 받아 오고, 새 기사만 만들어 더한 뒤 배포한다. 매일 생기는 음성은 git에 넣지 않는다(지운 파일도 git 기록에 영원히 남아 저장소가 계속 커지기 때문). 음성 모델(311MB)은 Actions 캐시에 둔다.
- main 푸시 때는 기사 수집을 건너뛰고 빌드·배포만 한다(코드 변경 자동 배포). 예약 실행에서 공개 목록이 그대로면 배포를 건너뛴다.
- 저장소 비밀값: `CLOUDFLARE_ACCOUNT_ID`, `ECHO_PIPELINE_KEY`(등록됨), `CLOUDFLARE_API_TOKEN`(사용자가 만든다). 토큰이 없으면 작업은 안내만 남기고 끝난다.
- 토큰 만들기: Cloudflare 대시보드 → 오른쪽 위 프로필 → My Profile → API Tokens → Create Token → Custom token → 권한 `Account` · `Cloudflare Pages` · `Edit`, 계정은 본인 계정 → 만들기. 나온 토큰을 GitHub 저장소 Settings → Secrets and variables → Actions → New repository secret에 이름 `CLOUDFLARE_API_TOKEN`으로 넣는다(또는 터미널에서 `gh secret set CLOUDFLARE_API_TOKEN` 실행 후 붙여 넣기).
- 전환: 토큰이 등록되면 PC의 `run-daily.ps1`은 스스로 실행을 멈춘다(`gh secret list`로 감지). 첫 Actions 실행이 성공하면 작업 스케줄러 작업을 끄고 `tools/tts/node_modules`, `audio/tts/af_heart/news`, `content/news`를 지워도 된다(필요하면 `restore-from-site.mjs`로 다시 받는다).
- 동시 실행 방지: 워크플로는 concurrency 그룹 하나로 겹치지 않는다. `generate-kokoro.mjs`는 폴더마다 잠금 파일(`.generate.lock`)로 동시 생성을 막는다(2026-11-22 PC에서 수동 재생성과 예약 작업이 겹쳐 대기 기사 음성 775개가 지워진 사고 뒤 추가).
- 뉴스 판별: Level 1 본문에 "Difficult words:" 문단이 없는 글(사이트 홍보·광고)은 만들지 않는다.

## 다시 배포하기

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\build-pages.ps1
npx.cmd wrangler pages deploy pages-dist --project-name echo-english --branch main
```

배포 전에 아래 검증을 실행한다.

```powershell
node --check app.js
node --check service-worker.js
git diff --check
```

`pages-dist/`는 생성 파일이므로 Git에 저장하지 않는다. 소스와 빌드 스크립트만 커밋한다.

## 데이터 범위

회원 프로필과 학습 기록은 각 기기의 브라우저 저장소에 보관된다. 같은 주소를 다른 휴대폰에서 열 수는 있지만 현재는 기록이 자동으로 공유되지 않는다. 기기 간 동기화가 필요해지면 Cloudflare D1/KV 또는 별도 인증·데이터 계층을 추가해야 한다.
