import { env as workerEnv } from 'cloudflare:workers';

export interface AppBindings {
	AI?: Ai;
	SFX_BUCKET?: R2Bucket;
	DB?: D1Database;
	CHAT_MODEL?: string;
	CLIPMUSE_MODEL?: string;
	GEMINI_API_KEY?: string;
	GOOGLE_API_KEY?: string;
	ELEVENLABS_API_KEY?: string;
	ELEVENLABS_VOICE_ID?: string;
}

export function getBindings(honoEnv?: Partial<AppBindings>): AppBindings {
	const cfEnv = (workerEnv ?? {}) as Partial<AppBindings>;
	const procEnv = (typeof process !== 'undefined' ? process.env : {}) as Record<
		string,
		string | undefined
	>;

	return {
		AI: honoEnv?.AI ?? cfEnv.AI,
		SFX_BUCKET: honoEnv?.SFX_BUCKET ?? cfEnv.SFX_BUCKET,
		DB: honoEnv?.DB ?? cfEnv.DB,
		CHAT_MODEL: honoEnv?.CHAT_MODEL ?? cfEnv.CHAT_MODEL ?? procEnv.CHAT_MODEL,
		CLIPMUSE_MODEL: honoEnv?.CLIPMUSE_MODEL ?? cfEnv.CLIPMUSE_MODEL ?? procEnv.CLIPMUSE_MODEL,
		GEMINI_API_KEY:
			honoEnv?.GEMINI_API_KEY ??
			cfEnv.GEMINI_API_KEY ??
			procEnv.GEMINI_API_KEY ??
			honoEnv?.GOOGLE_API_KEY ??
			cfEnv.GOOGLE_API_KEY ??
			procEnv.GOOGLE_API_KEY,
		ELEVENLABS_API_KEY:
			honoEnv?.ELEVENLABS_API_KEY ?? cfEnv.ELEVENLABS_API_KEY ?? procEnv.ELEVENLABS_API_KEY,
		ELEVENLABS_VOICE_ID:
			honoEnv?.ELEVENLABS_VOICE_ID ??
			cfEnv.ELEVENLABS_VOICE_ID ??
			procEnv.ELEVENLABS_VOICE_ID ??
			'21m00Tcm4TlvDq8ikWAM',
	};
}

export function resolveChatModel(): string {
	const b = getBindings();
	if (b.CLIPMUSE_MODEL && b.CLIPMUSE_MODEL.trim().length > 0) {
		return b.CLIPMUSE_MODEL.trim();
	}
	if (b.GEMINI_API_KEY && b.GEMINI_API_KEY.trim().length > 0) {
		return b.CHAT_MODEL?.trim() || 'google/gemini-2.5-flash';
	}
	return 'cloudflare/@cf/zai-org/glm-4.7-flash';
}
