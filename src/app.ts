import { createAgentRouter } from '@flue/runtime/routing';
import { Hono } from 'hono';
import { ClipMuse } from './agents/clip-muse.ts';
import { Hello } from './agents/hello.ts';
import { CURATED_YOUTH_KOREAN_VOICES } from './shared/curated-voices.ts';
import { type AppBindings, getBindings, resolveChatModel } from './shared/runtime-env.ts';
import {
	DEFAULT_VOICE_TUNING,
	type SavedIdeaRow,
	type SavedSoundRow,
	type StockIdeaCandidate,
	type StoryboardFrame,
	type VoiceOptionItem,
	type VoiceTuningSettings,
} from './shared/types.ts';

const app = new Hono<{ Bindings: AppBindings }>();

let schemaInitialized = false;
let voicesCache: { version: string; expiresAt: number; items: VoiceOptionItem[] } | null = null;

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
			extra_json TEXT NOT NULL DEFAULT '{}',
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
			idea_title TEXT NOT NULL DEFAULT '',
			created_at TEXT NOT NULL
		)`),
	]);
	// Ensure existing local/remote tables created before v2/v3 have new columns
	await db
		.prepare(`ALTER TABLE saved_sounds ADD COLUMN idea_title TEXT NOT NULL DEFAULT ''`)
		.run()
		.catch(() => {});
	await db
		.prepare(`ALTER TABLE saved_ideas ADD COLUMN extra_json TEXT NOT NULL DEFAULT '{}'`)
		.run()
		.catch(() => {});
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

// 2. List Curated Young & Energetic Korean Voices (12 distinct personas)
app.get('/api/voices', async (c) => {
	const b = getBindings(c.env);
	const defaultVoiceId = '3TIJuP53f43TXi08ZJE1'; // 지애 · 통통 튀는 브이로그 유튜버
	const CACHE_VER = 'persona-v4-sorted';
	c.header('Cache-Control', 'no-store');

	if (voicesCache && voicesCache.version === CACHE_VER && voicesCache.expiresAt > Date.now()) {
		return c.json({ defaultVoiceId, voices: voicesCache.items });
	}

	const curatedClone: VoiceOptionItem[] = CURATED_YOUTH_KOREAN_VOICES.map((v) => ({ ...v }));

	if (b.ELEVENLABS_API_KEY) {
		try {
			const res = await fetch('https://api.elevenlabs.io/v1/voices', {
				headers: { 'xi-api-key': b.ELEVENLABS_API_KEY },
			});
			if (res.ok) {
				const data = (await res.json()) as {
					voices?: Array<{
						voice_id: string;
						name: string;
						category?: string;
						preview_url?: string | null;
						labels?: Record<string, string>;
					}>;
				};

				const previewById = new Map<string, string>();
				const familyCloned: VoiceOptionItem[] = [];

				for (const v of data.voices ?? []) {
					if (v.preview_url) {
						previewById.set(v.voice_id, v.preview_url);
					}
					if (v.category === 'cloned') {
						const gender: VoiceOptionItem['gender'] =
							v.labels?.gender === 'male' ? 'male' : 'female';
						familyCloned.push({
							voiceId: v.voice_id,
							name: v.name.split(' - ')[0].trim(),
							category: 'cloned',
							gender,
							isCustomOrKorean: true,
							badgeKo: '우리 가족 직접 녹음',
							previewUrl: v.preview_url ?? null,
						});
					}
				}

				for (const item of curatedClone) {
					if (!item.previewUrl && previewById.has(item.voiceId)) {
						item.previewUrl = previewById.get(item.voiceId) ?? null;
					}
				}

				const merged = [...familyCloned, ...curatedClone].sort((a, bItem) =>
					a.name.localeCompare(bItem.name, ['ko', 'en'], {
						numeric: true,
						sensitivity: 'base',
					}),
				);
				voicesCache = {
					version: CACHE_VER,
					expiresAt: Date.now() + 10 * 60 * 1000,
					items: merged,
				};
				return c.json({
					defaultVoiceId: familyCloned[0]?.voiceId ?? defaultVoiceId,
					voices: merged,
				});
			}
		} catch {
			// Fall back to static curated list cleanly
		}
	}

	return c.json({ defaultVoiceId, voices: curatedClone });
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

function buildTtsCacheParams(body: {
	text?: string;
	voiceId?: string;
	tuning?: Partial<VoiceTuningSettings>;
}) {
	const text = (body.text ?? '').trim();
	const voiceId = (body.voiceId ?? '').trim() || '3TIJuP53f43TXi08ZJE1';
	const modelId =
		body.tuning?.modelId === 'eleven_multilingual_v2'
			? 'eleven_multilingual_v2'
			: DEFAULT_VOICE_TUNING.modelId;
	const stability = Math.min(
		Math.max(Number(body.tuning?.stability ?? DEFAULT_VOICE_TUNING.stability), 0.2),
		0.9,
	);
	const similarityBoost = Math.min(
		Math.max(Number(body.tuning?.similarityBoost ?? DEFAULT_VOICE_TUNING.similarityBoost), 0.5),
		1.0,
	);
	const style = Math.min(
		Math.max(Number(body.tuning?.style ?? DEFAULT_VOICE_TUNING.style), 0.0),
		0.5,
	);
	const speed = Math.min(
		Math.max(Number(body.tuning?.speed ?? DEFAULT_VOICE_TUNING.speed), 0.8),
		1.2,
	);

	const tuningSpeedPart = modelId === 'eleven_v3' ? 'sp-client' : `sp${speed.toFixed(2)}`;
	const v3ToneCue =
		modelId === 'eleven_v3'
			? style >= 0.22 || stability <= 0.35
				? '[excited] '
				: stability >= 0.56 && style <= 0.1
					? '[calm] '
					: ''
			: '';
	const effectiveText = v3ToneCue && !text.startsWith('[') ? `${v3ToneCue}${text}` : text;
	const tuningKey = `${modelId}:st${stability.toFixed(2)}:sm${similarityBoost.toFixed(2)}:sy${style.toFixed(2)}:${tuningSpeedPart}`;

	return {
		text,
		voiceId,
		modelId,
		stability,
		similarityBoost,
		style,
		speed,
		effectiveText,
		tuningKey,
	};
}

// 4.5 Check if TTS audio is already cached in R2 (0 credits, metadata head only)
app.post('/api/tts/check', async (c) => {
	const b = getBindings(c.env);
	const body = await c.req.json<{
		text?: string;
		voiceId?: string;
		tuning?: Partial<VoiceTuningSettings>;
	}>();
	const p = buildTtsCacheParams(body);
	if (!p.text || !b.SFX_BUCKET) {
		return c.json({ cached: false });
	}
	const hash = await sha256Hex(`tts:v3:${p.voiceId}:${p.tuningKey}:${p.effectiveText}`);
	const head = await b.SFX_BUCKET.head(`cache/tts/${hash}.mp3`);
	return c.json({ cached: Boolean(head) });
});

// 5. Child-friendly Shooting Voice Guide TTS with Natural Voice Tuning + R2 Hash Cache
app.post('/api/tts/stream', async (c) => {
	const b = getBindings(c.env);
	const body = await c.req.json<{
		text: string;
		voiceId?: string;
		tuning?: Partial<VoiceTuningSettings>;
	}>();
	const {
		text,
		voiceId,
		modelId,
		stability,
		similarityBoost,
		style,
		speed,
		effectiveText,
		tuningKey,
	} = buildTtsCacheParams(body);
	if (!text) {
		return c.json({ error: '읽어줄 대본이 없어요.' }, 400);
	}

	const hash = await sha256Hex(`tts:v3:${voiceId}:${tuningKey}:${effectiveText}`);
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

	const requestTts = (targetModel: string) =>
		fetch(
			`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream?output_format=mp3_44100_128`,
			{
				method: 'POST',
				headers: {
					'xi-api-key': b.ELEVENLABS_API_KEY!,
					'Content-Type': 'application/json',
				},
				body: JSON.stringify({
					text: targetModel === 'eleven_v3' ? effectiveText : text,
					model_id: targetModel,
					voice_settings: {
						stability,
						similarity_boost: similarityBoost,
						style,
						speed,
						use_speaker_boost: true,
					},
				}),
			},
		);

	let upstream = await requestTts(modelId);
	// Safe fallback to multilingual_v2 if v3 rejects a specific voice/setting
	if (!upstream.ok && modelId === 'eleven_v3') {
		upstream = await requestTts('eleven_multilingual_v2');
	}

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
			customMetadata: { voiceId, tuningKey },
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

// 6. Save Chosen SFX to Treasure Box (`saved_sounds` + R2) with Deduplication & Idea Linking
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
	const ideaTitle = String(formData.get('ideaTitle') ?? '').trim();
	const durationSeconds = Number(formData.get('durationSeconds') ?? 3);

	// Check if an identical sound (by promptEn or label) is already saved in D1!
	const existing = await b.DB.prepare(
		`SELECT * FROM saved_sounds
		 WHERE (LOWER(TRIM(prompt_en)) = LOWER(TRIM(?1)) AND ?1 != '')
		    OR LOWER(TRIM(label)) = LOWER(TRIM(?2))
		 LIMIT 1`,
	)
		.bind(promptEn, label)
		.first<SavedSoundRow>();

	if (existing) {
		const nextIdeaTitle = existing.idea_title || ideaTitle;
		if (!existing.idea_title && ideaTitle) {
			await b.DB.prepare(`UPDATE saved_sounds SET idea_title = ?1 WHERE id = ?2`)
				.bind(ideaTitle, existing.id)
				.run();
		}
		return c.json({
			saved: true,
			alreadySaved: true,
			item: {
				id: existing.id,
				label: existing.label,
				promptEn: existing.prompt_en,
				ideaTitle: nextIdeaTitle,
				audioUrl: `/api/sounds/audio/${existing.id}`,
				durationSeconds: existing.duration_seconds,
				creditsUsed: existing.credits_used,
				createdAt: existing.created_at,
			},
		});
	}

	if (!(audio instanceof File)) {
		return c.json({ error: '저장할 효과음 파일이 없어요.' }, 400);
	}

	const id = `sfx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
	const r2Key = `sfx/${id}.mp3`;
	const bytes = await audio.arrayBuffer();

	await b.SFX_BUCKET.put(r2Key, bytes, {
		httpMetadata: { contentType: 'audio/mpeg' },
		customMetadata: { label, promptEn, ideaTitle },
	});

	const creditsUsed = Math.round(durationSeconds * 40);
	const createdAt = new Date().toISOString();

	await b.DB.prepare(
		`INSERT INTO saved_sounds (id, label, prompt_en, r2_key, duration_seconds, credits_used, idea_title, created_at)
		 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`,
	)
		.bind(id, label, promptEn, r2Key, durationSeconds, creditsUsed, ideaTitle, createdAt)
		.run();

	return c.json({
		saved: true,
		alreadySaved: false,
		item: {
			id,
			label,
			promptEn,
			ideaTitle,
			audioUrl: `/api/sounds/audio/${id}`,
			durationSeconds,
			creditsUsed,
			createdAt,
		},
	});
});

