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
ewsun-daily.ps1`라서 창이 뜨지 않는다(기본 터미널이 Windows Terminal이면 -WindowStyle Hidden이 무시되기 때문). 로그아웃 상태 실행(S4U)은 관리자 권한이 필요해 쓰지 않았다. 수동 실행: `powershell -NoProfile -ExecutionPolicy Bypass -File .	ools
ewsun-daily.ps1`.
- 확인: 빌드 후 `pages-dist`를 정적 서버로 띄워 `node tools/qa/news-daily-flow.mjs`. 새 기사 콘텐츠가 없을 때(내장 레슨만)의 흐름은 `news-flow.mjs`.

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
