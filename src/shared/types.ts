export interface TrendSourceLink {
	[key: string]: string;
	title: string;
	url: string;
	channelType: 'kr-trend' | 'kr-stock' | 'global-trend' | 'global-stock';
}

export interface StoryboardFrame {
	[key: string]: string;
	stepLabel: string;
	actionKo: string;
	durationSec: string;
}

export interface StockIdeaCandidate {
	[key: string]: string | TrendSourceLink[] | StoryboardFrame[] | string[] | undefined;
	id: string;
	conceptBadge?: string;
	title: string;
	summary: string;
	propTip: string;
	cameraMission: string;
	copySpaceTip: string;
	storyboardFrames?: StoryboardFrame[];
	propImageUrls?: string[];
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
	extra_json?: string;
	kr_title: string;
	kr_tags: string;
	en_title: string;
	en_tags: string;
	created_at: string;
}

export interface VoiceTuningSettings {
	preset: 'natural' | 'lively' | 'calm' | 'custom';
	modelId: 'eleven_v3' | 'eleven_multilingual_v2';
	stability: number; // 0.25 .. 0.85 (lower = more expressive/human, higher = steadier)
	similarityBoost: number; // 0.60 .. 0.95
	style: number; // 0.00 .. 0.45
	speed: number; // 0.85 .. 1.15
}

export const DEFAULT_VOICE_TUNING: VoiceTuningSettings = {
	preset: 'natural',
	modelId: 'eleven_v3',
	stability: 0.42,
	similarityBoost: 0.8,
	style: 0.15,
	speed: 0.96,
};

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
	idea_title: string;
	created_at: string;
}