// Link / Unlink a Saved Sound to an Idea
app.patch('/api/sounds/:id', async (c) => {
	const b = getBindings(c.env);
	if (!b.DB) return c.json({ ok: false }, 503);
	await ensureTables(b.DB);

	const id = c.req.param('id');
	const body = await c.req.json<{ ideaTitle?: string }>();
	const ideaTitle = (body.ideaTitle ?? '').trim();

	await b.DB.prepare(`UPDATE saved_sounds SET idea_title = ?1 WHERE id = ?2`)
		.bind(ideaTitle, id)
		.run();

	return c.json({ ok: true, id, ideaTitle });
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
			ideaTitle: row.idea_title ?? '',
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

// 7. Upload 1~3 Compressed Prop Photos (<= 1MB each) to Cloudflare R2 (`clip-muse`)
app.post('/api/props/upload', async (c) => {
	const b = getBindings(c.env);
	if (!b.SFX_BUCKET) {
		return c.json({ error: '사진 보관함이 아직 연결되지 않았어요.' }, 503);
	}

	const formData = await c.req.formData();
	const files = formData
		.getAll('photos')
		.filter((item): item is File => item instanceof File && item.size > 0);

	if (files.length === 0 || files.length > 3) {
		return c.json({ error: '소품 사진은 1장부터 3장까지 올릴 수 있어요!' }, 400);
	}

	const MAX_ONE_MB = 1024 * 1024;
	for (const file of files) {
		if (file.size > MAX_ONE_MB) {
			return c.json(
				{ error: `${file.name} 파일이 1MB보다 커요! 자동으로 줄여서 다시 보내주세요.` },
				413,
			);
		}
	}

	const batchId = `batch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
	const imageUrls: string[] = [];

	for (let i = 0; i < files.length; i++) {
		const file = files[i];
		const r2Key = `props/${batchId}/${i}.jpg`;
		const bytes = await file.arrayBuffer();
		await b.SFX_BUCKET.put(r2Key, bytes, {
			httpMetadata: { contentType: file.type || 'image/jpeg' },
			customMetadata: { originalName: file.name, index: String(i) },
		});
		imageUrls.push(`/api/props/${batchId}/${i}`);
	}

	return c.json({
		uploaded: true,
		batchId,
		count: files.length,
		imageUrls,
	});
});

app.get('/api/props/:batchId/:index', async (c) => {
	const b = getBindings(c.env);
	if (!b.SFX_BUCKET) return c.notFound();

	const batchId = c.req.param('batchId').replace(/[^a-zA-Z0-9_-]/g, '');
	const index = c.req.param('index').replace(/[^0-9]/g, '');
	const obj = await b.SFX_BUCKET.get(`props/${batchId}/${index}.jpg`);
	if (!obj) return c.notFound();

	return new Response(obj.body, {
		headers: {
			'Content-Type': obj.httpMetadata?.contentType || 'image/jpeg',
			'Cache-Control': 'public, max-age=604800, immutable',
		},
	});
});

// 8. Save & List Chosen Stock Ideas (with Deduplication by Title/ID)
app.post('/api/ideas', async (c) => {
	const b = getBindings(c.env);
	if (!b.DB) {
		return c.json({ error: '아이디어 보물함이 아직 연결되지 않았어요.' }, 503);
	}
	await ensureTables(b.DB);

	const idea = await c.req.json<Partial<StockIdeaCandidate>>();
	const cleanTitle = (idea.title ?? '오늘의 촬영 아이디어').trim();
	const extraJson = JSON.stringify({
		conceptBadge: idea.conceptBadge,
		storyboardFrames: idea.storyboardFrames ?? [],
		propImageUrls: idea.propImageUrls ?? [],
	});

	const existing = await b.DB.prepare(
		`SELECT id, created_at FROM saved_ideas
		 WHERE id = ?1 OR LOWER(TRIM(title)) = LOWER(TRIM(?2))
		 LIMIT 1`,
	)
		.bind(idea.id ?? '', cleanTitle)
		.first<{ id: string; created_at: string }>();

	if (existing) {
		await b.DB.prepare(
			`UPDATE saved_ideas SET voice_guide_script = COALESCE(?1, voice_guide_script), extra_json = ?2 WHERE id = ?3`,
		)
			.bind(idea.voiceGuideScript ?? null, extraJson, existing.id)
			.run();
		return c.json({
			saved: true,
			alreadySaved: true,
			id: existing.id,
			createdAt: existing.created_at,
		});
	}

	const id = idea.id || `idea_${Date.now().toString(36)}`;
	const createdAt = new Date().toISOString();

	await b.DB.prepare(
		`INSERT INTO saved_ideas
		 (id, title, summary, prop_tip, camera_mission, copy_space_tip, voice_guide_script, trend_reason, sources_json, extra_json, kr_title, kr_tags, en_title, en_tags, created_at)
		 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)`,
	)
		.bind(
			id,
			cleanTitle,
			idea.summary ?? '',
			idea.propTip ?? '',
			idea.cameraMission ?? '',
			idea.copySpaceTip ?? '',
			idea.voiceGuideScript ?? '',
			idea.trendReason ?? '',
			JSON.stringify(idea.sources ?? []),
			extraJson,
			idea.krTitle ?? '',
			idea.krTags ?? '',
			idea.enTitle ?? '',
			idea.enTags ?? '',
			createdAt,
		)
		.run();

	return c.json({ saved: true, alreadySaved: false, id, createdAt });
});

app.get('/api/ideas', async (c) => {
	const b = getBindings(c.env);
	if (!b.DB) return c.json({ items: [] });
	await ensureTables(b.DB);

	const { results } = await b.DB.prepare(
		`SELECT * FROM saved_ideas ORDER BY created_at DESC LIMIT 30`,
	).all<SavedIdeaRow>();

	return c.json({
		items: (results ?? []).map((row) => {
			let extra: {
				conceptBadge?: string;
				storyboardFrames?: StoryboardFrame[];
				propImageUrls?: string[];
			} = {};
			try {
				extra = JSON.parse(row.extra_json || '{}');
			} catch {
				// Ignore legacy parse errors
			}
			return {
				id: row.id,
				conceptBadge: extra.conceptBadge,
				title: row.title,
				summary: row.summary,
				propTip: row.prop_tip,
				cameraMission: row.camera_mission,
				copySpaceTip: row.copy_space_tip,
				storyboardFrames: extra.storyboardFrames ?? [],
				propImageUrls: extra.propImageUrls ?? [],
				voiceGuideScript: row.voice_guide_script,
				trendReason: row.trend_reason,
				sources: JSON.parse(row.sources_json || '[]'),
				krTitle: row.kr_title,
				krTags: row.kr_tags,
				enTitle: row.en_title,
				enTags: row.en_tags,
				createdAt: row.created_at,
			};
		}),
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
