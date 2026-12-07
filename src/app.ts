import { createAgentRouter } from '@flue/runtime/routing';
import { Hono } from 'hono';
import { ClipMuse } from './agents/clip-muse.ts';
import { Hello } from './agents/hello.ts';
import { type AppBindings, getBindings, resolveChatModel } from './shared/runtime-env.ts';
import type {
	SavedIdeaRow,
	SavedSoundRow,
	StockIdeaCandidate,
	VoiceOptionItem,
} from './shared/types.ts';

const app = new Hono<{ Bindings: AppBindings }>();

let schemaInitialized = false;
let voicesCache: { expiresAt: number; items: VoiceOptionItem[] } | null = null;

async function sha256Hex(input: string): Promise<string> {
	const bytes = new TextEncoder().encode(input);
	const digest = await crypto.subtle.digest('SHA-256', bytes);
	return Array.from(new Uint8Array(digest))
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('')
		.slice(0, 32);
}

async function ensureTables(db: D1Database | undefined) {
	if (!db || schemaInitialized) return;
	await db.batch([
		db.prepare(`CREATE TABLE IF NOT EXISTS saved_ideas (
			id TEXT PRIMARY KEY,
			title TEXT NOT NULL,
			summary TEXT NOT NULL,
			prop_tip TEXT NOT NULL,
			camera_mission TEXT NOT NULL,
			copy_space_tip TEXT NOT NULL,
			voice_guide_script TEXT NOT NULL,
			trend_reason TEXT NOT NULL,
			sources_json TEXT NOT NULL DEFAULT '[]',
			kr_title TEXT NOT NULL DEFAULT '',
			kr_tags TEXT NOT NULL DEFAULT '',
			en_title TEXT NOT NULL DEFAULT '',
			en_tags TEXT NOT NULL DEFAULT '',
			created_at TEXT NOT NULL
		)`),
		db.prepare(`CREATE TABLE IF NOT EXISTS saved_sounds (
			id TEXT PRIMARY KEY,
			label TEXT NOT NULL,
			prompt_en TEXT NOT NULL,
			r2_key TEXT NOT NULL,
			duration_seconds REAL NOT NULL DEFAULT 3.0,
			credits_used INTEGER NOT NULL DEFAULT 120,
			created_at TEXT NOT NULL
		)`),
	]);
	schemaInitialized = true;
}

// 1. Health & capabilities check
app.get('/api/health', (c) => {
	const b = getBindings(c.env);
	return c.json({
		name: 'clip-muse',
		status: 'ok',
		activeModel: resolveChatModel(),
		hasGeminiKey: Boolean(b.GEMINI_API_KEY),
		hasElevenLabsKey: Boolean(b.ELEVENLABS_API_KEY),
		hasStorage: Boolean(b.DB && b.SFX_BUCKET),
	});
});

