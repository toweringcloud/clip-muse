import {
	ChevronDown,
	Loader2,
	Play,
	RotateCcw,
	SlidersHorizontal,
	Square,
	Volume2,
	X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
	DEFAULT_VOICE_TUNING,
	type VoiceOptionItem,
	type VoiceTuningSettings,
} from '../shared/types.ts';
import { playFoldAwayChime, playTuningOpenChime } from './ui-chime.ts';

const PRESETS: Record<
	'natural' | 'lively' | 'calm',
	{ label: string; desc: string; values: VoiceTuningSettings }
> = {
	natural: {
		label: '💬 사람처럼 자연스럽게',
		desc: '로봇 느낌 없이 부드럽고 친근한 대화 톤 (추천)',
		values: {
			preset: 'natural',
			modelId: 'eleven_v3',
			stability: 0.42,
			similarityBoost: 0.8,
			style: 0.15,
			speed: 0.96,
		},
	},
	lively: {
		label: '🎉 신나고 생동감 넘치게',
		desc: '억양 변화가 풍부하고 신나는 유튜버 톤',
		values: {
			preset: 'lively',
			modelId: 'eleven_v3',
			stability: 0.32,
			similarityBoost: 0.78,
			style: 0.25,
			speed: 1.02,
		},
	},
	calm: {
		label: '📖 차분하고 또렷하게',
		desc: '동화책을 읽어주듯 천천히 또박또박한 톤',
		values: {
			preset: 'calm',
			modelId: 'eleven_multilingual_v2',
			stability: 0.6,
			similarityBoost: 0.82,
			style: 0.08,
			speed: 0.92,
		},
	},
};

