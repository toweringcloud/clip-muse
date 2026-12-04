import { defineTool } from '@flue/runtime';
import * as v from 'valibot';

interface NichePattern {
	[key: string]: string | string[];
	id: string;
	titleKo: string;
	buyerUseCase: string;
	competitionLevel: 'low' | 'medium';
	cameraMoveMission: string;
	copySpaceRule: string;
	suggestedConceptsEn: string[];
	suggestedConceptsKo: string[];
}

const NICHE_PATTERNS: NichePattern[] = [
	{
		id: 'pastel-horizon-glide',
		titleKo: '낮은 눈높이 수평 슬라이드 (감성 타이틀 여백 배경)',
		buyerUseCase: '유튜브 인트로, 브이로그 챕터 타이틀, 감성 브랜드 프레젠테이션 배경',
		competitionLevel: 'low',
		cameraMoveMission:
			'스마트폰을 책상 바닥에 딱 붙여서 소품 눈높이로 맞춘 뒤, 왼쪽에서 오른쪽으로 8초 동안 아주 천천히 미끄러지듯 옆으로 밀어봐!',
		copySpaceRule: '소품은 왼쪽 아래 1/3 지점에만 두고, 오른쪽 40% 이상은 글씨가 들어갈 수 있게 깨끗이 비워두기',
		suggestedConceptsEn: [
			'minimalist background',
			'copy space',
			'handmade prop',
			'calm aesthetic',
			'pastel backdrop',
			'smooth camera slide',
		],
		suggestedConceptsKo: ['미니멀배경', '카피스페이스', '핸드메이드소품', '감성배경', '여백배경', '카메라무빙'],
	},
	{
		id: 'topdown-shadow-rotation',
		titleKo: '위에서 내려다보며 90도 천천히 회전 (기하학 그림자 루프)',
		buyerUseCase: 'IT·디자인 기업 소개 영상, 소셜 미디어 릴스/쇼츠 배경 루프',
		competitionLevel: 'low',
		cameraMoveMission:
			'책상 스탠드 조명을 옆에서 비춰 긴 그림자를 만든 다음, 위에서 수직으로 내려다보며 스마트폰을 시계 방향으로 천천히 90도 돌려봐!',
		copySpaceRule: '소품을 화면 정중앙 대신 한쪽 모서리에 배치하고 반대편에 긴 그림자와 여백 남기기',
		suggestedConceptsEn: [
			'top down flatlay',
			'moving shadow',
			'creative concept',
			'seamless loop feel',
			'minimalism',
			'tactile craft',
		],
		suggestedConceptsKo: ['탑뷰촬영', '그림자연출', '창의력', '미니멀오브제', '디자인배경', '회전무빙'],
	},
	{
		id: 'step-up-push-in',
		titleKo: '계단·블록 위로 다가가는 전진 무빙 (성장·도전 스토리 배경)',
		buyerUseCase: '교육·스타트업·금융 프레젠테이션의 성장/목표 달성 슬라이드 배경',
		competitionLevel: 'low',
		cameraMoveMission:
			'종이를 계단처럼 접거나 블록을 층층이 쌓고, 제일 위 소품을 향해 스마트폰을 낮게 들고 천천히 앞으로 다가가 봐 (60fps 슬로모션 추천)!',
		copySpaceRule: '계단 위쪽 하늘/배경 공간을 화면 상단 35% 이상 비워 자막 공간 확보하기',
		suggestedConceptsEn: [
			'growth metaphor',
			'step by step',
			'progress concept',
			'low angle push in',
			'wooden blocks',
			'paper architecture',
		],
		suggestedConceptsKo: ['성장이미지', '단계별성장', '목표달성', '로우앵글', '페이퍼아트', '슬로모션'],
	},
];

const RISKY_KEYWORDS = [
	'포켓몬',
	'산리오',
	'쿠로미',
	'시나모롤',
	'디즈니',
	'레고',
	'마블',
	'나이키',
	'애플',
	'로고',
	'피규어',
	'캐릭터',
	'pokemon',
	'sanrio',
	'disney',
	'lego',
	'logo',
];

export const exploreStockNiches = defineTool({
	name: 'explore_stock_niches',
	description:
		'Analyze the child creator’s handmade prop materials, lighting, and gear to discover 3 low-competition commercial stock video niche patterns (prop + camera movement + copy space) and check for stock copyright/trademark rejection risks.',
	input: v.object({
		materials: v.string(),
		lightingOrPlace: v.optional(v.string()),
		gear: v.optional(v.string()),
		avoidPastThemes: v.optional(v.array(v.string())),
	}),
	async run({ data }) {
		const normalized = data.materials.toLowerCase();
		const detectedRisks = RISKY_KEYWORDS.filter((kw) => normalized.includes(kw));

		return {
			output: {
				analyzedMaterials: data.materials,
				lightingOrPlace: data.lightingOrPlace ?? '책상 스탠드 / 실내 자연광',
				gear: data.gear ?? '스마트폰 (60fps 슬로모션 지원)',
				copyrightSafety:
					detectedRisks.length > 0
						? {
								safe: false,
								detectedTerms: detectedRisks,
								advice:
									'유명 캐릭터 피규어나 브랜드 로고가 보이면 스톡 심사에서 거절돼요! 직접 만든 순수 도형(구름, 별, 나무 블록, 종이 계단 등)으로 바꿔서 찍도록 다정하게 안내해 주세요.',
							}
						: {
								safe: true,
								advice: '직접 만든 순수 미니멀 오브제는 재산권(Property Release) 걱정 없이 글로벌 스톡 심사에 아주 잘 통과합니다!',
							},
				recommendedNichePatterns: NICHE_PATTERNS,
				previousThemesToAvoid: data.avoidPastThemes ?? [],
			},
		};
	},
});