// 2. List Available ElevenLabs Voices (Balanced Korean Female & Male voices!)
app.get('/api/voices', async (c) => {
	const b = getBindings(c.env);
	const defaultVoiceId = b.ELEVENLABS_VOICE_ID || 'uyVNoMrnUku1dZyVEXwD';

	if (voicesCache && voicesCache.expiresAt > Date.now()) {
		return c.json({ defaultVoiceId, voices: voicesCache.items });
	}

	if (!b.ELEVENLABS_API_KEY) {
		return c.json({ defaultVoiceId, voices: [] });
	}

	try {
		// Fetch user's account voices + ElevenLabs Korean Female Shared Voices in parallel
		// so Korean female & male voices have a balanced ~1:1 ratio!
		const [res, sharedFemaleRes] = await Promise.all([
			fetch('https://api.elevenlabs.io/v1/voices', {
				headers: { 'xi-api-key': b.ELEVENLABS_API_KEY },
			}),
			fetch(
				'https://api.elevenlabs.io/v1/shared-voices?language=ko&gender=female&page_size=20',
				{ headers: { 'xi-api-key': b.ELEVENLABS_API_KEY } },
			).catch(() => null),
		]);

		if (!res.ok) {
			return c.json({ defaultVoiceId, voices: [] });
		}

		const data = (await res.json()) as {
			voices?: Array<{
				voice_id: string;
				name: string;
				category?: string;
				preview_url?: string | null;
				labels?: Record<string, string>;
			}>;
		};

		const seenIds = new Set<string>();
		const items: VoiceOptionItem[] = [];

		for (const v of data.voices ?? []) {
			seenIds.add(v.voice_id);
			const category = v.category ?? 'premade';
			const lang = (v.labels?.language ?? '').toLowerCase();
			const isCustomOrKorean =
				category !== 'premade' || lang === 'ko' || /[가-힣]/.test(v.name);

			const rawGender = (v.labels?.gender ?? '').toLowerCase();
			const inferredMale =
				rawGender === 'male' || /남성|장섭|한길|테오/.test(v.name);
			const gender: VoiceOptionItem['gender'] =
				rawGender === 'female' ? 'female' : inferredMale ? 'male' : 'neutral';

			const roleLabel =
				gender === 'female'
					? '언니·엄마·선생님'
					: gender === 'male'
						? '오빠·아빠·삼촌'
						: '다정한 친구';

			items.push({
				voiceId: v.voice_id,
				name: v.name.split(' - ')[0].trim(),
				category,
				gender,
				isCustomOrKorean,
				badgeKo: isCustomOrKorean
					? `🇰🇷 한국어 추천 (${roleLabel})`
					: `🌍 기본 목소리 (${roleLabel})`,
				previewUrl: v.preview_url ?? null,
			});
		}

		// Top up Korean female voices from ElevenLabs Shared Voice Library to match Korean male count
		const koMaleCount = items.filter((v) => v.isCustomOrKorean && v.gender === 'male').length;
		let koFemaleCount = items.filter((v) => v.isCustomOrKorean && v.gender === 'female').length;
		const targetFemaleCount = Math.max(koMaleCount, 8);

		if (sharedFemaleRes?.ok && koFemaleCount < targetFemaleCount) {
			const sharedData = (await sharedFemaleRes.json()) as {
				voices?: Array<{
					voice_id: string;
					name: string;
					preview_url?: string | null;
					free_users_allowed?: boolean;
				}>;
			};

			for (const sv of sharedData.voices ?? []) {
				if (koFemaleCount >= targetFemaleCount) break;
				if (seenIds.has(sv.voice_id) || sv.free_users_allowed === false) continue;

				seenIds.add(sv.voice_id);
				koFemaleCount += 1;

				const cleanName = sv.name.split(' - ')[0].trim();
				const toneHint = sv.name.includes(' - ') ? sv.name.split(' - ')[1].trim() : '';
				const friendlyTone = /mom|warm/i.test(toneHint)
					? '따뜻한 엄마·선생님'
					: /story|calm/i.test(toneHint)
						? '차분한 동화 구연'
						: '밝고 또렷한 언니·선생님';

				items.push({
					voiceId: sv.voice_id,
					name: cleanName,
					category: 'shared-ko',
					gender: 'female',
					isCustomOrKorean: true,
					badgeKo: `🇰🇷 한국어 추천 (${friendlyTone})`,
					previewUrl: sv.preview_url ?? null,
				});
			}
		}

		// Sort: Korean Female -> Korean Male -> Global voices
		items.sort((a, bItem) => {
			if (a.isCustomOrKorean !== bItem.isCustomOrKorean) {
				return a.isCustomOrKorean ? -1 : 1;
			}
			if (a.gender !== bItem.gender) {
				const order = { female: 0, male: 1, neutral: 2 };
				return order[a.gender] - order[bItem.gender];
			}
			return a.name.localeCompare(bItem.name, 'ko');
		});

		voicesCache = {
			expiresAt: Date.now() + 5 * 60 * 1000,
			items,
		};

		const preferredDefault =
			items.find((v) => v.isCustomOrKorean && v.gender === 'female')?.voiceId ??
			items.find((v) => v.isCustomOrKorean)?.voiceId ??
			defaultVoiceId;

		return c.json({ defaultVoiceId: preferredDefault, voices: items });
	} catch {
		return c.json({ defaultVoiceId, voices: [] });
	}
});

