# 🎬 ClipMuse (클립뮤즈)

> **미니멀 소품 만들기를 좋아하는 아이의 '소품 × 카메라 무빙' 스톡 영상 감독 & 한/영 태그 서포트 에이전트**
>
> 📄 **기획 질문지 (Gist)**: https://gist.github.com/toweringcloud/a277f7678d39cf4a726dba3fd45ded96

---

## 1. 누구를 위한 에이전트이고, 어떤 업무를 대신하나요?

### 👤 클라이언트
- **손으로 미니멀한 오브제 소품(색종이, 클레이, 원목 블록, 구슬 등) 만들기를 좋아하는 10살 아이** (실제 클라이언트)
  - **역할 분담**: 소품 제작·음성 대화·카메라 무빙 촬영·효과음 선택은 **아이**가 주도하고, 국내외 스톡 플랫폼 계정 관리 및 최종 업로드는 **엄마 아빠(보호자)**가 함께합니다.

### 🎯 대신 처리하는 반복 업무
1. **국내·해외 실시간 트렌드 기반 스톡 소재 발굴 + 검증 링크 첨부**:
   - Gemini Google Search Grounding으로 **국내(네이버·카카오/브런치·크라우드픽 등)**와 **해외(Adobe Stock·Shutterstock 등)** 최신 트렌드를 균형 있게 탐색해 3가지 촬영 놀이를 추천하고, 직접 눌러서 검증할 수 있는 **실제 외부 웹페이지 출처 URL**을 함께 첨부합니다.
2. **10살 눈높이 카메라 무빙 미션 & 목소리 선택형 음성 코칭 (ElevenLabs TTS)**:
   - 어려운 전문 용어나 기술 용어 없이 쉬운 말투로 소품 배치·카메라 움직임·빈자리(여백) 가이드를 알려주고, 원하는 한국어 선생님 목소리를 골라 **`🔊 촬영 가이드 듣기`** 버튼으로 다정한 음성 설명을 바로 들을 수 있습니다.
3. **말로 하는 질문 입력 (2초 침묵 자동 전송) & 2가지 맞춤 효과음 비교 생성**:
   - **`🎙️ 말로 하기`** 버튼을 누르고 말한 뒤 **2초 이상 목소리가 멈추면 자동으로 질문이 완료(ElevenLabs Scribe STT)** 됩니다.
   - 비용 효율을 최적화한 3초 길이(건당 120 크레딧, 기본 자동 대비 40% 절약)의 **서로 다른 효과음 2가지(소리 A / 소리 B)**를 미리 들어보고 비교할 수 있습니다.
4. **내 보물함 저장 (Cloudflare D1 & R2) + 영구 무료 오디오 캐시**:
   - 한 번 생성된 촬영 가이드 음성과 효과음은 **SHA-256 해시 키로 R2에 자동 캐싱**되어 새로고침하거나 다시 들어도 추가 크레딧이 전혀 소모되지 않습니다.
   - 마음에 드는 아이디어는 **`⭐ 내 보물함에 담기`**, 마음에 드는 소리는 **`💖 이 소리 찜하기!`**로 저장하며, 엄마 아빠용 국내·해외 스톡 제목과 태그를 원클릭으로 복사할 수 있습니다.

---

## 2. 시스템 아키텍처 (System Architecture)

### 🏗️ 전체 구성도

