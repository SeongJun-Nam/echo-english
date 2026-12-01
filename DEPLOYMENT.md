# ListenAndSay Cloudflare Pages 배포

운영 주소: https://echo-english-db6.pages.dev/

새 공유 링크에서 기존 운영 주소로 이동해 같은 브라우저의 초대 로그인과 학습 기록을 이어 쓸 수 있다. [듣고 한마디 공유 링크](https://listenandsay.pages.dev/)

이 배포는 별도 Python 서버 없이 정적 파일로 동작한다. 영어 레슨, 일상 회화, TTS(Kokoro Heart 미리 만든 음성), 로그인 프로필, 주간 목표·XP·연속 학습 기록은 브라우저에서 동작한다. Cloudflare Pages Functions는 콘텐츠 생성용 AI 엔드포인트(`functions/api/enrich.js`) 하나만 있다.

## 매일 뉴스 콘텐츠 (2026-11-21부터)

실시간으로 기사를 가져오지 않는다. 이 PC의 작업 스케줄러가 하루 한 번 `tools/news/run-daily.ps1`을 실행해 콘텐츠를 만들고, **음성까지 다 만든 기사만** 공개한다. 만드는 동안 학습자는 이미 공개된 기사로 공부한다.

1. `tools/news/update-news.mjs`: News in Levels 목록(전체 최신·시사·스포츠·경제·건강·과학)에서 최근 기사를 찾는다. 새 기사는 한 번에 최대 6개(`NEWS_MAX_NEW`)씩 Level 1·2·3 전체 문장, 썸네일(사이트에 복사), 한국어 한 줄 요약, 문장별 한국어 번역·핵심 표현·뜻을 `content/news/articles/<slug>.json`에 저장한다. 요청 사이 1.2초를 쉰다. 최근 60개(`NEWS_RETAIN`)만 보관한다.
   - 이미 있는 기사도 매일 점검한다. 썸네일이 비었거나 파일이 없으면 목록의 사진으로 다시 받는다. 요약·번역·핵심 표현·뜻이 빈 문장은 빈 칸만 다시 채운다(이미 채운 칸은 그대로 둬서 음성이 바뀌지 않음). 번역이 다 있는 기사의 핵심 표현 보완은 기사마다 3번(`fillTries`)까지만 한다.
2. `tools/news/collect-news-texts.mjs`: 앱 함수로 읽어 줄 텍스트(문장·핵심 표현·끊어 읽기 묶음·단어)를 모은다.
3. `tools/tts/generate-kokoro.mjs`(`TEXTS=content/news/tts-texts.json OUT=audio/tts/af_heart/news SKIP_MANIFEST=audio/tts/af_heart/manifest.json`): 새 텍스트만 Kokoro Heart로 만든다.
4. `tools/news/publish-catalog.mjs`: 필요한 음성이 모두 있는 기사만 `content/news/catalog.json`에 싣는다.
   - 4단계 뒤에 아래 "매일 일상 회화 그림"을 실행한다.
5. 빌드 후 배포. 커밋하지 않은 코드 변경이 있으면 배포만 건너뛴다. 어느 단계든 실패하면 배포하지 않는다. 로그: `tools/news/logs/`.

- `content/news/`와 `audio/tts/af_heart/news/`는 git에 넣지 않는다(매일 다시 만든다).
- AI: `functions/api/enrich.js`(Workers AI `@cf/google/gemma-4-26b-a4b-it`)는 헤더 `X-Echo-Key`가 Pages 비밀값 `ECHO_PIPELINE_KEY`와 같을 때만 동작한다. 로컬 키는 `tools/news/.pipeline-key`, 로컬 개발용은 `.dev.vars`(둘 다 git 제외).
- 작업 스케줄러 작업 이름: `Echo 뉴스 콘텐츠 매일 생성`(매일 08:00, 놓치면 켜진 뒤 실행, 최대 4시간). 실행은 `conhost.exe --headless powershell.exe ... -File tools
- 자원·용량 최적화(2026-11-22):
  - 예약 작업은 우선순위 7(보통 아래)로 돌아 다른 프로그램을 방해하지 않는다.
  - 코드 커밋과 `catalog.json`이 지난 배포와 같으면 빌드·배포를 건너뛴다(`tools/news/logs/last-deploy.txt`). 배포 뒤 `pages-dist`는 지운다(디스크에 음성 두 벌 방지).
  - 음성 형식 `mp3-48k-trim-loud-v3`: 앞뒤 무음 제거 + 파일마다 말소리 크기를 −18dB로 맞춤 + MP3 48kbps 모노. 파일별 형식은 각 음성 폴더의 `_formats.json`에 있고 배포하지 않는다. 형식 상수를 바꾸면 다음 실행에서 해당 파일만 다시 만든다.
  - 서비스 워커는 음성 캐시를 1,500개까지만 둔다(휴대폰 저장 공간 보호). 캐시 이름 `echo-tts-af_heart-v3`.
  - `npm install`(tools/tts) 뒤에는 `node tools/tts/prune-node-modules.mjs`로 다른 운영체제용 실행 파일(약 140MB)을 지운다.
ewsun-daily.ps1`라서 창이 뜨지 않는다(기본 터미널이 Windows Terminal이면 -WindowStyle Hidden이 무시되기 때문). 로그아웃 상태 실행(S4U)은 관리자 권한이 필요해 쓰지 않았다. 수동 실행: `powershell -NoProfile -ExecutionPolicy Bypass -File .	ools
ewsun-daily.ps1`.
- 확인: 빌드 후 `pages-dist`를 정적 서버로 띄워 `node tools/qa/news-daily-flow.mjs`. 새 기사 콘텐츠가 없을 때(앱에 든 기사 1개만)의 흐름은 `news-flow.mjs`.

## 매일 일상 회화 그림 (2026-11-27부터)

일상 회화 카드는 문장마다 미리 만든 그림(`images/daily/`)을 보여 준다. 뉴스 카드는 AI 그림을 쓰지 않고 News in Levels 기사 사진을 쓴다.

1. `tools/art/collect-daily-sentences.mjs`: 로컬 정적 서버로 앱을 열어 날짜별로 돌려 쓰는 일상 회화 전체 문장을 `tools/art/daily-sentences.json`(git 제외)에 모은다.
2. `tools/art/generate-daily-art.mjs`(`LIMIT=20`): 그림이 없는 문장만 Workers AI `@cf/black-forest-labs/flux-2-klein-4b`로 그린다. 장면 설명은 `tools/art/scenes.json`(사람이 쓴 것)을 먼저 쓰고, 없는 새 문장은 문장 자체로 자동 장면을 만든다. 앱에서 빠진 문장의 그림은 목록과 폴더에서 지운다.
3. `images/daily`가 바뀌었으면 그 폴더만 로컬 커밋한다(`chore: 일상 회화 그림 자동 추가`). 그래야 다음 단계의 "커밋하지 않은 변경" 검사에 걸리지 않고 같은 날 배포된다.

- 하루 AI 무료 한도(10,000뉴런, 09:00 초기화)를 뉴스 번역과 함께 쓰므로 뉴스 뒤에 하루 20장까지만 만든다. 남은 문장은 다음 날 이어서 만든다.
- 그림 단계는 실패해도 뉴스 배포를 막지 않는다. 그림이 없는 문장은 앱이 핵심 표현 단어 썸네일로 보여 준다.
- 일상 회화 문장을 추가·수정하면 더 할 일은 없다. 다음 매일 실행이 그림을 만든다. 장면을 직접 정하고 싶으면 `scenes.json`에 `"영어 문장": "장면(영어)"`을 넣고 그 그림 파일을 지우면 다시 그린다.
- 수동 실행: 저장소 루트에서 `python -m http.server 8765 --bind 127.0.0.1`을 띄운 뒤 `node tools/art/collect-daily-sentences.mjs`, `LIMIT=20 FFMPEG=<ffmpeg 경로> node tools/art/generate-daily-art.mjs`(wrangler 로그인 필요).

## GitHub Actions (코드 검사·배포 전용)

`.github/workflows/deploy.yml`은 main 푸시·수동 실행 때 운영 사이트의 공개 콘텐츠를 되살려(`restore-from-site.mjs`) 빌드·검사하고, 저장소 비밀값 `CLOUDFLARE_API_TOKEN`이 있을 때만 배포한다. 기사 수집은 하지 않는다.

- 2026-11-22 시험: News in Levels가 GitHub 서버의 요청 15건을 모두 403으로 거부했다. 사이트의 거부이므로 프록시·위장으로 우회하지 않는다. 매일 수집·생성은 이 PC의 `tools/news/run-daily.ps1`이 맡는다.
- `update-news.mjs`는 목록을 하나도 못 받으면 종료 코드 1로 끝난다(빈 결과를 성공으로 처리하지 않음).
- `generate-kokoro.mjs`는 폴더별 잠금(`.generate.lock`)으로 동시 생성을 막는다.
- Level 1 본문에 "Difficult words:"가 없는 홍보·광고 글은 만들지 않는다.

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

## 공유 링크 배포

`tools/share/public/_redirects`는 공유 주소를 앱 운영 주소로 연결한다. 링크의 초대 코드 부분은 브라우저가 도착 주소에 전달한다. 공유 주소 설정을 바꿀 때는 저장소 루트에서 다음 명령을 실행한다.

```powershell
npx.cmd --yes wrangler@4.166.0 --cwd tools/share pages deploy public --project-name listenandsay --branch main
```

## 초대제 잠금 (2026-11-22부터)

사이트는 초대받은 사람만 쓴다. `functions/_middleware.js`가 모든 요청을 정적 파일보다 먼저 검사한다.

- 코드 원문은 이 PC의 `tools/access/invites.local.json`과 `tools/access/초대링크.local.txt`에만 있다(git 제외). 서버 비밀값 `ECHO_INVITES`에는 해시만, `ECHO_SESSION_KEY`에는 쿠키 서명 키가 있다. 비밀값이 없으면 모두 막힌다.
- 코드는 글자·숫자 4자리다(사용자 지정). 짧아서 시도 제한이 꼭 필요하다: 주소(IP)당 한 시간 5번, 전체 하루 30번. 횟수는 D1 `echo-access`(`ACCESS_DB`, 표는 `tools/access/schema.sql`)에 저장하고, D1이 안 되면 새로 들어올 수 없다. 이미 들어온 사람은 영향이 없다. 잘못 막혔으면 `npx wrangler d1 execute echo-access --remote --command "DELETE FROM tries"`.
- 관리: `node tools/access/invites.mjs add|remove|renew|list|push`. push 뒤 다시 배포해야 적용된다. 취소·재발급하면 그 사람의 로그인도 무효가 된다.
- 쿠키 없이 여는 것: 정확한 이름의 설치 정보·아이콘, `POST /api/enrich`(자체 열쇠). 폴더째로 열지 않는다.
- 파이프라인은 `X-Echo-Key`로 통과한다(`restore-from-site.mjs`). GitHub Actions는 비밀값 `ECHO_PIPELINE_KEY`가 있을 때만 되살리기·뉴스 검사·배포를 한다.
- 확인: `GATE_URL=https://echo-english-db6.pages.dev node tools/qa/access-flow.mjs`.
- 잠금이 없던 옛 배포 34개는 2026-11-22에 지웠다. 배포 목록은 25개까지만 보이므로 지운 뒤 다시 확인한다. 무료 요청 한도를 넘었을 때 정적 파일이 열리지 않게 Settings → Runtime → Fail open / closed를 Fail closed로 둔다.

## 말해서 적기 (2026-12-02부터)

- `POST /api/transcribe`(`functions/api/transcribe.js`): 녹음(audio/*, 1.5MB·30초 이하)을 Workers AI `@cf/openai/whisper-large-v3-turbo`로 영어로 받아 적는다. 초대 잠금 뒤에 있다.
- 무료로만: 하루 100번(D1 `tries` 표의 `stt:<UTC 날짜>`), 1분에 약 47뉴런이라 최악이어도 약 2,300뉴런. 무료 한도를 넘으면 요금이 아니라 오류가 나고, 앱은 "오늘 무료 사용량을 다 썼어요"를 보여 준다.
- 확인: `node tools/qa/dictate-flow.mjs`(서버 흉내), 실제 받아쓰기는 `wrangler pages dev`로 m4a·webm을 보내 본다.

## 데이터 범위

회원 프로필과 학습 기록은 각 기기의 브라우저 저장소에 보관된다. 같은 주소를 다른 휴대폰에서 열 수는 있지만 현재는 기록이 자동으로 공유되지 않는다. 기기 간 동기화가 필요해지면 Cloudflare D1/KV 또는 별도 인증·데이터 계층을 추가해야 한다.