// 3. Voice Input -> Korean Text (ElevenLabs Scribe STT)
app.post('/api/voice/stt', async (c) => {
	const b = getBindings(c.env);
	if (!b.ELEVENLABS_API_KEY) {
		return c.json({ error: '음성 인식을 위한 ElevenLabs 키가 아직 설정되지 않았어요.' }, 503);
	}

	const formData = await c.req.formData();
	const audioFile = formData.get('audio');
	if (!(audioFile instanceof File)) {
		return c.json({ error: '녹음된 목소리 파일이 없어요.' }, 400);
	}

	const upstreamForm = new FormData();
	upstreamForm.append('file', audioFile, audioFile.name || 'voice.webm');
	upstreamForm.append('model_id', 'scribe_v1');
	upstreamForm.append('language_code', 'kor');

	const response = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
		method: 'POST',
		headers: {
			'xi-api-key': b.ELEVENLABS_API_KEY,
		},
		body: upstreamForm,
	});

	if (!response.ok) {
		const errText = await response.text().catch(() => '');
		return c.json(
			{ error: `목소리를 글자로 바꾸는 중 문제가 생겼어요 (${response.status}): ${errText.slice(0, 120)}` },
			502,
		);
	}

	const result = (await response.json()) as { text?: string };
	return c.json({ text: (result.text ?? '').trim() });
});

// 4. SFX Audio Preview with Permanent R2 Hash Cache (0 credits on repeat / reload!)
app.post('/api/sfx/stream', async (c) => {
	const b = getBindings(c.env);
	const body = await c.req.json<{ promptEn: string; durationSeconds?: number }>();
	const promptEn = (body.promptEn ?? '').trim();
	if (!promptEn) {
		return c.json({ error: '효과음 설명이 비어 있어요.' }, 400);
	}

	const duration = Math.min(Math.max(body.durationSeconds ?? 3, 1.5), 8);
	const hash = await sha256Hex(`sfx:v1:${duration.toFixed(1)}:${promptEn.toLowerCase()}`);
	const cacheKey = `cache/sfx/${hash}.mp3`;

	// Check R2 cache first -> 0 ElevenLabs credits used on cache HIT!
	if (b.SFX_BUCKET) {
		const cached = await b.SFX_BUCKET.get(cacheKey);
		if (cached) {
			return new Response(cached.body, {
				headers: {
					'Content-Type': 'audio/mpeg',
					'Cache-Control': 'public, max-age=31536000, immutable',
					'X-Audio-Cache': 'HIT',
					'X-Estimated-Credits': '0',
				},
			});
		}
	}

	if (!b.ELEVENLABS_API_KEY) {
		return c.json({ error: '효과음 생성을 위한 ElevenLabs 키가 설정되지 않았어요.' }, 503);
	}

	const upstream = await fetch('https://api.elevenlabs.io/v1/sound-generation', {
		method: 'POST',
		headers: {
			'xi-api-key': b.ELEVENLABS_API_KEY,
			'Content-Type': 'application/json',
		},
		body: JSON.stringify({
			text: promptEn,
			duration_seconds: duration,
			prompt_influence: 0.5,
		}),
	});

	if (!upstream.ok) {
		const errText = await upstream.text().catch(() => '');
		return c.json(
			{ error: `효과음을 만들지 못했어요 (${upstream.status}): ${errText.slice(0, 120)}` },
			502,
		);
	}

	const audioBytes = await upstream.arrayBuffer();

	if (b.SFX_BUCKET && audioBytes.byteLength > 0) {
		await b.SFX_BUCKET.put(cacheKey, audioBytes, {
			httpMetadata: { contentType: 'audio/mpeg' },
			customMetadata: { promptEn, duration: String(duration) },
		});
	}

	return new Response(audioBytes, {
		headers: {
			'Content-Type': 'audio/mpeg',
			'Cache-Control': 'public, max-age=31536000, immutable',
			'X-Audio-Cache': 'MISS',
			'X-Estimated-Credits': String(Math.round(duration * 40)),
		},
	});
});

