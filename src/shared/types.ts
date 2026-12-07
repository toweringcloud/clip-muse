export interface TrendSourceLink {
	[key: string]: string;
	title: string;
	url: string;
	channelType: 'kr-trend' | 'kr-stock' | 'global-trend' | 'global-stock';
}

export interface StockIdeaCandidate {
	[key: string]: string | TrendSourceLink[];
	id: string;
	title: string;
	summary: string;
	propTip: string;
	cameraMission: string;
	copySpaceTip: string;
	voiceGuideScript: string;
	trendReason: string;
	sources: TrendSourceLink[];
	krTitle: string;
	krTags: string;
	enTitle: string;
	enTags: string;
}

export interface SfxVariationOption {
	[key: string]: string | number;
	optionId: string;
	badge: string;
	labelKo: string;
	descriptionKo: string;
	promptEn: string;
	durationSeconds: number;
	estimatedCredits: number;
}

export interface SavedIdeaRow {
	id: string;
	title: string;
	summary: string;
	prop_tip: string;
	camera_mission: string;
	copy_space_tip: string;
	voice_guide_script: string;
	trend_reason: string;
	sources_json: string;
	kr_title: string;
	kr_tags: string;
	en_title: string;
	en_tags: string;
	created_at: string;
}

export interface VoiceOptionItem {
	voiceId: string;
	name: string;
	category: string;
	gender: 'female' | 'male' | 'neutral';
	isCustomOrKorean: boolean;
	badgeKo: string;
	previewUrl: string | null;
}

export interface SavedSoundRow {
	id: string;
	label: string;
	prompt_en: string;
	r2_key: string;
	duration_seconds: number;
	credits_used: number;
	created_at: string;
}
