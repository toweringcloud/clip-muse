# 🎬 ClipMuse (클립뮤즈)

> **미니멀 소품 만들기를 좋아하는 아이의 '소품 × 카메라 무빙' 스톡 영상 감독 & 한/영 태그 서포트 에이전트**
>
> 📄 **기획 질문지 (Gist)**: https://gist.github.com/toweringcloud/a277f7678d39cf4a726dba3fd45ded96

---

## 1. 누구를 위한 에이전트이고, 어떤 업무를 대신하나요?

### 👤 클라이언트
- **손으로 미니멀한 오브제 소품(색종이, 클레이, 원목 블록, 구슬 등) 만들기를 좋아하는 10살 아이** (실제 클라이언트)
  - **역할 분담**: 소품 제작·음성 대화·카메라 무빙 촬영·효과음 선택은 **아이**가 주도하고, 국내외 스톡 플랫폼 계정 관리 및 최종 업로드는 **아빠(보호자)**가 함께합니다.

### 🎯 대신 처리하는 반복 업무
1. **국내·해외 실시간 트렌드 기반 스톡 소재 발굴 + 검증 링크 첨부**:
   - Gemini Google Search Grounding으로 **국내(네이버·카카오/브런치·크라우드픽 등)**와 **해외(Adobe Stock·Shutterstock 등)** 최신 트렌드를 균형 있게 탐색해 3가지 촬영 놀이를 추천하고, 직접 눌러서 검증할 수 있는 **실제 외부 웹페이지 출처 URL**을 함께 첨부합니다.
2. **10살 눈높이 카메라 무빙 미션 & 음성 코칭 (ElevenLabs TTS)**:
   - 어려운 전문 용어나 기술 용어 없이 쉬운 말투로 소품 배치·카메라 움직임·빈자리(여백) 가이드를 알려주고, **`🔊 촬영 가이드 목소리로 듣기`** 버튼으로 다정한 음성 설명을 바로 들려줍니다.
3. **말로 하는 질문 입력 (2초 침묵 자동 전송) & 2가지 맞춤 효과음 비교 생성**:
   - **`🎙️ 말로 하기`** 버튼을 누르고 말한 뒤 **2초 이상 목소리가 멈추면 자동으로 질문이 완료(ElevenLabs Scribe STT)** 됩니다.
   - 비용 효율을 최적화한 3초 길이(건당 120 크레딧, 기본 자동 대비 40% 절약)의 **서로 다른 효과음 2가지(소리 A / 소리 B)**를 스트리밍으로 미리 들어보고 비교할 수 있습니다.
4. **내 보물함 저장 (Cloudflare D1 & R2) + 아빠용 한/영 검색어 꾸러미**:
   - 마음에 드는 아이디어는 **`⭐ 내 보물함에 담기`**(Cloudflare D1 `clip-muse`), 마음에 드는 소리는 **`💖 이 소리 찜하기!`**(Cloudflare R2 `clip-muse`)로 골라 저장하며, 국내·해외 스톡 업로드용 한글/영문 제목과 태그를 원클릭으로 복사할 수 있습니다.

---

## 2. 진행 상황 (지금 되는 것과 아직 안 되는 것)

### ✅ 지금 되는 것 (Implemented)
- **Flue 듀얼 에이전트 (`ClipMuse` 감독 + `Hello Flue` 안내 친구)** 및 Cloudflare Durable Objects 세션 영속성
- **실시간 국내·해외 트렌드 검색 (`explore_stock_niches`)**: Gemini Google Search Grounding 연동 + 국내/해외 실제 퍼블릭 검증 웹 URL 자동 첨부 + 캐릭터/로고 저작권 위험 안내
- **ElevenLabs 풀 오디오 파이프라인**:
  - `🎙️ 말로 하기`: Web Audio 볼륨 감지 기반 **2초 무음 시 자동 녹음 종료** → ElevenLabs `scribe_v1` 한국어 음성 인식
  - `🔊 촬영 가이드 목소리로 듣기`: ElevenLabs `eleven_multilingual_v2` 실시간 음성 스트리밍
  - `🎵 효과음 2종 비교`: ElevenLabs Sound Generation 실시간 오디오 스트리밍 (3초 × 40 = 120 크레딧 최적 비용 설계)
- **Cloudflare 원격 인프라 연결 완료 (`clip-muse` D1 DB + `clip-muse` R2 Bucket)**:
  - 기술 용어(`D1`, `R2`)를 숨긴 10살 아이 눈높이 UI(`내 보물함에 담기`, `이 소리 찜하기!`, `내가 모은 보물함`)

### 🚧 아직 안 되는 것 / 다음 단계 (To-Do)
- **만든 소품 사진(카메라 촬영 이미지) 업로드 분석**: 글이나 목소리 외에 직접 만든 소품 사진을 찍어 올리면 색감과 모양을 보고 바로 무빙 미션을 짜주는 멀티모달 이미지 첨부 UI 연결 예정
- **카메라 움직임 화살표 그림 가이드**: 스마트폰을 움직이는 방향과 속도를 한눈에 보여주는 움직이는 화살표 일러스트 카드 추가 예정

---

## 3. 기술 스택 (Tech Stack)

- **Agent Framework**: [Flue Framework](https://flueframework.com) (`@flue/runtime`, `@flue/vite`, `@flue/react`, `@flue/sdk`)
- **Cloudflare Infra**: Cloudflare Workers, Durable Objects, **D1 (`clip-muse`)**, **R2 (`clip-muse`)**, Workers AI
- **LLM & Trend Grounding**: Google Gemini (`google/gemini-2.5-flash`) + Gemini Google Search Grounding
- **Voice & Sound**: ElevenLabs API (Scribe STT `/v1/speech-to-text`, Sound Generation `/v1/sound-generation`, Multilingual TTS Stream `/v1/text-to-speech/:voice_id/stream`)
- **Frontend**: React 19, Vite 8, Tailwind CSS v4, Web Audio API (2s Silence VAD)

---

## 4. 로컬 실행 및 배포 방법

```bash
# 1. 의존성 설치
npm install

# 2. 환경 변수 설정 (.dev.vars 생성 후 GEMINI_API_KEY, ELEVENLABS_API_KEY 입력)
cp .dev.vars.example .dev.vars

# 3. 로컬 D1 테이블 초기화 (최초 1회)
npx wrangler d1 execute clip-muse --local --file=./schema.sql

# 4. 로컬 개발 서버 실행 (http://localhost:5173)
npm run dev

# 5. 타입 체크 및 빌드 / 배포
npm run check:types
npm run build
npm run deploy
```

> 🔒 **보안 안내**: `.env` 및 `.dev.vars` 파일은 `.gitignore`로 보호되며 어떠한 API 키도 저장소에 커밋되지 않습니다.
