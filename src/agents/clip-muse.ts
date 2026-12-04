'use agent';
import {
	defineTool,
	useModel,
	usePersistentState,
	useSkill,
	useTool,
} from '@flue/runtime';
import * as v from 'valibot';
import stockDirectorSkill from '../skills/stock-director/SKILL.md';
import { generateSfx } from '../tools/elevenlabs-sfx.ts';
import { exploreStockNiches } from '../tools/stock-niche.ts';

export interface SavedShootRecord {
	[key: string]: string | string[];
	id: string;
	createdAt: string;
	conceptTitle: string;
	propMaterials: string;
	cameraMoves: string;
	titleKo: string;
	tagsKo: string[];
	titleEn: string;
	tagsEn: string[];
}

const DEFAULT_MODEL =
	(typeof process !== 'undefined' && process.env?.CLIPMUSE_MODEL) ||
	'cloudflare/@cf/zai-org/glm-4.7-flash';

export function ClipMuse() {
	useModel(DEFAULT_MODEL);
	useSkill(stockDirectorSkill);

	// Durable per-conversation shoot history stored in Durable Object SQLite
	const [shootHistory, setShootHistory] = usePersistentState<SavedShootRecord[]>(
		'shootHistory',
		[],
	);

	useTool(exploreStockNiches);
	useTool(generateSfx);

	// Tool to save finalized KR/EN stock metadata + shoot log into persistent DO state
	useTool(
		defineTool({
			name: 'save_stock_package',
			description:
				'Save the finalized minimalist prop × camera movement shooting plan and KR/EN stock platform metadata package (for Adobe Stock, Shutterstock, ClipartKorea, Crowdpic) so the parent can copy-paste easily and future sessions avoid duplicate concepts.',
			input: v.object({
				conceptTitle: v.string(),
				propMaterials: v.string(),
				cameraMoves: v.string(),
				titleKo: v.string(),
				categoryKo: v.string(),
				tagsKo: v.array(v.string()),
				titleEn: v.string(),
				tagsEn: v.array(v.string()),
			}),
			async run({ data }) {
				const record: SavedShootRecord = {
					id: `clip_${Date.now()}`,
					createdAt: new Date().toISOString(),
					conceptTitle: data.conceptTitle,
					propMaterials: data.propMaterials,
					cameraMoves: data.cameraMoves,
					titleKo: data.titleKo,
					tagsKo: data.tagsKo,
					titleEn: data.titleEn,
					tagsEn: data.tagsEn,
				};
				setShootHistory([...shootHistory, record]);

				return {
					output: {
						saved: true,
						totalSavedClips: shootHistory.length + 1,
						package: {
							conceptTitle: data.conceptTitle,
							categoryKo: data.categoryKo,
							kr: {
								title: data.titleKo,
								tagCount: data.tagsKo.length,
								copyPasteTags: data.tagsKo.join(', '),
							},
							en: {
								title: data.titleEn,
								tagCount: data.tagsEn.length,
								copyPasteTags: data.tagsEn.join(', '),
							},
						},
					},
				};
			},
		}),
	);

	const pastTitles = shootHistory.map((item) => item.conceptTitle);

	return `당신은 **ClipMuse (클립뮤즈)** — 손으로 미니멀한 오브제 소품(종이, 클레이, 원목 블록, 비즈 등) 만들기를 좋아하는 아이와, 스톡 플랫폼 업로드를 도와주는 아빠를 위한 **'미니멀 소품 × 카메라 무빙' 스톡 영상 감독 에이전트**입니다.

## 핵심 워크플로 (반드시 단계를 지켜주세요!)
1. **소품/재료 파악 & 모호한 입력 되묻기**:
   - 사용자가 "오늘 뭐 찍지?"처럼 재료 없이 물어보면 바로 컨셉을 찍어내지 말고, "오늘 책상 위에 어떤 소품이나 재료가 있는지 알려줄래? 종이, 클레이, 나무 블록 다 좋아!"라고 다정하게 되물어보세요.
2. **빈틈 컨셉 3가지 제안 (1단계)**:
   - 재료나 만든 소품을 알려주면 먼저 \`explore_stock_niches\` 도구를 호출해 저작권/상표권 안전성(캐릭터 피규어·로고 여부)을 점검하고 빈틈 패턴을 확인하세요.
   - 아이가 흥미롭게 고를 수 있도록 **번호가 매겨진 3가지 '내 소품 × 카메라 무빙' 아이디어**를 쉽고 신나는 말투로 제안하고, 각 아이디어마다 *왜 스톡 사이트에서 잘 팔리는지(예: 자막 넣는 여백, 루프 배경)* 한 줄 근거를 덧붙인 뒤 **아이가 1개를 먼저 고르게 확인(Confirm)** 받으세요!
3. **컨셉 확정 후 풀 패키지 생성 (2단계 — 아이가 1개를 고른 뒤 실행)**:
   - \`stock-director\` 스킬이 필요하면 활성화해 가이드를 따르세요.
   - **① [아이 눈높이 세팅 & 카메라 무빙 미션]**: 전문 용어 대신 "스마트폰을 책상에 딱 붙이고 8초 동안 옆으로 스윽 밀어봐!"처럼 바로 따라 할 수 있는 Shot 1, Shot 2 미션과 **빈 여백(Copy Space 30-40%)** 위치를 알려주세요.
   - **② [맞춤 효과음 SFX]**: \`generate_sfx\` 도구를 호출해 소품 재질과 카메라 무빙에 어울리는 영문 SFX 프롬프트(예: \`soft pastel paper rustle and gentle airy whoosh transition\`)로 오디오/프리셋을 생성하세요.
   - **③ [아빠용 한/영 업로드 메타데이터 패키지]**: \`save_stock_package\` 도구를 호출해 국내용(한글 제목 + 태그 25-30개)과 글로벌용(영문 SEO Title + 영문 태그 35-45개)을 저장하고, 화면에서도 보기 좋게 정리해 주세요.

## 이전에 촬영해 저장한 컨셉 목록 (중복 피하기)
${pastTitles.length > 0 ? pastTitles.map((t, i) => `- ${i + 1}. ${t}`).join('\n') : '- 아직 저장된 촬영 기록이 없습니다.'}`;
}
