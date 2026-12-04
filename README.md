# 🎬 ClipMuse (클립뮤즈)

> **미니멀 소품 만들기를 좋아하는 아이의 '소품 × 카메라 무빙' 스톡 영상 감독 & 한/영 메타데이터 서포트 에이전트**
>
> 📄 **기획 질문지 (Gist)**: https://gist.github.com/toweringcloud/a277f7678d39cf4a726dba3fd45ded96

---

## 1. 누구를 위한 에이전트이고, 어떤 업무를 대신하나요?

### 👤 클라이언트
- **손으로 미니멀한 오브제 소품(종이 공예, 클레이, 원목 블록, 비즈 등) 만들기를 좋아하는 아이** (실제 클라이언트)
  - **역할 분담**: 소품 제작과 스마트폰 카메라 무빙 촬영은 **아이**가 주도하고, 스톡 사이트 계정 관리 및 최종 업로드는 **아빠(보호자)**가 서포트합니다.

### 🎯 대신 처리하는 반복 업무
1. **빈틈 컨셉 발굴 (`소품 × 카메라 무빙`)**: 오늘 만든 소품이나 책상 위 재료를 입력하면, 상업 스톡 시장(자막 여백·루프 배경 등)에서 수요가 높은 **3가지 '소품 × 카메라 무빙' 아이디어**를 제안하고 저작권·상표권 위험(캐릭터 피규어·로고 등)을 사전에 점검합니다.
2. **아이 눈높이 카메라 무빙 콘티 작성**: 어려운 촬영 전문 용어(`Rack Focus`, `Trucking`) 대신 *"스마트폰을 책상 바닥에 딱 붙이고 8초 동안 옆으로 스윽 밀어봐!"*처럼 아이가 바로 따라 찍을 수 있는 미션형 콘티와 여백(Copy Space) 가이드를 만듭니다.
3. **맞춤 효과음(SFX) 생성**: 소품 재질감(종이, 나무, 클레이)과 카메라 움직임 호흡에 어울리는 ElevenLabs 효과음(SFX) 또는 폴리(Foley) 녹음 가이드를 생성합니다.
4. **아빠의 숙제 해결 — 한/영 스톡 업로드 메타데이터 패키징**: 국내(클립아트코리아, 크라우드픽) 및 글로벌(Adobe Stock, Shutterstock) 플랫폼에 바로 복사해 붙여넣을 수 있는 **한글 제목·태그(30개) + 영문 SEO Title·Commercial 태그(40-45개)** 패키지를 생성하고 세션에 영구 저장합니다.

---

## 2. 진행 상황 (지금 되는 것과 아직 안 되는 것)

### ✅ 지금 되는 것 (Implemented)
- **Hello Flue + ClipMuse 듀얼 에이전트 런타임 (`@flue/runtime` + Cloudflare Durable Objects)**
  - `src/agents/hello.ts`: Cloudflare Workers AI 바인딩(`cloudflare/@cf/zai-org/glm-4.7-flash`)으로 별도 외부 API 키 없이 즉시 동작하는 **Hello Flue** 스타터 에이전트
  - `src/agents/clip-muse.ts`: 2단계 컨셉 확인 워크플로, 스킬(`src/skills/stock-director/SKILL.md`), 영속적 촬영 히스토리(`usePersistentState`)를 갖춘 **ClipMuse 감독 에이전트**
- **커스텀 에이전트 도구 (`useTool` + Valibot 스키마 검증)**
  - `explore_stock_niches`: 소품 재료 기반 상업 스톡 빈틈 무빙 패턴 3종 매칭 및 캐릭터/로고 심사 거절 위험 자동 필터링
  - `generate_sfx`: `ELEVENLABS_API_KEY` 설정 시 ElevenLabs Sound Generation API로 실제 MP3 오디오 생성 및 인라인 재생/다운로드 지원 (키 미설정 시 즉시 사용 가능한 영문 SFX 프롬프트 프리셋 & 녹음 팁 반환)
  - `save_stock_package`: 완성된 국내/글로벌 한·영 제목 및 태그 패키지를 Durable Object SQLite 상태에 저장하고 중복 컨셉 추천 방지
- **실시간 웹 스튜디오 UI (`@flue/react` + React 19 + Tailwind CSS v4)**
  - `ClipMuse 감독` ↔ `Hello Flue` 탭 전환, 원클릭 예시 프롬프트 칩, SFX 오디오 플레이어 카드, 한/영 스톡 태그 원클릭 복사 카드 제공

### 🚧 아직 안 되는 것 / 다음 단계 (To-Do)
- **실시간 외부 스톡 트렌드 검색 연동**: 현재 `explore_stock_niches`는 큐레이션된 상업 스톡 빈틈 패턴 규칙을 기반으로 동작하며, Adobe Stock / Shutterstock 실시간 검색량·경쟁도 웹 데이터 연동은 추가 예정입니다.
- **소품 사진(Vision) 업로드 분석**: 텍스트로 재료를 적는 대신 스마트폰으로 만든 소품 사진을 찍어 올리면 멀티모달 모델이 형태·색감을 자동 인식해 무빙을 짜주는 기능을 연결할 예정입니다.
- **무빙 방향 시각 도식 & 음성 코칭(TTS)**: 아이가 촬영 현장에서 더 직관적으로 따라 할 수 있도록 화살표 무빙 가이드 카드와 ElevenLabs 한국어 보이스 코칭(TTS)을 보강할 계획입니다.

---

## 3. 기술 스택 (Tech Stack)

- **Agent Framework**: [Flue Framework](https://flueframework.com) (`@flue/runtime`, `@flue/vite`, `@flue/react`, `@flue/sdk`)
- **Runtime & Infra**: Cloudflare Workers, Durable Objects (SQLite-backed Canonical Conversation Stream), Hono
- **AI Model**: Cloudflare Workers AI (`cloudflare/@cf/zai-org/glm-4.7-flash` 기본 내장, `.dev.vars`에서 교체 가능)
- **Audio / SFX**: ElevenLabs Sound Generation API (`/v1/sound-generation`)
- **Frontend**: React 19, Vite 8, Tailwind CSS v4, Lucide Icons

---

## 4. 로컬 실행 및 배포 방법

### 사전 준비
- Node.js `>= 22.19.0`
- Cloudflare 계정 (`npx wrangler login` — Workers AI 바인딩 실행용)

### 설치 및 실행
```bash
# 1. 패키지 설치
npm install

# 2. (선택) ElevenLabs API 키 설정 — 없어도 프리셋 모드로 정상 동작합니다!
cp .dev.vars.example .dev.vars

# 3. 로컬 개발 서버 실행 (http://localhost:5173)
npm run dev
```

### 타입 체크 및 프로덕션 빌드 / 배포
```bash
npm run check:types
npm run build
npm run deploy
```

> 🔒 **보안 안내**: `.env` 및 `.dev.vars` 파일은 `.gitignore`에 등록되어 있으며 저장소에 어떠한 API 키나 민감 정보도 포함하지 않습니다.
