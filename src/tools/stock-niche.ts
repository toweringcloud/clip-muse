import { defineTool } from '@flue/runtime';
import * as v from 'valibot';
import { getBindings } from '../shared/runtime-env.ts';
import type {
	StockIdeaCandidate,
	StoryboardFrame,
	TrendSourceLink,
} from '../shared/types.ts';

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
	'티니핑',
	'pokemon',
	'sanrio',
	'disney',
	'lego',
	'logo',
];

interface GroundingChunk {
	web?: {
		uri?: string;
		title?: string;
	};
}

interface GeminiGroundingResponse {
	candidates?: Array<{
		content?: { parts?: Array<{ text?: string }> };
		groundingMetadata?: {
			webSearchQueries?: string[];
			groundingChunks?: GroundingChunk[];
		};
	}>;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
	const bytes = new Uint8Array(buffer);
	let binary = '';
	const chunkSize = 0x8000;
	for (let i = 0; i < bytes.length; i += chunkSize) {
		binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
	}
	return btoa(binary);
}

async function loadPropImagesFromR2(
	bucket: R2Bucket | undefined,
	batchId?: string,
): Promise<{ inlineParts: Array<{ inlineData: { mimeType: string; data: string } }>; urls: string[] }> {
	if (!bucket || !batchId) {
		return { inlineParts: [], urls: [] };
	}

	const cleanBatch = batchId.replace(/[^a-zA-Z0-9_-]/g, '');
	const inlineParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
	const urls: string[] = [];

	for (let i = 0; i < 3; i++) {
		const obj = await bucket.get(`props/${cleanBatch}/${i}.jpg`);
		if (!obj) continue;
		const buf = await obj.arrayBuffer();
		inlineParts.push({
			inlineData: {
				mimeType: obj.httpMetadata?.contentType || 'image/jpeg',
				data: arrayBufferToBase64(buf),
			},
		});
		urls.push(`/api/props/${cleanBatch}/${i}`);
	}

	return { inlineParts, urls };
}

function classifySourceChannel(
	url: string,
	title: string,
): TrendSourceLink['channelType'] {
	const lower = `${url} ${title}`.toLowerCase();
	if (
		lower.includes('clipartkorea') ||
		lower.includes('crowdpic') ||
		lower.includes('utoimage') ||
		lower.includes('gettyimagesbank') ||
		lower.includes('클립아트') ||
		lower.includes('크라우드픽')
	) {
		return 'kr-stock';
	}
	if (
		lower.includes('naver') ||
		lower.includes('kakao') ||
		lower.includes('brunch') ||
		lower.includes('tistory') ||
		lower.includes('.kr') ||
		/[가-힣]/.test(title)
	) {
		return 'kr-trend';
	}
	if (
		lower.includes('adobe') ||
		lower.includes('shutterstock') ||
		lower.includes('pond5') ||
		lower.includes('istock') ||
		lower.includes('pexels')
	) {
		return 'global-stock';
	}
	return 'global-trend';
}

function buildBalancedMarketplaceLinks(keywordKo: string, keywordEn: string): TrendSourceLink[] {
	const ko = encodeURIComponent(keywordKo.trim());
	const en = encodeURIComponent(keywordEn.trim());
	return [
		{
			title: `🇰🇷 네이버 트렌드/포스트 검색: "${keywordKo}"`,
			url: `https://search.naver.com/search.naver?where=view&query=${ko}`,
			channelType: 'kr-trend',
		},
		{
			title: `🇰🇷 크라우드픽 국내 스톡 검색: "${keywordKo}"`,
			url: `https://www.crowdpic.net/search/${ko}`,
			channelType: 'kr-stock',
		},
		{
			title: `🌍 Adobe Stock 글로벌 영상 검색: "${keywordEn}"`,
			url: `https://stock.adobe.com/kr/search/video?k=${en}`,
			channelType: 'global-stock',
		},
		{
			title: `🌍 Shutterstock 글로벌 영상 검색: "${keywordEn}"`,
			url: `https://www.shutterstock.com/ko/video/search/${en.replace(/%20/g, '-')}`,
			channelType: 'global-stock',
		},
	];
}

