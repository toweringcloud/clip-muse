import type { VoiceOptionItem } from './types.ts';

/**
 * 12 distinct, kid-friendly personas (6 female + 6 male).
 * Zero repetitive filler ("한국어 추천", "기본 목소리", "언니/오빠/선생님" spam removed).
 * Each voice has a vivid, 1-second-readable character persona!
 */
export const CURATED_YOUTH_KOREAN_VOICES: VoiceOptionItem[] = [
	// ── 여자 목소리 (6인 6색 페르소나) ──────────────────────────────────
	{
		voiceId: '3TIJuP53f43TXi08ZJE1',
		name: '지애',
		category: 'curated-ko',
		gender: 'female',
		isCustomOrKorean: true,
		badgeKo: '통통 튀는 브이로그 유튜버',
		previewUrl:
			'https://storage.googleapis.com/eleven-public-prod/database/workspace/6ce5b4a2de2540a0bd4230d526df037e/voices/3TIJuP53f43TXi08ZJE1/082b0591-ae43-4323-b014-a17a815f18f4.mp3',
	},
	{
		voiceId: 'FlTCaRuQTEteyZKQYHfy',
		name: '미래',
		category: 'curated-ko',
		gender: 'female',
		isCustomOrKorean: true,
		badgeKo: '신나게 칭찬해 주는 미술쌤',
		previewUrl:
			'https://storage.googleapis.com/eleven-public-prod/database/workspace/f546275ca1954d0d8d82e0ab84677450/voices/FlTCaRuQTEteyZKQYHfy/b207c114-693d-4d8b-8c0a-da14a4c1577b.mp3',
	},
	{
		voiceId: 'XfOUWwmaVeeoarsTYigF',
		name: '아진',
		category: 'curated-ko',
		gender: 'female',
		isCustomOrKorean: true,
		badgeKo: '솜사탕처럼 달콤하고 상큼함',
		previewUrl:
			'https://storage.googleapis.com/eleven-public-prod/database/workspace/0af83b5416a94fe3b94964c750ccc8d1/voices/XfOUWwmaVeeoarsTYigF/04449478-11bc-43ae-874f-0154e04d9035.mp3',
	},
	{
		voiceId: 'QPFsEL6IBxlT15xfiD6C',
		name: '하나',
		category: 'curated-ko',
		gender: 'female',
		isCustomOrKorean: true,
		badgeKo: '귀에 쏙쏙 들어오는 또렷한 발음',
		previewUrl:
			'https://storage.googleapis.com/eleven-public-prod/database/user/vzWMEyrIehVR75XilzkhSybvLqz2/voices/QPFsEL6IBxlT15xfiD6C/fcbe4575-81fe-42ca-b0a0-9bc2df5d643b.mp3',
	},
	{
		voiceId: 'Lb7qkOn5hF8p7qfCDH8q',
		name: '애니',
		category: 'curated-ko',
		gender: 'female',
		isCustomOrKorean: true,
		badgeKo: '동화책 읽어주듯 포근하고 다정함',
		previewUrl:
			'https://storage.googleapis.com/eleven-public-prod/database/user/uCZIBaCFFuVC5tvqFpQHxcdIjrg1/voices/Lb7qkOn5hF8p7qfCDH8q/b580838d-dcfd-4d25-b555-bc47068dcf5f.mp3',
	},
	{
		voiceId: 'cgSgspJ2msm6clMCkdW9',
		name: '제시카',
		category: 'curated-ko',
		gender: 'female',
		isCustomOrKorean: true,
		badgeKo: '장난기 가득 귀여운 단짝 친구',
		previewUrl: null,
	},

	// ── 남자 목소리 (6인 6색 페르소나) ──────────────────────────────────
	{
		voiceId: 'MBl9MljwhAX4ujkgRKvb',
		name: '류',
		category: 'curated-ko',
		gender: 'male',
		isCustomOrKorean: true,
		badgeKo: '텐션 높은 쇼츠 크리에이터',
		previewUrl:
			'https://storage.googleapis.com/eleven-public-prod/database/workspace/cc2f2c368699463db3e8ce20940f5459/voices/MBl9MljwhAX4ujkgRKvb/39109167-993a-46c5-8333-6ca4e56173a2.mp3',
	},
	{
		voiceId: 'IQt4I2Udet4gAwcFGAlU',
		name: '오키',
		category: 'curated-ko',
		gender: 'male',
		isCustomOrKorean: true,
		badgeKo: '만화 속 익살꾸러기 캐릭터',
		previewUrl:
			'https://storage.googleapis.com/eleven-public-prod/database/workspace/61dc0d9d5edc43b78aedacc4bd9c6bb7/voices/IQt4I2Udet4gAwcFGAlU/EjwW4g6LwLw1F1dW9Zes.mp3',
	},
	{
		voiceId: 'fRVnc0aOA0UgewWZM2tZ',
		name: '포고',
		category: 'curated-ko',
		gender: 'male',
		isCustomOrKorean: true,
		badgeKo: '에너지 넘치는 씩씩한 체육쌤',
		previewUrl:
			'https://storage.googleapis.com/eleven-public-prod/database/workspace/a3785ab1a52e4af8ae2aafa62cb044fa/voices/fRVnc0aOA0UgewWZM2tZ/C5liSY2YjqZWE8fz0rhv.mp3',
	},
	{
		voiceId: '1W00IGEmNmwmsDeYy7ag',
		name: '크리스',
		category: 'curated-ko',
		gender: 'male',
		isCustomOrKorean: true,
		badgeKo: '시원시원한 모험 이야기꾼',
		previewUrl:
			'https://storage.googleapis.com/eleven-public-prod/database/workspace/51af31d94f3a4471a02cc10722d4573a/voices/1W00IGEmNmwmsDeYy7ag/eJXmbRKE1LXNxlAJDQcF.mp3',
	},
	{
		voiceId: 'xRBTYoVpYsYZeuj3j8Tc',
		name: '치우',
		category: 'curated-ko',
		gender: 'male',
		isCustomOrKorean: true,
		badgeKo: '옆에서 차근차근 알려주는 다정함',
		previewUrl:
			'https://storage.googleapis.com/eleven-public-prod/database/workspace/ea5c88af956d4715b5b2c8203045231c/voices/xRBTYoVpYsYZeuj3j8Tc/jlSD0Du91GXik5b7rzv0.mp3',
	},
	{
		voiceId: 'TX3LPaxmHKxFdv7VOQHJ',
		name: '리암',
		category: 'curated-ko',
		gender: 'male',
		isCustomOrKorean: true,
		badgeKo: '자신감 넘치는 게임 캐스터',
		previewUrl: null,
	},
];
