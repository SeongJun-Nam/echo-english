# Cloudflare Pages 배포

운영 주소: https://echo-english-db6.pages.dev/

이 배포는 별도 Python 서버를 계속 실행하지 않는 정적 Pages 방식이다. 영어 레슨, 일상 회화, TTS, 로그인 프로필, 주간 목표·XP·연속 학습 기록은 브라우저에서 동작한다. 최신 기사 수집 API는 정적 배포에서 사용하지 않고 내장 레슨으로 자동 전환된다.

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