export function VoiceSelectorBar({
	voices,
	selectedVoiceId,
	onChangeVoiceId,
	tuning,
	onChangeTuning,
}: {
	voices: VoiceOptionItem[];
	selectedVoiceId: string;
	onChangeVoiceId: (voiceId: string) => void;
	tuning: VoiceTuningSettings;
	onChangeTuning: (next: VoiceTuningSettings) => void;
}) {
	const [playingMode, setPlayingMode] = useState<'original' | 'tuned' | null>(null);
	const [loadingPreview, setLoadingPreview] = useState(false);
	const [previewCache, setPreviewCache] = useState<Record<string, string>>({});
	const [serverCachedMap, setServerCachedMap] = useState<Record<string, boolean>>({});
	const [showTuningModal, setShowTuningModal] = useState(false);
	const audioRef = useRef<HTMLAudioElement | null>(null);

	const compareAlphanumeric = (a: VoiceOptionItem, b: VoiceOptionItem) =>
		a.name.localeCompare(b.name, ['ko', 'en'], { numeric: true, sensitivity: 'base' });

	const currentVoice = voices.find((v) => v.voiceId === selectedVoiceId) ?? voices[0];
	const femaleVoices = voices.filter((v) => v.gender === 'female').sort(compareAlphanumeric);
	const maleVoices = voices.filter((v) => v.gender !== 'female').sort(compareAlphanumeric);

	// Convert ElevenLabs `stability` (0.25..0.85) into intuitive "생동감 (Liveliness)" (15%..75%)
	// Higher liveliness = lower stability = less robotic monotone!
	const livelinessPct = Math.round((1 - tuning.stability) * 100);

	const previewSpeedKey = tuning.modelId === 'eleven_v3' ? 'client-rate' : tuning.speed.toFixed(2);
	const previewCacheKey = currentVoice
		? `${currentVoice.voiceId}|${tuning.modelId}|${tuning.stability.toFixed(2)}|${tuning.style.toFixed(2)}|${previewSpeedKey}`
		: '';
	const isPreviewCached = Boolean(
		previewCacheKey && (previewCache[previewCacheKey] || serverCachedMap[previewCacheKey]),
	);

	useEffect(() => {
		if (!currentVoice || !previewCacheKey) return;
		if (previewCache[previewCacheKey] || serverCachedMap[previewCacheKey] !== undefined) return;
		let cancelled = false;
		const sampleKo = `안녕! 나는 오늘 촬영을 도와줄 ${currentVoice.name} 선생님이야! 카메라를 천천히 움직여서 멋지게 찍어볼까?`;
		fetch('/api/tts/check', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				voiceId: currentVoice.voiceId,
				text: sampleKo,
				tuning,
			}),
		})
			.then((r) => (r.ok ? (r.json() as Promise<{ cached?: boolean }>) : null))
			.then((data) => {
				if (cancelled || !data) return;
				setServerCachedMap((prev) => ({ ...prev, [previewCacheKey]: Boolean(data.cached) }));
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [currentVoice, previewCacheKey, previewCache, serverCachedMap, tuning]);

	if (voices.length === 0 || !currentVoice) return null;

	function stopPreviewAudio() {
		if (audioRef.current) {
			audioRef.current.pause();
			audioRef.current.currentTime = 0;
		}
		setPlayingMode(null);
	}

	/** Play the character's original built-in free audio greeting (`previewUrl`, 0 credits) */
	function handleToggleOriginalSample() {
		if (!currentVoice?.previewUrl) return;

		if (playingMode === 'original') {
			stopPreviewAudio();
			return;
		}

		stopPreviewAudio();
		const audio = new Audio(currentVoice.previewUrl);
		audioRef.current = audio;
		setPlayingMode('original');
		audio.onended = () => setPlayingMode(null);
		audio.onerror = () => setPlayingMode(null);
		audio.play().catch(() => setPlayingMode(null));
	}

	function playAudioWithTuningSpeed(url: string) {
		stopPreviewAudio();
		const audio = new Audio(url);
		const targetRate = tuning.modelId === 'eleven_v3' ? tuning.speed : 1.0;
		audio.preservesPitch = true;
		audio.defaultPlaybackRate = targetRate;
		audio.playbackRate = targetRate;
		audioRef.current = audio;
		setPlayingMode('tuned');
		audio.onloadedmetadata = () => {
			audio.preservesPitch = true;
			audio.playbackRate = targetRate;
		};
		audio.onended = () => setPlayingMode(null);
		audio.onerror = () => setPlayingMode(null);
		audio.play().catch(() => setPlayingMode(null));
	}

	async function handleToggleTunedPreview() {
		if (loadingPreview) return;

		if (playingMode === 'tuned') {
			stopPreviewAudio();
			return;
		}

		const cachedUrl = previewCache[previewCacheKey];
		if (cachedUrl) {
			playAudioWithTuningSpeed(cachedUrl);
			return;
		}

		setLoadingPreview(true);
		try {
			const sampleKo = `안녕! 나는 오늘 촬영을 도와줄 ${currentVoice.name} 선생님이야! 카메라를 천천히 움직여서 멋지게 찍어볼까?`;
			const res = await fetch('/api/tts/stream', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					voiceId: currentVoice.voiceId,
					text: sampleKo,
					tuning,
				}),
			});

			if (!res.ok) {
				// Graceful fallback to static previewUrl if API key is missing
				if (currentVoice.previewUrl) {
					playAudioWithTuningSpeed(currentVoice.previewUrl);
				}
				return;
			}

			const blob = await res.blob();
			const url = URL.createObjectURL(blob);
			setPreviewCache((prev) => ({ ...prev, [previewCacheKey]: url }));
			playAudioWithTuningSpeed(url);
		} catch {
			if (currentVoice.previewUrl) {
				playAudioWithTuningSpeed(currentVoice.previewUrl);
			}
		} finally {
			setLoadingPreview(false);
		}
	}

	const activePresetBadge =
		tuning.preset === 'natural'
			? '자연스럽게'
			: tuning.preset === 'lively'
				? '신나게'
				: tuning.preset === 'calm'
					? '차분하게'
					: '직접 튜닝';

	return (
		<>
			<div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/95 px-4 py-2.5 text-xs shadow-md">
				<div className="flex flex-wrap items-center gap-2">
					<span className="inline-flex items-center gap-1.5 font-bold text-sky-300">
						<Volume2 className="h-4 w-4" />
						누가 읽어줄까요?
					</span>

					<div className="relative inline-flex items-center">
						<select
							value={selectedVoiceId}
							onChange={(e) => {
								stopPreviewAudio();
								onChangeVoiceId(e.target.value);
							}}
							className="appearance-none rounded-xl border border-slate-700 bg-slate-950 py-1.5 pr-9 pl-3 text-xs font-semibold text-slate-100 focus:border-sky-400 focus:outline-none"
						>
							{femaleVoices.length > 0 && (
								<optgroup label="✨ 여자 캐릭터">
									{femaleVoices.map((v) => (
										<option key={v.voiceId} value={v.voiceId}>
											{v.name} · {v.badgeKo}
										</option>
									))}
								</optgroup>
							)}
							{maleVoices.length > 0 && (
								<optgroup label="🚀 남자 캐릭터">
									{maleVoices.map((v) => (
										<option key={v.voiceId} value={v.voiceId}>
											{v.name} · {v.badgeKo}
										</option>
									))}
								</optgroup>
							)}
						</select>
						<ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-slate-400" />
					</div>

					{/* 1) Original built-in free voice greeting button (restored!) */}
					{currentVoice?.previewUrl && (
						<button
							type="button"
							onClick={handleToggleOriginalSample}
							title="캐릭터의 원래 기본 무료 음원 인사말 듣기"
							className="inline-flex items-center gap-1 rounded-xl border border-sky-500/30 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/25"
						>
							{playingMode === 'original' ? (
								<>
									<Square className="h-3 w-3 fill-current" />
									멈추기
								</>
							) : (
								<>
									<Play className="h-3 w-3 fill-current" />
									기본 인사말 (무료)
								</>
							)}
						</button>
					)}

					{/* 2) Live Tuned Korean Voice Preview Button */}
					<button
						type="button"
						onClick={handleToggleTunedPreview}
						disabled={loadingPreview}
						title="지금 설정된 말투 튜닝으로 한국어 인사말 들어보기"
						className="inline-flex items-center gap-1 rounded-xl border border-violet-400/35 bg-violet-500/15 px-2.5 py-1.5 text-[11px] font-bold text-violet-200 transition hover:bg-violet-500/25 disabled:opacity-60"
					>
						{loadingPreview ? (
							<>
								<Loader2 className="h-3 w-3 animate-spin" />
								말투 준비 중…
							</>
						) : playingMode === 'tuned' ? (
							<>
								<Square className="h-3 w-3 fill-current" />
								멈추기
							</>
						) : (
							<>
								<Volume2 className="h-3 w-3" />
								{isPreviewCached ? '튜닝 말투 듣기 (무료)' : '튜닝 말투 듣기'}
							</>
						)}
					</button>

					{/* 3) Voice Tuning Modal Trigger */}
					<button
						type="button"
						onClick={() => {
							playTuningOpenChime();
							setShowTuningModal(true);
						}}
						className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-2.5 py-1.5 text-[11px] font-bold text-indigo-200 transition hover:bg-indigo-500/25"
					>
						<SlidersHorizontal className="h-3.5 w-3.5 text-indigo-300" />
						말투 튜닝 ({activePresetBadge})
					</button>
				</div>

				<span className="text-[11px] text-emerald-300/90">
					✨ 한 번 들은 설명과 효과음은 자동 저장되어 계속 무료예요!
				</span>
			</div>

			{/* Layer Popup: Natural Voice Tone Tuning Modal (rendered in body via Portal so sticky backdrop-blur never clips it!) */}
			{showTuningModal &&
				createPortal(
					<div
						className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/75 p-4 backdrop-blur-sm sm:p-6"
						onClick={() => setShowTuningModal(false)}
					>
						<div
							className="my-auto max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-700 bg-slate-900 p-5 text-xs text-slate-100 shadow-2xl"
							onClick={(e) => e.stopPropagation()}
						>
						<div className="flex items-center justify-between border-b border-slate-800 pb-3">
							<div>
								<h3 className="text-base font-extrabold text-white">
									🎛️ 목소리 말투 자연스럽게 꾸미기
								</h3>
								<p className="mt-0.5 text-[11px] text-slate-400">
									로봇처럼 딱딱하지 않고 진짜 사람이 옆에서 말하듯 말투를 조절할 수 있어요!
								</p>
							</div>
							<button
								type="button"
								onClick={() => {
									playFoldAwayChime();
									setShowTuningModal(false);
								}}
								className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
							>
								<X className="h-5 w-5" />
							</button>
						</div>

						{/* How-to-use guide box inside Tuning Modal */}
						<div className="mt-3 rounded-2xl border border-indigo-500/25 bg-indigo-950/30 px-3.5 py-2.5 text-[11px] leading-relaxed text-indigo-200">
							💡 <strong>말투 튜닝 활용법:</strong> 프리셋이나 슬라이더를 바꾼 뒤 아래{' '}
							<strong>[🔊 바꾼 말투로 미리 들어보기]</strong>를 눌러 목소리 변화를 바로 확인해 보세요!
							마음에 드는 말투를 고르면 모든 콘티 카드의 <strong>[촬영 가이드 듣기]</strong>에도 똑같이
							적용돼요.
						</div>

						{/* 3 Quick Presets */}
						<div className="mt-4 space-y-2">
							<p className="font-bold text-slate-200">1. 한 번에 고르는 추천 말투</p>
							<div className="grid gap-2 sm:grid-cols-3">
								{(['natural', 'lively', 'calm'] as const).map((key) => {
									const p = PRESETS[key];
									const active = tuning.preset === key;
									return (
										<button
											key={key}
											type="button"
											onClick={() => onChangeTuning(p.values)}
											className={`rounded-2xl border p-3 text-left transition ${
												active
													? 'border-indigo-400 bg-indigo-600/25 text-white ring-1 ring-indigo-400'
													: 'border-slate-800 bg-slate-950/80 text-slate-300 hover:border-slate-700'
											}`}
										>
											<div className="font-bold">{p.label}</div>
											<div className="mt-1 text-[11px] leading-snug text-slate-400">{p.desc}</div>
										</button>
									);
								})}
							</div>
						</div>

						{/* Detailed Sliders */}
						<div className="mt-4 space-y-3.5 rounded-2xl border border-slate-800 bg-slate-950/80 p-4">
							<div className="flex items-center justify-between">
								<span className="font-bold text-slate-200">2. 내 맘대로 세밀하게 조절</span>
								<button
									type="button"
									onClick={() => onChangeTuning(DEFAULT_VOICE_TUNING)}
									className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
								>
									<RotateCcw className="h-3 w-3" />
									기본값으로 초기화
								</button>
							</div>

							{/* Engine Switch */}
							<div className="flex items-center justify-between gap-2">
								<span className="text-slate-300">음성 엔진</span>
								<div className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-0.5">
									<button
										type="button"
										onClick={() =>
											onChangeTuning({ ...tuning, preset: 'custom', modelId: 'eleven_v3' })
										}
										className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
											tuning.modelId === 'eleven_v3'
												? 'bg-indigo-600 text-white'
												: 'text-slate-400 hover:text-white'
										}`}
									>
										✨ 초자연 감정형 (v3)
									</button>
									<button
										type="button"
										onClick={() =>
											onChangeTuning({
												...tuning,
												preset: 'custom',
												modelId: 'eleven_multilingual_v2',
											})
										}
										className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
											tuning.modelId === 'eleven_multilingual_v2'
												? 'bg-indigo-600 text-white'
												: 'text-slate-400 hover:text-white'
										}`}
									>
										📖 또렷한 표준형 (v2)
									</button>
								</div>
							</div>

							{/* Liveliness (inverse stability) */}
							<div>
								<div className="flex justify-between text-slate-300">
									<span>억양 생동감 (로봇 느낌 줄이기)</span>
									<strong className="text-indigo-300">{livelinessPct}%</strong>
								</div>
								<input
									type="range"
									min={25}
									max={75}
									step={1}
									value={livelinessPct}
									onChange={(e) => {
										const nextLive = Number(e.target.value);
										const nextStability = Number((1 - nextLive / 100).toFixed(2));
										onChangeTuning({ ...tuning, preset: 'custom', stability: nextStability });
									}}
									className="mt-1 w-full accent-indigo-500"
								/>
								<div className="flex justify-between text-[10px] text-slate-500">
									<span>차분하고 일정함</span>
									<span>억양이 살아있고 사람 같음 (55~68% 추천)</span>
								</div>
							</div>

							{/* Speed */}
							<div>
								<div className="flex justify-between text-slate-300">
									<span>말하기 빠르기</span>
									<strong className="text-sky-300">{tuning.speed.toFixed(2)}배속</strong>
								</div>
								<input
									type="range"
									min={0.85}
									max={1.15}
									step={0.01}
									value={tuning.speed}
									onChange={(e) =>
										onChangeTuning({
											...tuning,
											preset: 'custom',
											speed: Number(e.target.value),
										})
									}
									className="mt-1 w-full accent-sky-500"
								/>
								<div className="flex justify-between text-[10px] text-slate-500">
									<span>0.85x 천천히</span>
									<span>0.96x 자연스러움</span>
									<span>1.15x 빠르게</span>
								</div>
							</div>

							{/* Style Exaggeration */}
							<div>
								<div className="flex justify-between text-slate-300">
									<span>감정 표현 강도</span>
									<strong className="text-pink-300">{Math.round(tuning.style * 100)}%</strong>
								</div>
								<input
									type="range"
									min={0}
									max={40}
									step={1}
									value={Math.round(tuning.style * 100)}
									onChange={(e) =>
										onChangeTuning({
											...tuning,
											preset: 'custom',
											style: Number((Number(e.target.value) / 100).toFixed(2)),
										})
									}
									className="mt-1 w-full accent-pink-500"
								/>
								<div className="flex justify-between text-[10px] text-slate-500">
									<span>0% 담백하게</span>
									<span>15~25% 자연스러운 감정 (추천)</span>
								</div>
							</div>
						</div>

						<div className="mt-4 flex flex-wrap items-center justify-between gap-2">
							<button
								type="button"
								onClick={handleToggleTunedPreview}
								disabled={loadingPreview}
								className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/20 px-4 py-2.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/30 disabled:opacity-60"
							>
								{loadingPreview ? (
									<>
										<Loader2 className="h-3.5 w-3.5 animate-spin" />
										튜닝 목소리 준비 중…
									</>
								) : playingMode === 'tuned' ? (
									<>
										<Square className="h-3.5 w-3.5 fill-current" />
										미리듣기 멈추기
									</>
								) : (
									<>
										<Volume2 className="h-3.5 w-3.5 text-sky-300" />
										{isPreviewCached
											? `${currentVoice.name} 튜닝 말투 다시 듣기 (무료)`
											: `${currentVoice.name} 바꾼 말투로 미리 들어보기`}
									</>
								)}
							</button>

							<button
								type="button"
								onClick={() => {
									playFoldAwayChime();
									setShowTuningModal(false);
								}}
								className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-500"
							>
								이 말투로 적용하기
							</button>
						</div>
					</div>
				</div>,
				document.body,
			)}
		</>
	);
}
