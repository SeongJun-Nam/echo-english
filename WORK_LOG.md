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