async function fetchLiveTrendsWithGeminiGrounding(
	apiKey: string,
	materials: string,
	seasonHint: string,
	propMedia: {
		inlineParts: Array<{ inlineData: { mimeType: string; data: string } }>;
		urls: string[];
	},
	signal?: AbortSignal,
): Promise<{
	trendSummary: string;
	propObservationKo?: string;
	searchQueries: string[];
	groundedLinks: TrendSourceLink[];
	ideas: StockIdeaCandidate[];
}> {
	const hasPhotos = propMedia.inlineParts.length > 0;

	const prompt = `오늘 날짜는 ${seasonHint}입니다.
${
	hasPhotos
		? `첨부된 ${propMedia.inlineParts.length}장의 사진은 아이가 직접 만들거나 준비한 실제 미니멀 소품 사진입니다! 사진 속 소품의 색감, 모양, 질감, 개수를 아주 꼼꼼히 관찰해 주세요. (추가 설명: "${materials}")`
		: `사용자가 가진 만들기 재료/주제: "${materials}"`
}

Google 검색을 활용해 다음 두 영역의 최신 유행 키워드와 영상 배경 트렌드를 균형 있게 조사하세요:
1) 국내 채널 (네이버 블로그/트렌드, 카카오/브런치, 클립아트코리아, 크라우드픽 등 한국의 시즌·감성·디자인 트렌드)
2) 해외 채널 (Adobe Stock Creative Trends, Shutterstock footage trends, 글로벌 미니멀 오브제/모션 배경 트렌드)

조사한 실제 트렌드와 ${hasPhotos ? '사진 속 실제 소품의 특징' : '소품 재료'}을 바탕으로, 10살 아이도 책상 위에서 스마트폰 카메라 움직임만으로 재미있게 찍을 수 있는 **서로 완전히 다른 컨셉의 촬영 콘티 3가지**를 구성해 주세요:
- 1번 콘티: [컨셉 1 · 포근한 감성 여백] — 자막 넣기 좋은 잔잔하고 부드러운 수평/눈높이 무빙
- 2번 콘티: [컨셉 2 · 빛과 그림자·회전 리듬] — 스탠드 조명 그림자나 위에서 내려다보며 돌리는 참신한 탑뷰/회전 무빙
- 3번 콘티: [컨셉 3 · 미니어처 이야기 모험] — 소품 사이로 다가가거나 앞뒤 원근감을 살린 생동감 넘치는 스토리 무빙

반드시 아래 JSON 형식으로만 응답하세요 (마크다운 코드블록 없이 순수 JSON 객체만 출력):

{
  "propObservationKo": "${hasPhotos ? '우와! 사진 속 소품의 색감과 모양 특징을 칭찬하며 짚어주는 다정한 한 문장' : ''}",
  "trendSummary": "요즘 국내외에서 어떤 감성과 키워드가 유행하는지 10살 아이도 이해하기 쉬운 2문장 요약",
  "ideas": [
    {
      "id": "idea-1",
      "conceptBadge": "컨셉 1 · 포근한 감성 여백",
      "title": "아이 눈높이의 신나는 콘티 제목",
      "summary": "어떤 장면인지 쉬운 한 줄 설명",
      "propTip": "소품을 책상 어디에 어떻게 놓으면 예쁜지 쉬운 설명",
      "cameraMission": "전문 용어 없이 10살 아이가 스마트폰을 어떻게 잡고 몇 초 동안 어떻게 움직일지 구체적인 미션",
      "copySpaceTip": "글씨를 넣을 빈자리(여백)를 어느 쪽에 얼마나 비워둘지 쉬운 설명",
      "storyboardFrames": [
        { "stepLabel": "1컷 · 시작 준비", "actionKo": "소품과 스마트폰 첫 위치 잡기 (쉬운 한 줄)", "durationSec": "준비" },
        { "stepLabel": "2컷 · 카메라 무빙", "actionKo": "어느 방향으로 어떻게 움직이는지 핵심 액션", "durationSec": "0~5초" },
        { "stepLabel": "3컷 · 여백 마무리", "actionKo": "빈자리를 남기며 잠깐 멈춰 마무리하기", "durationSec": "5~8초" }
      ],
      "voiceGuideScript": "실제 사람이 옆에서 신나고 다정하게 말하듯 자연스러운 구어체 호흡(쉼표, 물음표, 느낌표 활용, 숫자는 '8초' 대신 '팔 초'처럼 한글 발음 표기)으로 작성한 3~4문장의 촬영 코칭 대본",
      "trendReason": "왜 요즘 국내(네이버/국내스톡)와 해외(Adobe/Shutterstock)에서 이 영상이 잘 팔리는지 쉬운 이유",
      "searchKeywordKo": "국내 스톡 검증용 핵심 한글 검색어 (2~3단어)",
      "searchKeywordEn": "해외 스톡 검증용 핵심 영문 검색어 (2~3 words)",
      "krTitle": "국내 스톡 업로드용 깔끔한 한글 제목",
      "krTags": "쉼표로 구분된 한글 검색 태그 25개",
      "enTitle": "Commercial SEO English Title for Adobe Stock and Shutterstock",
      "enTags": "comma-separated 35 English commercial stock tags"
    }
  ]
}`;

	const res = await fetch(
		`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
		{
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				contents: [
					{
						role: 'user',
						parts: [...propMedia.inlineParts, { text: prompt }],
					},
				],
				tools: [{ google_search: {} }],
				generationConfig: {
					temperature: 0.65,
				},
			}),
			signal,
		},
	);

	if (!res.ok) {
		throw new Error(`Gemini Search Grounding HTTP ${res.status}`);
	}

	const json = (await res.json()) as GeminiGroundingResponse;
	const candidate = json.candidates?.[0];
	const rawText = candidate?.content?.parts?.map((p) => p.text ?? '').join('\n') ?? '';
	const groundingMeta = candidate?.groundingMetadata;

	const groundedLinks: TrendSourceLink[] = [];
	const seenUrls = new Set<string>();
	for (const chunk of groundingMeta?.groundingChunks ?? []) {
		const uri = chunk.web?.uri;
		const title = chunk.web?.title || '실시간 트렌드 참고 웹페이지';
		if (uri && !seenUrls.has(uri)) {
			seenUrls.add(uri);
			groundedLinks.push({
				title,
				url: uri,
				channelType: classifySourceChannel(uri, title),
			});
		}
	}

	const jsonMatch = rawText.match(/\{[\s\S]*\}/);
	if (!jsonMatch) {
		throw new Error('Could not parse structured ideas JSON from grounded response');
	}

	const parsed = JSON.parse(jsonMatch[0]) as {
		propObservationKo?: string;
		trendSummary?: string;
		ideas?: Array<{
			id?: string;
			conceptBadge?: string;
			title: string;
			summary: string;
			propTip: string;
			cameraMission: string;
			copySpaceTip: string;
			storyboardFrames?: StoryboardFrame[];
			voiceGuideScript: string;
			trendReason: string;
			searchKeywordKo?: string;
			searchKeywordEn?: string;
			krTitle: string;
			krTags: string;
			enTitle: string;
			enTags: string;
		}>;
	};

	const defaultConceptBadges = [
		'컨셉 1 · 포근한 감성 여백',
		'컨셉 2 · 빛과 그림자·회전 리듬',
		'컨셉 3 · 미니어처 이야기 모험',
	];

	const ideas: StockIdeaCandidate[] = (parsed.ideas ?? []).slice(0, 3).map((item, idx) => {
		const kwKo = item.searchKeywordKo || '미니멀 소품 배경';
		const kwEn = item.searchKeywordEn || 'minimalist handmade prop background';
		const marketLinks = buildBalancedMarketplaceLinks(kwKo, kwEn);
		const matchingGrounded = groundedLinks.slice(idx * 2, idx * 2 + 2);

		return {
			id: `idea_${Date.now().toString(36)}_${idx + 1}`,
			conceptBadge: item.conceptBadge || defaultConceptBadges[idx] || `컨셉 ${idx + 1}`,
			title: item.title,
			summary: item.summary,
			propTip: item.propTip,
			cameraMission: item.cameraMission,
			copySpaceTip: item.copySpaceTip,
			storyboardFrames: item.storyboardFrames ?? [],
			propImageUrls: propMedia.urls,
			voiceGuideScript: item.voiceGuideScript,
			trendReason: item.trendReason,
			sources: [...matchingGrounded, ...marketLinks],
			krTitle: item.krTitle,
			krTags: item.krTags,
			enTitle: item.enTitle,
			enTags: item.enTags,
		};
	});

	return {
		trendSummary:
			parsed.trendSummary ??
			'국내(네이버·크라우드픽)와 해외(Adobe Stock·Shutterstock)의 최신 시즌·미니멀 오브제 트렌드를 반영했어요!',
		propObservationKo: parsed.propObservationKo,
		searchQueries: groundingMeta?.webSearchQueries ?? [],
		groundedLinks: groundedLinks.slice(0, 6),
		ideas,
	};
}

export const exploreStockNiches = defineTool({
	name: 'explore_stock_niches',
	description:
		'Analyze uploaded prop photos (when propBatchId is provided) and/or material descriptions using Gemini Multimodal + Google Search Grounding (domestic Naver/Crowdpic + global Adobe Stock/Shutterstock) to create a 3-concept storyboard slideshow with contrasting shooting concepts, public trend verification URLs, and voice guide scripts.',
	input: v.object({
		materials: v.string(),
		propBatchId: v.optional(v.string()),
		lightingOrPlace: v.optional(v.string()),
		avoidPastThemes: v.optional(v.array(v.string())),
	}),
	timeoutMs: 40_000,
	async run({ data, signal }) {
		const b = getBindings();
		const normalized = data.materials.toLowerCase();
		const detectedRisks = RISKY_KEYWORDS.filter((kw) => normalized.includes(kw));

		const copyrightSafety =
			detectedRisks.length > 0
				? {
						safe: false,
						detectedTerms: detectedRisks,
						advice:
							'잠깐! 유명 캐릭터 피규어나 브랜드 로고가 화면에 나오면 스톡 사이트 심사에 통과할 수 없어요. 우리가 직접 클레이나 종이, 나무 블록으로 만든 나만의 모양으로 바꿔서 찍어볼까요?',
					}
				: {
						safe: true,
						detectedTerms: [] as string[],
						advice:
							'직접 손으로 만든 순수 미니멀 소품이라 저작권 걱정 없이 국내외 어디든 안전하게 올릴 수 있어요!',
					};

		const propMedia = await loadPropImagesFromR2(b.SFX_BUCKET, data.propBatchId);
		const todayStr = new Date().toISOString().slice(0, 10);

		if (b.GEMINI_API_KEY) {
			try {
				const live = await fetchLiveTrendsWithGeminiGrounding(
					b.GEMINI_API_KEY,
					data.materials,
					todayStr,
					propMedia,
					signal,
				);
				return {
					output: {
						mode: 'live-grounded-trends',
						analyzedMaterials: data.materials,
						propImageUrls: propMedia.urls,
						propObservationKo: live.propObservationKo ?? '',
						copyrightSafety,
						trendSummary: live.trendSummary,
						searchQueriesUsed: live.searchQueries,
						publicTrendSources: live.groundedLinks,
						ideas: live.ideas,
					},
				};
			} catch (err) {
				console.warn('Gemini grounding fallback:', err);
			}
		}

		const fallbackLinks = buildBalancedMarketplaceLinks(
			'미니멀 소품 감성 배경',
			'minimalist handmade prop copy space',
		);
		const fallbackIdeas: StockIdeaCandidate[] = [
			{
				id: `idea_${Date.now().toString(36)}_1`,
				conceptBadge: '컨셉 1 · 포근한 감성 여백',
				title: '구름처럼 스르륵 지나가는 눈높이 슬라이드',
				summary: '만든 소품 옆으로 스마트폰이 천천히 미끄러지듯 지나가는 감성 배경 영상이에요.',
				propTip: '소품을 책상 왼쪽 아래에 놓고, 바닥에는 깨끗한 색종이나 도화지를 깔아줘!',
				cameraMission:
					'스마트폰을 책상 바닥에 딱 붙여서 소품이랑 눈높이를 맞춘 다음, 왼쪽에서 오른쪽으로 팔 초 동안 거북이처럼 아주 천천히 옆으로 밀어봐!',
				copySpaceTip: '오른쪽 절반(40%)은 사람들이 제목 글씨를 넣을 수 있게 아무것도 놓지 말고 비워두자!',
				storyboardFrames: [
					{ stepLabel: '1컷 · 시작 준비', actionKo: '소품을 왼쪽 아래에 두고 눈높이 맞추기', durationSec: '준비' },
					{ stepLabel: '2컷 · 수평 슬라이드', actionKo: '오른쪽으로 거북이처럼 스르륵 밀기', durationSec: '0~5초' },
					{ stepLabel: '3컷 · 여백 마무리', actionKo: '오른쪽 빈자리를 보여주며 멈추기', durationSec: '5~8초' },
				],
				propImageUrls: propMedia.urls,
				voiceGuideScript:
					'자, 첫 번째 촬영을 시작해 볼까? 스마트폰을 책상 바닥에 살짝 대고, 소품이랑 눈높이를 맞춰봐. 준비됐으면 하나, 둘, 셋! 팔 초 동안 오른쪽으로 아주 천천히 미끄러지듯 스윽 밀어주는 거야!',
				trendReason:
					'국내 브이로그·카드뉴스 배경과 해외 프레젠테이션 타이틀 화면에서 글씨 넣기 좋은 미니멀 실사 여백 영상이 꾸준히 인기예요!',
				sources: fallbackLinks,
				krTitle: '파스텔 배경 위 미니멀 핸드메이드 소품 수평 슬라이드 여백 영상',
				krTags:
					'미니멀소품, 핸드메이드, 감성배경, 여백배경, 카피스페이스, 카메라무빙, 슬로모션, 타이틀배경, 브이로그배경, 종이공예, 클레이소품, 파스텔톤, 심플배경, 테이블탑, 오브제',
				enTitle: 'Minimalist Handmade Prop Smooth Horizontal Camera Slide with Copy Space',
				enTags:
					'minimalist, handmade prop, copy space, smooth camera slide, pastel background, tabletop video, craft object, title backdrop, calm aesthetic, slow motion, clean background, creative concept',
			},
			{
				id: `idea_${Date.now().toString(36)}_2`,
				conceptBadge: '컨셉 2 · 빛과 그림자·회전 리듬',
				title: '빙글빙글 길어지는 그림자 시계 놀이',
				summary: '스탠드 조명으로 긴 그림자를 만들고 위에서 천천히 회전하며 찍는 감각적인 루프 영상이에요.',
				propTip: '책상 스탠드를 소품 옆쪽에서 낮게 비춰서 멋지고 긴 그림자가 생기게 해줘!',
				cameraMission:
					'소품 바로 위에서 아래로 내려다보면서, 스마트폰을 시계 방향으로 육 초 동안 아주 부드럽게 구십 도 돌려봐!',
				copySpaceTip: '소품은 화면 한쪽 모서리에 두고, 그림자가 뻗어나가는 반대쪽 공간을 넓게 비워두자!',
				storyboardFrames: [
					{ stepLabel: '1컷 · 조명 세팅', actionKo: '옆에서 스탠드를 켜고 긴 그림자 만들기', durationSec: '준비' },
					{ stepLabel: '2컷 · 탑뷰 회전', actionKo: '위에서 내려다보며 시계 방향으로 돌리기', durationSec: '0~4초' },
					{ stepLabel: '3컷 · 그림자 여백', actionKo: '긴 그림자와 빈 배경을 남기며 마무리', durationSec: '4~6초' },
				],
				propImageUrls: propMedia.urls,
				voiceGuideScript:
					'이번엔 그림자 놀이를 해볼까? 책상 스탠드를 옆에서 비춰서 긴 그림자를 만들어 봐! 이제 위에서 아래를 내려다보면서, 시계 바늘처럼 육 초 동안 천천히 스마트폰을 돌려보는 거야. 그림자가 살아 움직이는 것처럼 정말 멋질 거야!',
				trendReason:
					'해외 IT·디자인 브랜드 쇼츠와 국내 감성 릴스 배경으로 그림자가 움직이는 탑뷰 오브제 영상 수요가 높아요!',
				sources: fallbackLinks,
				krTitle: '긴 그림자가 움직이는 미니멀 오브제 탑뷰 회전 감성 배경',
				krTags:
					'탑뷰촬영, 그림자연출, 미니멀오브제, 회전무빙, 감성릴스, 디자인배경, 핸드메이드, 여백영상, 카피스페이스, 크리에이티브, 조명연출, 테이블탑',
				enTitle: 'Top Down Rotating Minimalist Craft Object Casting Long Moving Shadow',
				enTags:
					'top down, flatlay video, long shadow, rotating camera, minimalist object, handmade craft, creative backdrop, social media loop, copy space, artistic lighting',
			},
			{
				id: `idea_${Date.now().toString(36)}_3`,
				conceptBadge: '컨셉 3 · 미니어처 이야기 모험',
				title: '작은 소품 마을로 들어가는 거인 카메라',
				summary: '앞쪽 소품 옆을 스치며 뒤쪽 주인공 소품으로 천천히 다가가는 입체감 넘치는 영상이에요.',
				propTip: '소품이 두세 개라면 하나는 앞쪽 왼쪽에, 주인공 소품은 조금 뒤쪽 가운데에 떨어뜨려 놓아줘!',
				cameraMission:
					'스마트폰을 낮게 들고 앞쪽 소품 옆을 아슬아슬하게 지나가면서 뒤쪽 주인공 소품을 향해 칠 초 동안 천천히 앞으로 다가가 봐!',
				copySpaceTip: '주인공 소품 위쪽 하늘 배경을 화면의 35% 이상 넉넉하게 비워두면 제목 넣기 딱 좋아!',
				storyboardFrames: [
					{ stepLabel: '1컷 · 앞뒤 배치', actionKo: '소품을 앞뒤로 거리감 있게 놓기', durationSec: '준비' },
					{ stepLabel: '2컷 · 앞으로 전진', actionKo: '앞 소품 옆을 스치며 주인공에게 다가가기', durationSec: '0~5초' },
					{ stepLabel: '3컷 · 주인공 클로즈업', actionKo: '위쪽 빈자리를 남기고 또렷하게 멈추기', durationSec: '5~7초' },
				],
				propImageUrls: propMedia.urls,
				voiceGuideScript:
					'세 번째는 진짜 영화감독처럼 찍어볼까? 소품을 앞뒤로 살짝 떨어뜨려 놓아봐! 스마트폰을 낮게 들고 앞쪽 소품 옆을 스르륵 지나가면서, 뒤쪽 주인공 소품에게 칠 초 동안 천천히 다가가는 거야! 마치 소품 나라로 여행을 떠나는 것 같지?',
				trendReason:
					'AI 영상이 따라 하기 힘든 진짜 렌즈만의 앞뒤 입체감(원근감)이 살아있어 상업 광고 인트로로 인기가 많아요!',
				sources: fallbackLinks,
				krTitle: '입체감 있는 미니멀 핸드메이드 소품 로우앵글 전진 무빙 인트로 배경',
				krTags:
					'로우앵글, 전진무빙, 입체감, 미니어처느낌, 핸드메이드소품, 스토리텔링, 인트로영상, 여백배경, 카피스페이스, 감성오브제, 실사스톡',
				enTitle: 'Low Angle Push In Through Foreground Craft Prop to Minimalist Hero Object',
				enTags:
					'low angle push in, foreground depth, parallax camera move, handmade miniature prop, storytelling background, copy space, optical depth of field, commercial intro',
			},
		];

		return {
			output: {
				mode: 'curated-with-public-links',
				analyzedMaterials: data.materials,
				propImageUrls: propMedia.urls,
				propObservationKo:
					propMedia.urls.length > 0
						? `올려준 소품 사진 ${propMedia.urls.length}장을 바탕으로 서로 다른 매력의 촬영 콘티 3가지를 슬라이드 쇼로 준비했어요!`
						: '',
				copyrightSafety,
				trendSummary:
					'국내(네이버·크라우드픽)와 해외(Adobe Stock·Shutterstock)에서 바로 검증할 수 있는 스톡 검색 링크와 함께 서로 다른 3가지 컨셉의 콘티를 준비했어요!',
				searchQueriesUsed: [] as string[],
				publicTrendSources: fallbackLinks,
				ideas: fallbackIdeas,
			},
		};
	},
});