// 5. Child-friendly Shooting Voice Guide TTS with Permanent R2 Hash Cache (0 credits on repeat!)
app.post('/api/tts/stream', async (c) => {
	const b = getBindings(c.env);
	const body = await c.req.json<{ text: string; voiceId?: string }>();
	const text = (body.text ?? '').trim();
	if (!text) {
		return c.json({ error: '읽어줄 대본이 없어요.' }, 400);
	}

	const voiceId = (body.voiceId ?? '').trim() || b.ELEVENLABS_VOICE_ID || 'uyVNoMrnUku1dZyVEXwD';
	const hash = await sha256Hex(`tts:v1:${voiceId}:${text}`);
	const cacheKey = `cache/tts/${hash}.mp3`;

	// Check R2 cache first -> 0 ElevenLabs credits used on cache HIT!
	if (b.SFX_BUCKET) {
		const cached = await b.SFX_BUCKET.get(cacheKey);
		if (cached) {
			return new Response(cached.body, {
				headers: {
					'Content-Type': 'audio/mpeg',
					'Cache-Control': 'public, max-age=31536000, immutable',
					'X-Audio-Cache': 'HIT',
				},
			});
		}
	}

	if (!b.ELEVENLABS_API_KEY) {
		return c.json({ error: '음성 가이드를 위한 ElevenLabs 키가 설정되지 않았어요.' }, 503);
	}

	const upstream = await fetch(
		`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream?output_format=mp3_44100_128`,
		{
			method: 'POST',
			headers: {
				'xi-api-key': b.ELEVENLABS_API_KEY,
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({
				text,
				model_id: 'eleven_multilingual_v2',
				voice_settings: {
					stability: 0.55,
					similarity_boost: 0.78,
					style: 0.35,
					use_speaker_boost: true,
				},
			}),
		},
	);

	if (!upstream.ok) {
		const errText = await upstream.text().catch(() => '');
		return c.json(
			{ error: `음성 가이드를 불러오지 못했어요 (${upstream.status}): ${errText.slice(0, 120)}` },
			502,
		);
	}

	const audioBytes = await upstream.arrayBuffer();

	if (b.SFX_BUCKET && audioBytes.byteLength > 0) {
		await b.SFX_BUCKET.put(cacheKey, audioBytes, {
			httpMetadata: { contentType: 'audio/mpeg' },
			customMetadata: { voiceId },
		});
	}

	return new Response(audioBytes, {
		headers: {
			'Content-Type': 'audio/mpeg',
			'Cache-Control': 'public, max-age=31536000, immutable',
			'X-Audio-Cache': 'MISS',
		},
	});
});

// 6. Save Chosen SFX to Treasure Box (`saved_sounds` + R2)
app.post('/api/sounds', async (c) => {
	const b = getBindings(c.env);
	if (!b.SFX_BUCKET || !b.DB) {
		return c.json({ error: '소리 보관함이 아직 연결되지 않았어요.' }, 503);
	}
	await ensureTables(b.DB);

	const formData = await c.req.formData();
	const audio = formData.get('audio');
	const label = String(formData.get('label') ?? '나만의 효과음').trim();
	const promptEn = String(formData.get('promptEn') ?? '').trim();
	const durationSeconds = Number(formData.get('durationSeconds') ?? 3);

	if (!(audio instanceof File)) {
		return c.json({ error: '저장할 효과음 파일이 없어요.' }, 400);
	}

	const id = `sfx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
	const r2Key = `sfx/${id}.mp3`;
	const bytes = await audio.arrayBuffer();

	await b.SFX_BUCKET.put(r2Key, bytes, {
		httpMetadata: { contentType: 'audio/mpeg' },
		customMetadata: { label, promptEn },
	});

	const creditsUsed = Math.round(durationSeconds * 40);
	const createdAt = new Date().toISOString();

	await b.DB.prepare(
		`INSERT INTO saved_sounds (id, label, prompt_en, r2_key, duration_seconds, credits_used, created_at)
		 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
	)
		.bind(id, label, promptEn, r2Key, durationSeconds, creditsUsed, createdAt)
		.run();

	return c.json({
		saved: true,
		item: {
			id,
			label,
			promptEn,
			audioUrl: `/api/sounds/audio/${id}`,
			durationSeconds,
			creditsUsed,
			createdAt,
		},
	});
});

// List Saved Sounds
app.get('/api/sounds', async (c) => {
	const b = getBindings(c.env);
	if (!b.DB) return c.json({ items: [] });
	await ensureTables(b.DB);

	const { results } = await b.DB.prepare(
		`SELECT * FROM saved_sounds ORDER BY created_at DESC LIMIT 30`,
	).all<SavedSoundRow>();

	return c.json({
		items: (results ?? []).map((row) => ({
			id: row.id,
			label: row.label,
			promptEn: row.prompt_en,
			audioUrl: `/api/sounds/audio/${row.id}`,
			durationSeconds: row.duration_seconds,
			creditsUsed: row.credits_used,
			createdAt: row.created_at,
		})),
	});
});

