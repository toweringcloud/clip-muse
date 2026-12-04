import { defineTool } from '@flue/runtime';
import * as v from 'valibot';

function getElevenLabsApiKey(): string | undefined {
	if (typeof process !== 'undefined' && process.env?.ELEVENLABS_API_KEY) {
		return process.env.ELEVENLABS_API_KEY;
	}
	return undefined;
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

export const generateSfx = defineTool({
	name: 'generate_sfx',
	description:
		'Generate a matching minimalist sound effect (SFX) for the prop texture and camera movement using ElevenLabs Sound Generation API. If ELEVENLABS_API_KEY is not configured yet, returns a ready-to-use SFX prompt preset and Foley recording tip.',
	input: v.object({
		promptEn: v.string(),
		durationSeconds: v.optional(v.number()),
		sceneLabelKo: v.string(),
	}),
	timeoutMs: 25_000,
	async run({ data, signal }) {
		const apiKey = getElevenLabsApiKey();
		const duration = Math.min(Math.max(data.durationSeconds ?? 5, 2), 10);

		if (!apiKey) {
			return {
				output: {
					mode: 'preset-preview' as const,
					sceneLabelKo: data.sceneLabelKo,
					sfxPromptEn: data.promptEn,
					durationSeconds: duration,
					audioDataUrl: null,
					foleyTipKo:
						'현재 ElevenLabs API 키가 연결되지 않아 프롬프트 프리셋 모드로 동작했어요! 촬영할 때 주변 TV/선풍기를 끄고 종이나 나무가 스치는 실제 소리를 조용히 같이 녹음하면 스톡 구매자 선호도가 올라갑니다.',
				},
			};
		}

		const response = await fetch('https://api.elevenlabs.io/v1/sound-generation', {
			method: 'POST',
			headers: {
				'xi-api-key': apiKey,
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({
				text: data.promptEn,
				duration_seconds: duration,
				prompt_influence: 0.45,
			}),
			signal,
		});

		if (!response.ok) {
			const errorBody = await response.text().catch(() => '');
			return {
				output: {
					mode: 'api-fallback' as const,
					sceneLabelKo: data.sceneLabelKo,
					sfxPromptEn: data.promptEn,
					durationSeconds: duration,
					audioDataUrl: null,
					foleyTipKo: `ElevenLabs API 응답 확인 필요 (${response.status}): ${errorBody.slice(0, 120)}. 대신 위 영문 SFX 프롬프트를 그대로 활용할 수 있습니다.`,
				},
			};
		}

		const audioBuffer = await response.arrayBuffer();
		const base64Audio = arrayBufferToBase64(audioBuffer);

		return {
			output: {
				mode: 'live-elevenlabs' as const,
				sceneLabelKo: data.sceneLabelKo,
				sfxPromptEn: data.promptEn,
				durationSeconds: duration,
				audioDataUrl: `data:audio/mpeg;base64,${base64Audio}`,
				foleyTipKo: 'ElevenLabs API로 맞춤 효과음(MP3)이 생성되었어요! 채팅 화면의 오디오 플레이어에서 바로 들어보고 다운로드할 수 있습니다.',
			},
		};
	},
});
