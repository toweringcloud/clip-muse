// Zero-latency, zero-credit UI feedback chimes synthesized via Web Audio API!

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
	if (typeof window === 'undefined') return null;
	const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
	if (!Ctx) return null;
	if (!sharedCtx || sharedCtx.state === 'closed') {
		sharedCtx = new Ctx();
	}
	if (sharedCtx.state === 'suspended') {
		sharedCtx.resume().catch(() => {});
	}
	return sharedCtx;
}

function playBellTone(
	ctx: AudioContext,
	freq: number,
	startOffset: number,
	duration: number,
	peakGain: number,
	wave: OscillatorType = 'sine',
) {
	const now = ctx.currentTime + startOffset;
	const osc = ctx.createOscillator();
	const gain = ctx.createGain();

	osc.type = wave;
	osc.frequency.setValueAtTime(freq, now);

	gain.gain.setValueAtTime(0.0001, now);
	gain.gain.linearRampToValueAtTime(peakGain, now + 0.015);
	gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

	osc.connect(gain);
	gain.connect(ctx.destination);

	osc.start(now);
	osc.stop(now + duration + 0.02);
}

/** Sparkly treasure-chest chime when saving a story/idea (`C5 -> E5 -> G5 -> C6`) */
export function playIdeaSavedChime() {
	const ctx = getAudioContext();
	if (!ctx) return;
	const notes = [523.25, 659.25, 783.99, 1046.5];
	notes.forEach((freq, idx) => {
		playBellTone(ctx, freq, idx * 0.065, 0.32, 0.12, 'triangle');
		playBellTone(ctx, freq * 2, idx * 0.065, 0.22, 0.035, 'sine');
	});
}

/** Crisp, bouncy heart-pop chime when saving a sound effect (`F5 -> A5 -> C6`) */
export function playSoundSavedChime() {
	const ctx = getAudioContext();
	if (!ctx) return;
	const notes = [698.46, 880.0, 1174.66];
	notes.forEach((freq, idx) => {
		playBellTone(ctx, freq, idx * 0.055, 0.26, 0.13, 'sine');
	});
}

/** Gentle rising chime when recalling an idea back to the main playground (`G4 -> C5 -> E5`) */
export function playRecallToStageChime() {
	const ctx = getAudioContext();
	if (!ctx) return;
	const notes = [392.0, 523.25, 659.25];
	notes.forEach((freq, idx) => {
		playBellTone(ctx, freq, idx * 0.06, 0.28, 0.1, 'triangle');
	});
}

/** Cozy descending chime when folding/dismissing a card (`E5 -> C5 -> G4`) — audio mirror of recall! */
export function playFoldAwayChime() {
	const ctx = getAudioContext();
	if (!ctx) return;
	const notes = [659.25, 523.25, 392.0];
	notes.forEach((freq, idx) => {
		playBellTone(ctx, freq, idx * 0.055, 0.24, 0.1, 'triangle');
	});
}

/** Crisp drop-and-sparkle chime when downloading an audio file (`A5 -> E5 -> A5 -> C#6`) */
export function playDownloadChime() {
	const ctx = getAudioContext();
	if (!ctx) return;
	const notes = [880.0, 659.25, 880.0, 1108.73];
	notes.forEach((freq, idx) => {
		playBellTone(ctx, freq, idx * 0.055, 0.25, 0.11, 'sine');
		if (idx === notes.length - 1) {
			playBellTone(ctx, freq * 2, idx * 0.055, 0.2, 0.03, 'triangle');
		}
	});
}

/** Refreshing clean-sweep chime when clearing main playground history (`G5 -> E5 -> C5 -> G5`) */
export function playClearHistoryChime() {
	const ctx = getAudioContext();
	if (!ctx) return;
	const notes = [783.99, 659.25, 523.25, 783.99];
	notes.forEach((freq, idx) => {
		playBellTone(ctx, freq, idx * 0.048, 0.22, 0.095, 'sine');
	});
}

/** Upbeat studio clapperboard chime for "클립뮤즈 감독님" tab (`C5 -> G5`) */
export function playDirectorTabChime() {
	const ctx = getAudioContext();
	if (!ctx) return;
	playBellTone(ctx, 523.25, 0, 0.16, 0.09, 'triangle');
	playBellTone(ctx, 783.99, 0.055, 0.22, 0.1, 'sine');
}

/** Warm treasure-box opening chime for "내 보물함" tab (`E5 -> G#5 -> B5`) */
export function playTreasureTabChime() {
	const ctx = getAudioContext();
	if (!ctx) return;
	const notes = [659.25, 830.61, 987.77];
	notes.forEach((freq, idx) => {
		playBellTone(ctx, freq, idx * 0.05, 0.22, 0.09, 'triangle');
	});
}

/** Friendly waving chime for "인사하기" tab (`G5 -> B5`) */
export function playHelloTabChime() {
	const ctx = getAudioContext();
	if (!ctx) return;
	playBellTone(ctx, 783.99, 0, 0.15, 0.085, 'sine');
	playBellTone(ctx, 987.77, 0.055, 0.2, 0.095, 'sine');
}

/** Playful dial-up chime when opening "말투 튜닝" modal (`D5 -> F#5 -> A5`) */
export function playTuningOpenChime() {
	const ctx = getAudioContext();
	if (!ctx) return;
	const notes = [587.33, 739.99, 880.0];
	notes.forEach((freq, idx) => {
		playBellTone(ctx, freq, idx * 0.045, 0.18, 0.085, 'sine');
	});
}