```mermaid
flowchart TB
    subgraph Client["👨‍👩‍👧 브라우저 촬영 놀이터 (React 19 + Tailwind v4)"]
        UI["클립뮤즈 스튜디오 UI (@flue/react)"]
        VAD["🎙️ 말로 하기 (Web Audio 2초 무음 자동 완료)"]
        VP["🎤 선생님 목소리 고르기 (무료 샘플 맛보기)"]
        CARDS["✨ 추천 놀이 카드 3종 & 🎵 효과음 2종 비교 카드"]
        BOX["🎁 내가 모은 보물함 (찜한 아이디어 & 소리 상자)"]
    end

    subgraph CF["☁️ Cloudflare Workers 런타임 (Hono + Flue v2)"]
        ROUTER["Hono API & Agent Router (src/app.ts)"]

        subgraph DO["Durable Objects (SQLite 세션 영속성)"]
            CM["🎬 FlueClipMuseAgent (ClipMuse 감독)"]
            HL["👋 FlueHelloAgent (Hello Flue 안내 친구)"]
            SKILL["📘 stock-director SKILL.md"]
            TOOLS["🛠️ explore_stock_niches / propose_sfx_pair"]
        end

        subgraph Storage["Cloudflare 영구 저장소 & 캐시"]
            D1[("🗄️ D1 DB (clip-muse) - saved_ideas · saved_sounds")]
            R2[("📦 R2 Bucket (clip-muse) - sfx/*.mp3 · cache/tts,sfx/*.mp3")]
        end
    end

    subgraph ExternalAI["🌐 외부 AI & 오디오 서비스"]
        GEMINI["✨ Gemini 2.5 Flash + Google Search Grounding (국내·해외 실시간 트렌드)"]
        EL_STT["🗣️ ElevenLabs Scribe v1 (한국어 음성 -> 텍스트 STT)"]
        EL_TTS["🔊 ElevenLabs Multilingual v2 (한국어 눈높이 촬영 코칭 TTS)"]
        EL_SFX["🎵 ElevenLabs Sound Generation (3초 최적 비용 효과음 2종)"]
    end

    VAD -->|"음성 파일 전송"| ROUTER
    VP -->|"GET /api/voices"| ROUTER
    UI <-->|"실시간 대화 스트림 (/agents/*)"| CM
    UI <-->|"/agents/hello/*"| HL
    CARDS -->|"미리듣기 & 보물함 담기"| ROUTER
    BOX <-->|"조회 · 재생 · 내려받기"| ROUTER

    CM --- SKILL
    CM --> TOOLS
    TOOLS -->|"실시간 국내·해외 트렌드 검색"| GEMINI
    CM <-->|"대화 추론"| GEMINI

    ROUTER -->|"POST /api/voice/stt"| EL_STT
    ROUTER <-->|"1순위: SHA-256 해시 캐시 조회/저장"| R2
    ROUTER -->|"캐시 없을 때만 1회 생성"| EL_TTS
    ROUTER -->|"캐시 없을 때만 1회 생성"| EL_SFX
    ROUTER <-->|"찜한 아이디어 & 소리 목록"| D1
```

### 🔄 보이스 질문 & R2 무료 오디오 캐시 흐름

```mermaid
sequenceDiagram
    actor Kid as 👧 아이 (10세 눈높이 UI)
    participant Web as 브라우저 (Web Audio + React)
    participant Worker as Cloudflare Worker (Hono + Flue)
    participant R2 as R2 Bucket (clip-muse)
    participant D1 as D1 DB (clip-muse)
    participant AI as Gemini + ElevenLabs

    Kid->>Web: 🎙️ [말로 하기] 클릭 후 소품 이야기 (2초 쉬면 자동 종료)
    Web->>Worker: POST /api/voice/stt (음성 녹음 전달)
    Worker->>AI: ElevenLabs Scribe STT (한국어 변환)
    AI-->>Web: 변환된 질문 텍스트
    Web->>Worker: ClipMuse 에이전트에 질문 전달
    Worker->>AI: Gemini 2.5 Flash + Google Search Grounding (국내·해외 트렌드)
    AI-->>Web: 촬영 놀이 3가지 + 실제 검증 웹 링크 + 효과음 2종 카드

    Kid->>Web: 🔊 [촬영 가이드 듣기] 또는 ▶️ [소리 만들어 들어보기]
    Web->>Worker: POST /api/tts/stream 또는 /api/sfx/stream
    Worker->>R2: SHA-256 해시 키(cache/tts, cache/sfx) 조회
    alt 이미 R2 캐시에 있는 소리 (HIT -> 0 크레딧 무료!)
        R2-->>Web: 저장된 MP3 즉시 반환 (새로고침해도 영구 무료)
    else 처음 만드는 소리 (MISS -> 딱 1회만 생성)
        Worker->>AI: ElevenLabs TTS / SFX 생성 (3초 최적 비용)
        AI-->>Worker: 생성된 MP3 오디오
        Worker->>R2: MP3 자동 캐시 저장
        Worker-->>Web: MP3 오디오 재생
    end

    Kid->>Web: ⭐ [내 보물함에 담기] / 💖 [이 소리 찜하기!]
    Web->>Worker: POST /api/ideas 또는 POST /api/sounds
    Worker->>D1: 찜한 아이디어 · 한/영 태그 · 소리 정보 저장
    Worker->>R2: 찜한 효과음 MP3 영구 보관 (sfx/*.mp3)
```