// Stream Saved Sound from R2
app.get('/api/sounds/audio/:id', async (c) => {
	const b = getBindings(c.env);
	if (!b.DB || !b.SFX_BUCKET) return c.notFound();
	await ensureTables(b.DB);

	const id = c.req.param('id');
	const row = await b.DB.prepare(`SELECT r2_key, label FROM saved_sounds WHERE id = ?1`)
		.bind(id)
		.first<{ r2_key: string; label: string }>();

	if (!row) return c.notFound();

	const obj = await b.SFX_BUCKET.get(row.r2_key);
	if (!obj) return c.notFound();

	return new Response(obj.body, {
		headers: {
			'Content-Type': 'audio/mpeg',
			'Cache-Control': 'public, max-age=86400',
		},
	});
});

app.delete('/api/sounds/:id', async (c) => {
	const b = getBindings(c.env);
	if (!b.DB || !b.SFX_BUCKET) return c.json({ ok: false }, 503);
	await ensureTables(b.DB);

	const id = c.req.param('id');
	const row = await b.DB.prepare(`SELECT r2_key FROM saved_sounds WHERE id = ?1`)
		.bind(id)
		.first<{ r2_key: string }>();
	if (row?.r2_key) {
		await b.SFX_BUCKET.delete(row.r2_key);
	}
	await b.DB.prepare(`DELETE FROM saved_sounds WHERE id = ?1`).bind(id).run();
	return c.json({ ok: true });
});

// 7. Save & List Chosen Stock Ideas
app.post('/api/ideas', async (c) => {
	const b = getBindings(c.env);
	if (!b.DB) {
		return c.json({ error: '아이디어 보물함이 아직 연결되지 않았어요.' }, 503);
	}
	await ensureTables(b.DB);

	const idea = await c.req.json<Partial<StockIdeaCandidate>>();
	const id = idea.id || `idea_${Date.now().toString(36)}`;
	const createdAt = new Date().toISOString();

	await b.DB.prepare(
		`INSERT OR REPLACE INTO saved_ideas
		 (id, title, summary, prop_tip, camera_mission, copy_space_tip, voice_guide_script, trend_reason, sources_json, kr_title, kr_tags, en_title, en_tags, created_at)
		 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)`,
	)
		.bind(
			id,
			idea.title ?? '오늘의 촬영 아이디어',
			idea.summary ?? '',
			idea.propTip ?? '',
			idea.cameraMission ?? '',
			idea.copySpaceTip ?? '',
			idea.voiceGuideScript ?? '',
			idea.trendReason ?? '',
			JSON.stringify(idea.sources ?? []),
			idea.krTitle ?? '',
			idea.krTags ?? '',
			idea.enTitle ?? '',
			idea.enTags ?? '',
			createdAt,
		)
		.run();

	return c.json({ saved: true, id, createdAt });
});

app.get('/api/ideas', async (c) => {
	const b = getBindings(c.env);
	if (!b.DB) return c.json({ items: [] });
	await ensureTables(b.DB);

	const { results } = await b.DB.prepare(
		`SELECT * FROM saved_ideas ORDER BY created_at DESC LIMIT 30`,
	).all<SavedIdeaRow>();

	return c.json({
		items: (results ?? []).map((row) => ({
			id: row.id,
			title: row.title,
			summary: row.summary,
			propTip: row.prop_tip,
			cameraMission: row.camera_mission,
			copySpaceTip: row.copy_space_tip,
			voiceGuideScript: row.voice_guide_script,
			trendReason: row.trend_reason,
			sources: JSON.parse(row.sources_json || '[]'),
			krTitle: row.kr_title,
			krTags: row.kr_tags,
			enTitle: row.en_title,
			enTags: row.en_tags,
			createdAt: row.created_at,
		})),
	});
});

app.delete('/api/ideas/:id', async (c) => {
	const b = getBindings(c.env);
	if (!b.DB) return c.json({ ok: false }, 503);
	await ensureTables(b.DB);

	const id = c.req.param('id');
	await b.DB.prepare(`DELETE FROM saved_ideas WHERE id = ?1`).bind(id).run();
	return c.json({ ok: true });
});

// Mount Flue Agents
app.route('/agents/hello', createAgentRouter(Hello));
app.route('/agents/clip-muse', createAgentRouter(ClipMuse));

export default app;
