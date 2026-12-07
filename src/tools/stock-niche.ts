import { defineTool } from '@flue/runtime';
import * as v from 'valibot';
import { getBindings } from '../shared/runtime-env.ts';
import type { StockIdeaCandidate, TrendSourceLink } from '../shared/types.ts';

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
	signal?: AbortSignal,
): Promise<{
	trendSummary: string;
	searchQueries: string[];
	groundedLinks: TrendSourceLink[];
	ideas: StockIdeaCandidate[];
}> {
	const prompt = `오늘 날짜는 ${seasonHint}입니다.
사용자가 가진 만들기 재료/주제: "${materials}"

Google 검색을 활용해 다음 두 영역의 최신 유행 키워드와 영상 배경 트렌드를 균형 있게 조사하세요:
1) 국내 채널 (네이버 블로그/트렌드, 카카오/브런치, 클립아트코리아, 크라우드픽 등 한국의 시즌·감성·디자인 트렌드)
2) 해외 채널 (Adobe Stock Creative Trends, Shutterstock footage trends, 글로벌 미니멀 오브제/모션 배경 트렌드)

조사한 실제 트렌드를 바탕으로, 10살 아이도 책상 위에서 직접 만든 미니멀 소품과 스마트폰 카메라 움직임만으로 쉽고 재밌게 찍을 수 있는 스톡 영상 아이디어 3가지를 아래 JSON 형식으로만 응답하세요 (마크다운 코드블록 없이 순수 JSON 객체만 출력):

{
  "trendSummary": "요즘 국내외에서 어떤 감성과 키워드가 유행하는지 10살 아이도 이해하기 쉬운 2문장 요약",
  "ideas": [
    {
      "id": "idea-1",
      "title": "아이 눈높이의 신나는 제목 (예: 구름 사이로 미끄러지는 종이 별)",
      "summary": "어떤 장면인지 쉬운 한 줄 설명",
      "propTip": "소품을 책상 어디에 어떻게 놓으면 예쁜지 쉬운 설명",
      "cameraMission": "전문 용어 없이 10살 아이가 스마트폰을 어떻게 잡고 몇 초 동안 어떻게 움직일지 구체적인 미션",
      "copySpaceTip": "글씨를 넣을 빈자리(여백)를 어느 쪽에 얼마나 비워둘지 쉬운 설명",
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
				contents: [{ role: 'user', parts: [{ text: prompt }] }],
				tools: [{ google_search: {} }],
				generationConfig: {
					temperature: 0.6,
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

	// Extract JSON object from model output safely
	const jsonMatch = rawText.match(/\{[\s\S]*\}/);
	if (!jsonMatch) {
		throw new Error('Could not parse structured ideas JSON from grounded response');
	}

	const parsed = JSON.parse(jsonMatch[0]) as {
		trendSummary?: string;
		ideas?: Array<{
			id?: string;
			title: string;
			summary: string;
			propTip: string;
			cameraMission: string;
			copySpaceTip: string;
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

	const ideas: StockIdeaCandidate[] = (parsed.ideas ?? []).slice(0, 3).map((item, idx) => {
		const kwKo = item.searchKeywordKo || '미니멀 소품 배경';
		const kwEn = item.searchKeywordEn || 'minimalist handmade prop background';
		const marketLinks = buildBalancedMarketplaceLinks(kwKo, kwEn);
		const matchingGrounded = groundedLinks.slice(idx * 2, idx * 2 + 2);

		return {
			id: `idea_${Date.now().toString(36)}_${idx + 1}`,
			title: item.title,
			summary: item.summary,
			propTip: item.propTip,
			cameraMission: item.cameraMission,
			copySpaceTip: item.copySpaceTip,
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
		searchQueries: groundingMeta?.webSearchQueries ?? [],
		groundedLinks: groundedLinks.slice(0, 6),
		ideas,
	};
}

export const exploreStockNiches = defineTool({
	name: 'explore_stock_niches',
	description:
		'Search real-time domestic (Naver, Kakao/Brunch, ClipartKorea, Crowdpic) and global (Adobe Stock, Shutterstock) stock video trends using Gemini Google Search Grounding, verify copyright safety, and return 3 child-friendly minimalist prop × camera movement ideas with public verification web URLs and voice guide scripts.',
	input: v.object({
		materials: v.string(),
		lightingOrPlace: v.optional(v.string()),
		avoidPastThemes: v.optional(v.array(v.string())),
	}),
	timeoutMs: 35_000,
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

		const todayStr = new Date().toISOString().slice(0, 10);

		if (b.GEMINI_API_KEY) {
			try {
				const live = await fetchLiveTrendsWithGeminiGrounding(
					b.GEMINI_API_KEY,
					data.materials,
					todayStr,
					signal,
				);
				return {
					output: {
						mode: 'live-grounded-trends',
						analyzedMaterials: data.materials,
						copyrightSafety,
						trendSummary: live.trendSummary,
						searchQueriesUsed: live.searchQueries,
						publicTrendSources: live.groundedLinks,
						ideas: live.ideas,
					},
				};
			} catch (err) {
				// Fallback gracefully with real public marketplace URLs if live grounding times out
				console.warn('Gemini grounding fallback:', err);
			}
		}

		const fallbackLinks = buildBalancedMarketplaceLinks('미니멀 소품 감성 배경', 'minimalist handmade prop copy space');
		const fallbackIdeas: StockIdeaCandidate[] = [
			{
				id: `idea_${Date.now().toString(36)}_1`,
				title: '구름처럼 스르륵 지나가는 눈높이 슬라이드',
				summary: '만든 소품 옆으로 스마트폰이 천천히 미끄러지듯 지나가는 감성 배경 영상이에요.',
				propTip: '소품을 책상 왼쪽 아래에 놓고, 바닥에는 깨끗한 색종이나 도화지를 깔아줘!',
				cameraMission:
					'스마트폰을 책상 바닥에 딱 붙여서 소품이랑 눈높이를 맞춘 다음, 왼쪽에서 오른쪽으로 8초 동안 거북이처럼 아주 천천히 옆으로 밀어봐!',
				copySpaceTip: '오른쪽 절반(40%)은 사람들이 제목 글씨를 넣을 수 있게 아무것도 놓지 말고 비워두자!',
				voiceGuideScript:
					'자, 이제 촬영 시작해 볼까? 스마트폰을 책상 바닥에 살짝 대고 소품이랑 눈을 맞춰봐. 준비됐으면 하나, 둘, 셋! 8초 동안 오른쪽으로 아주 천천히 미끄러지듯 스윽 밀어주는 거야. 흔들리지 않게 숨도 살살 쉬어봐, 정말 멋지게 찍히고 있어!',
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
		];

		return {
			output: {
				mode: 'curated-with-public-links',
				analyzedMaterials: data.materials,
				copyrightSafety,
				trendSummary:
					'국내(네이버·크라우드픽)와 해외(Adobe Stock·Shutterstock)에서 바로 검증할 수 있는 스톡 검색 링크와 함께 추천 아이디어를 준비했어요!',
				searchQueriesUsed: [] as string[],
				publicTrendSources: fallbackLinks,
				ideas: fallbackIdeas,
			},
		};
	},
});