---

## 3. 진행 상황 (지금 되는 것과 아직 안 되는 것)

### ✅ 지금 되는 것 (Implemented)
- **Flue 듀얼 에이전트 (`ClipMuse` 감독 + `Hello Flue` 안내 친구)** 및 Cloudflare Durable Objects 세션 영속성
- **실시간 국내·해외 트렌드 검색 (`explore_stock_niches`)**: Gemini Google Search Grounding 연동 + 국내/해외 실제 퍼블릭 검증 웹 URL 자동 첨부 + 캐릭터/로고 저작권 위험 안내
- **ElevenLabs 풀 오디오 파이프라인 & 목소리 선택기**:
  - `🎙️ 말로 하기`: Web Audio 볼륨 감지 기반 **2초 무음 시 자동 녹음 종료** → ElevenLabs `scribe_v1` 한국어 음성 인식
  - `🎤 목소리 고르기`: 한국어 전문 보이스 우선 정렬 + **무료 목소리 맛보기** + `eleven_multilingual_v2` 촬영 코칭 음성 재생
  - `🎵 효과음 2종 비교`: 3초 × 40 = 120 크레딧 최적 비용으로 설계된 2가지 효과음 비교 청취
- **R2 영구 해시 캐시 & 내 보물함 (`clip-muse` D1 DB + `clip-muse` R2 Bucket)**:
  - 한 번 생성한 TTS/SFX를 R2에 SHA-256 해시로 자동 캐싱하여 새로고침 후에도 **0크레딧 무료 무한 반복 재생**
  - 기술 용어(`D1`, `R2`)를 숨긴 10살 아이 눈높이 UI(`내 보물함에 담기`, `이 소리 찜하기!`, `내가 모은 보물함`)

### 🚧 아직 안 되는 것 / 다음 단계 (To-Do)
- **만든 소품 사진(카메라 촬영 이미지) 업로드 분석**: 글이나 목소리 외에 직접 만든 소품 사진을 찍어 올리면 색감과 모양을 보고 바로 무빙 미션을 짜주는 멀티모달 이미지 첨부 UI 연결 예정
- **카메라 움직임 화살표 그림 가이드**: 스마트폰을 움직이는 방향과 속도를 한눈에 보여주는 움직이는 화살표 일러스트 카드 추가 예정

---

## 4. 기술 스택 (Tech Stack)

- **Agent Framework**: [Flue Framework](https://flueframework.com) (`@flue/runtime`, `@flue/vite`, `@flue/react`, `@flue/sdk`)
- **Cloudflare Infra**: Cloudflare Workers, Durable Objects, **D1 (`clip-muse`)**, **R2 (`clip-muse`)**, Workers AI
- **LLM & Trend Grounding**: Google Gemini (`google/gemini-2.5-flash`) + Gemini Google Search Grounding
- **Voice & Sound**: ElevenLabs API (`scribe_v1` STT, `/v1/voices`, `/v1/sound-generation`, `eleven_multilingual_v2` TTS)
- **Frontend**: React 19, Vite 8, Tailwind CSS v4, Web Audio API (2s Silence VAD)

---

## 5. 로컬 실행 및 배포 방법

```bash
# 1. 의존성 설치 (보안 패치 완료: 0 vulnerabilities)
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
