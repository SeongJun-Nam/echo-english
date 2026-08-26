# Echo — 실전 영어 쉐도잉 MVP

News in Levels의 레벨별 기사 구조를 활용해 다음 순서로 학습하는 정적 웹 프로토타입입니다.

1. 자막 없이 먼저 듣기
2. 실생활에서 재사용하기 좋은 문장 덩어리 학습
3. 덩어리 → 느린 문장 → 자연 속도로 이어지는 연결·약화·강세 소리 훈련
4. 선택한 레벨의 재생성 음성으로 문장별 쉐도잉
5. Level 1 → 2 → 3의 패러프레이징 비교

## 실행

`start-app.cmd`를 더블클릭하면 News in Levels 연동 서버와 브라우저가 함께 열립니다. 직접 실행하려면 아래 명령을 사용하세요.

```powershell
python server.py --port 8766
```

브라우저에서 `http://127.0.0.1:8766`을 엽니다. 기존에 열려 있던 `http://127.0.0.1:8765` 탭은 예전 정적 서버일 수 있으니 닫고 새로 열린 8766 주소를 사용하세요. `index.html`을 직접 더블클릭하는 `file://` 방식은 마이크 권한 유지가 불안정하므로 사용하지 않습니다.

## 현재 범위

- 예시 News in Levels 기사 1개
- 카테고리별 최신 기사 선택(시사·경제·스포츠·건강·의학·과학·기술)
- 선택한 기사와 레벨의 공식 음성 및 전체 원문 자동 불러오기
- News in Levels 공식 SoundCloud 음성
- 선택 레벨의 모든 문장을 TTS로 재생성하는 연속 쉐도잉
- 공식 음성의 정확한 전체 스크립트를 사용한 문장별 쉐도잉
- 문장별 핵심 표현, 번역, 소리 힌트, 전이 예문
- 브라우저 TTS 속도 조절
- 세션 동안 마이크 권한을 재사용하는 48kHz Opus 녹음 및 다시 듣기
- 브라우저 음성 인식 기반 단어 일치율·속도·단어별 약점·개선 조언
- 레벨별 패러프레이징 비교
- 진도·저장 문장·추가 기사 URL의 로컬 보관

## 일상 회화 콘텐츠 출처 정책

일상 회화 모드는 저작권 리스크가 낮은 공개 자료를 우선 사용합니다. 뉴스 원문은 기존 News in Levels 흐름을 유지하고, 일상 회화 쪽만 아래 출처 기반으로 확장합니다.

- Mozilla Common Voice: CC0 음성·문장 데이터. 실제 사람의 짧은 발화를 쉐도잉 후보로 사용합니다.
- Wikibooks English in Use / Conversation Pieces: CC BY-SA 4.0 텍스트. 사과, 전화, 감사, 놀람 같은 짧은 구어체 표현을 phrase bank로 사용하고 앱 안에 출처를 표시합니다.
- Open-ESL: Public Domain 또는 Creative Commons로 안내된 수업 자료. 상황별 대화 팩의 보조 출처로 사용합니다.

일상 회화 탭의 음성은 원본 파일을 무단 복제하지 않고, 브라우저 TTS 또는 CC0 음성 후보를 이용해 문장 단위 쉐도잉용으로 재생성합니다.

## 다음 구현 단계

기사 URL 자동 분석은 브라우저 CORS와 콘텐츠 권리 문제 때문에 서버 작업으로 분리하는 편이 안전합니다.

- 허용된 범위에서 기사 메타데이터와 레벨별 출처 URL 수집
- 문장 정렬 및 Level 1/2/3 의미 대응
- 실제 음성의 문장별 타임스탬프 생성
- 고빈도 표현 점수화(빈도 코퍼스 + 회화 유용성)
- 서버 AI 모델을 연결한 음소 단위 발음·억양 평가
- 원문과 미디어는 복제하지 않고 출처 링크 또는 공식 임베드 유지

## 모바일/PWA 배포 시도

이 프로젝트는 로컬 실행과 모바일 배포를 모두 지원하도록 준비되어 있습니다.

### 로컬 실행

기존처럼 `start-app.cmd`를 실행하면 `http://127.0.0.1:8766` 주소로 열립니다.

### Render 배포

1. 이 폴더를 GitHub 저장소에 올립니다.
2. Render에서 New → Blueprint 또는 Web Service를 선택하고 저장소를 연결합니다.
3. 수동 Web Service로 만들 경우 아래 값을 사용합니다.
   - Build Command: `python --version`
   - Start Command: `python server.py --host 0.0.0.0`
   - Health Check Path: `/api/health`
4. 배포가 끝나면 `https://...onrender.com` 주소를 지인들에게 공유하면 됩니다.

### Railway 배포

1. Railway에서 GitHub 저장소를 Import합니다.
2. Start Command가 필요하면 `python server.py --host 0.0.0.0`를 입력합니다.
3. Railway가 제공하는 공개 HTTPS 주소를 공유하면 됩니다.

### 모바일 사용 방식

- 휴대폰에서 배포된 HTTPS 주소로 접속합니다.
- Chrome/Android는 “홈 화면에 추가”, iPhone Safari는 공유 버튼 → “홈 화면에 추가”를 사용하면 앱처럼 실행할 수 있습니다.
- 마이크 녹음과 음성 피드백은 모바일 브라우저 보안 정책 때문에 HTTPS 주소에서 사용하는 것을 권장합니다.

### 추가된 배포 파일

- `manifest.webmanifest`: 모바일 홈 화면 설치용 앱 정보
- `service-worker.js`: 앱 shell 캐시와 일상회화 데이터 재방문 캐시
- `render.yaml`: Render Blueprint 배포 설정
- `Procfile`: Railway/Heroku 스타일 실행 설정
- `requirements.txt`: Python 표준 라이브러리만 사용한다는 표시
