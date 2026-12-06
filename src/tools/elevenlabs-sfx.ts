import { defineTool } from '@flue/runtime';
import * as v from 'valibot';
import type { SfxVariationOption } from '../shared/types.ts';

export const proposeSfxPair = defineTool({
	name: 'propose_sfx_pair',
	description:
		'Propose 2 contrasting, cost-optimized sound effect (SFX) options for the child creator to preview and compare in the UI. Each option uses an explicit 3-second duration (120 credits each = 240 credits total, 40% cheaper than 2 auto-duration generations at 400 credits).',
	input: v.object({
		sceneTitleKo: v.string(),
		optionALabelKo: v.string(),
		optionADescriptionKo: v.string(),
		optionAPromptEn: v.string(),
		optionBLabelKo: v.string(),
		optionBDescriptionKo: v.string(),
		optionBPromptEn: v.string(),
		durationSeconds: v.optional(v.number()),
	}),
	async run({ data }) {
		// Optimal cost lock: 3.0 seconds = 120 credits per sound (40 credits/sec)
		const duration = Math.min(Math.max(data.durationSeconds ?? 3, 2), 5);
		const creditsPerOption = Math.round(duration * 40);

		const options: SfxVariationOption[] = [
			{
				optionId: `sfx_a_${Date.now().toString(36)}`,
				badge: '소리 A (포근하고 부드러운 느낌)',
				labelKo: data.optionALabelKo,
				descriptionKo: data.optionADescriptionKo,
				promptEn: data.optionAPromptEn,
				durationSeconds: duration,
				estimatedCredits: creditsPerOption,
			},
			{
				optionId: `sfx_b_${Date.now().toString(36)}`,
				badge: '소리 B (생생하고 통통 튀는 질감)',
				labelKo: data.optionBLabelKo,
				descriptionKo: data.optionBDescriptionKo,
				promptEn: data.optionBPromptEn,
				durationSeconds: duration,
				estimatedCredits: creditsPerOption,
			},
		];

		return {
			output: {
				sceneTitleKo: data.sceneTitleKo,
				costGuideKo: `최적 비용 모드 적용: 각 ${duration}초(${creditsPerOption} 크레딧) × 2종 = 들어보는 소리만 크레딧이 사용돼요! (기본 자동 모드 대비 약 40% 절약)`,
				options,
			},
		};
	},
});
