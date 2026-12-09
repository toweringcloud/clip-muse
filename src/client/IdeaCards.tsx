import {
	Check,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	ChevronUp,
	Clapperboard,
	Copy,
	Download,
	ExternalLink,
	FileText,
	Film,
	LayoutGrid,
	Link2,
	Loader2,
	Music,
	Plus,
	RotateCcw,
	Sparkles,
	Star,
	Trash2,
	Volume2,
	X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type {
	StockIdeaCandidate,
	TrendSourceLink,
	VoiceTuningSettings,
} from '../shared/types.ts';
import type { SavedIdeaItem, SavedSoundItem } from './TreasureBoxPanel.tsx';
import {
	playDownloadChime,
	playFoldAwayChime,
	playIdeaSavedChime,
	playSoundSavedChime,
} from './ui-chime.ts';

export interface NicheToolOutput {
	mode?: string;
	analyzedMaterials?: string;
	propImageUrls?: string[];
	propObservationKo?: string;
	copyrightSafety?: {
		safe: boolean;
		detectedTerms?: string[];
		advice: string;
	};
	trendSummary?: string;
	publicTrendSources?: TrendSourceLink[];
	ideas?: StockIdeaCandidate[];
}

function normalizeTitle(value?: string): string {
	return (value ?? '').trim().toLowerCase();
}

export function isSoundLinkedToIdea(sound: SavedSoundItem, ideaTitle: string): boolean {
	const sTitle = normalizeTitle(sound.ideaTitle);
	const iTitle = normalizeTitle(ideaTitle);
	if (!sTitle || !iTitle) return false;
	return sTitle === iTitle || sTitle.includes(iTitle) || iTitle.includes(sTitle);
}

function SmallCopyButton({ text, label }: { text: string; label: string }) {
	const [copied, setCopied] = useState(false);

	async function handleCopy() {
		await navigator.clipboard.writeText(text);
		setCopied(true);
		setTimeout(() => setCopied(false), 1600);
	}

	return (
		<button
			type="button"
			onClick={handleCopy}
			className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-indigo-400"
		>
			{copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
			{copied ? '복사 끝!' : label}
		</button>
	);
}

export function SingleIdeaCard({
	idea,
	index = 0,
	mode = 'chat',
	selectedVoiceId,
	selectedVoiceName,
	tuning,
	savedIdeas,
	savedSounds,
	onSaved,
	onSoundLinkChanged,
	onAskSfxForIdea,
	onRecallToMain,
	onDismissStage,
	onDeleteIdea,
}: {
	idea: StockIdeaCandidate;
	index?: number;
	mode?: 'chat' | 'treasure' | 'stage';
	selectedVoiceId: string;
	selectedVoiceName?: string;
	tuning: VoiceTuningSettings;
	savedIdeas: SavedIdeaItem[];
	savedSounds: SavedSoundItem[];
	onSaved: () => void;
	onSoundLinkChanged?: () => void;
	onAskSfxForIdea: (idea: StockIdeaCandidate) => void;
	onRecallToMain?: (idea: StockIdeaCandidate) => void;
	onDismissStage?: () => void;
	onDeleteIdea?: (id: string) => void;
}) {
	const defaultScript =
		idea.voiceGuideScript ||
		`자, ${idea.title} 촬영을 시작해 볼까? ${idea.propTip} ${idea.cameraMission} ${idea.copySpaceTip}`;

	const [customScript, setCustomScript] = useState(defaultScript);
	const [showScriptModal, setShowScriptModal] = useState(false);
	const [ttsLoading, setTtsLoading] = useState(false);
	const [ttsCacheMap, setTtsCacheMap] = useState<Record<string, string>>({});
	const [serverCachedMap, setServerCachedMap] = useState<Record<string, boolean>>({});
	const [activeAudioUrl, setActiveAudioUrl] = useState<string | null>(null);
	const [wasCachedFree, setWasCachedFree] = useState(false);
	const [saving, setSaving] = useState(false);
	const [showParentPack, setShowParentPack] = useState(false);
	const [linkingSound, setLinkingSound] = useState(false);
	const audioRef = useRef<HTMLAudioElement | null>(null);

	// Real-time DB Sync: check if this idea is already in `saved_ideas`
	const isAlreadySavedInDb = savedIdeas.some(
		(savedItem) =>
			savedItem.id === idea.id ||
			normalizeTitle(savedItem.title) === normalizeTitle(idea.title),
	);

	// Linked sounds for this idea!
	const linkedSounds = savedSounds.filter((snd) => isSoundLinkedToIdea(snd, idea.title));
	const unlinkedOrOtherSounds = savedSounds.filter((snd) => !isSoundLinkedToIdea(snd, idea.title));

	const speedKey = tuning.modelId === 'eleven_v3' ? 'client-rate' : tuning.speed.toFixed(2);
	const localCacheKey = `${selectedVoiceId || 'default'}|${tuning.modelId}|${tuning.stability}|${tuning.style}|${speedKey}|${customScript.trim()}`;
	const currentComboCached = Boolean(ttsCacheMap[localCacheKey] || serverCachedMap[localCacheKey]);

	useEffect(() => {
		const targetText = customScript.trim() || defaultScript;
		if (!targetText) return;
		if (ttsCacheMap[localCacheKey] || serverCachedMap[localCacheKey] !== undefined) return;

		let cancelled = false;
		fetch('/api/tts/check', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				voiceId: selectedVoiceId || undefined,
				text: targetText,
				tuning,
			}),
		})
			.then((r) => (r.ok ? (r.json() as Promise<{ cached?: boolean }>) : null))
			.then((data) => {
				if (cancelled || !data) return;
				setServerCachedMap((prev) => ({ ...prev, [localCacheKey]: Boolean(data.cached) }));
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [localCacheKey, selectedVoiceId, tuning, customScript, defaultScript, ttsCacheMap, serverCachedMap]);

	function applyAudioTuningRate(el: HTMLAudioElement | null) {
		if (!el) return;
		const rate = tuning.modelId === 'eleven_v3' ? tuning.speed : 1.0;
		el.preservesPitch = true;
		el.defaultPlaybackRate = rate;
		el.playbackRate = rate;
	}

	async function handlePlayVoiceGuide() {
		const existingUrl = ttsCacheMap[localCacheKey];

		if (existingUrl) {
			setActiveAudioUrl(existingUrl);
			setWasCachedFree(true);
			setTimeout(() => {
				if (audioRef.current) {
					applyAudioTuningRate(audioRef.current);
					audioRef.current.currentTime = 0;
					audioRef.current.play().catch(() => {});
				}
			}, 30);
			return;
		}

		setTtsLoading(true);
		try {
			const res = await fetch('/api/tts/stream', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					voiceId: selectedVoiceId || undefined,
					text: customScript.trim() || defaultScript,
					tuning,
				}),
			});
			if (!res.ok) throw new Error('TTS failed');

			const cacheHeader = res.headers.get('X-Audio-Cache');
			setWasCachedFree(cacheHeader === 'HIT');

			const blob = await res.blob();
			const url = URL.createObjectURL(blob);
			setTtsCacheMap((prev) => ({ ...prev, [localCacheKey]: url }));
			setActiveAudioUrl(url);
			setTimeout(() => {
				applyAudioTuningRate(audioRef.current);
				audioRef.current?.play().catch(() => {});
			}, 60);
		} catch {
			alert('목소리 가이드를 불러오지 못했어요. 잠시 후 다시 눌러주세요!');
		} finally {
			setTtsLoading(false);
		}
	}

	async function handleSaveIdea() {
		if (saving || isAlreadySavedInDb) return;
		setSaving(true);
		try {
			const res = await fetch('/api/ideas', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ ...idea, voiceGuideScript: customScript }),
			});
			if (res.ok) {
				playIdeaSavedChime();
				onSaved();
			}
		} finally {
			setSaving(false);
		}
	}

	async function handleAttachExistingSound(soundId: string) {
		if (!soundId || linkingSound) return;
		setLinkingSound(true);
		try {
			const res = await fetch(`/api/sounds/${soundId}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ ideaTitle: idea.title }),
			});
			if (res.ok) {
				playSoundSavedChime();
				onSoundLinkChanged?.();
			}
		} finally {
			setLinkingSound(false);
		}
	}

	async function handleUnlinkSound(soundId: string) {
		await fetch(`/api/sounds/${soundId}`, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ ideaTitle: '' }),
		});
		onSoundLinkChanged?.();
	}

	const badgeText =
		mode === 'stage'
			? `📌 보물함에서 꺼내온 콘티${idea.conceptBadge ? ` · ${idea.conceptBadge}` : ''}`
			: mode === 'treasure'
				? `⭐ 찜한 콘티 ${index + 1}${idea.conceptBadge ? ` · ${idea.conceptBadge}` : ''}`
				: idea.conceptBadge || `추천 콘티 ${index + 1}`;

	const badgeStyle =
		mode === 'stage'
			? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/30'
			: mode === 'treasure'
				? 'bg-amber-500/20 text-amber-300'
				: 'bg-indigo-500/20 text-indigo-300';

	const cardBorderStyle =
		mode === 'stage'
			? 'border-amber-400/50 bg-slate-900/95 ring-1 ring-amber-400/20'
			: 'border-indigo-500/30 bg-slate-900/95';

	return (
		<div className={`rounded-2xl border p-4 shadow-md ${cardBorderStyle}`}>
			<div className="flex flex-wrap items-start justify-between gap-2">
				<div>
					<span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${badgeStyle}`}>
						{badgeText}
					</span>
					<h4 className="mt-1 text-base font-bold text-white">{idea.title}</h4>
					<p className="mt-0.5 text-xs text-slate-300">{idea.summary}</p>
				</div>

				{/* Top-right Actions by Mode */}
				<div className="flex items-center gap-1.5">
					{mode === 'chat' && (
						<button
							type="button"
							onClick={handleSaveIdea}
							disabled={saving || isAlreadySavedInDb}
							className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
								isAlreadySavedInDb
									? 'cursor-default bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40'
									: 'bg-amber-500 text-slate-950 hover:bg-amber-400'
							}`}
						>
							{isAlreadySavedInDb ? (
								<Check className="h-3.5 w-3.5 text-amber-300" />
							) : (
								<Star className="h-3.5 w-3.5 fill-slate-950" />
							)}
							{isAlreadySavedInDb
								? '보물함에 담겨 있어요'
								: saving
									? '담는 중…'
									: '내 보물함에 담기'}
						</button>
					)}

					{mode === 'treasure' && (
						<>
							{onRecallToMain && (
								<button
									type="button"
									onClick={() => onRecallToMain(idea)}
									className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow transition hover:bg-indigo-500"
								>
									<Clapperboard className="h-3.5 w-3.5" />
									메인 놀이터로 꺼내기
								</button>
							)}
							{onDeleteIdea && (
								<button
									type="button"
									onClick={() => onDeleteIdea(idea.id)}
									title="보물함에서 지우기"
									className="rounded-xl border border-slate-800 bg-slate-950 p-2 text-slate-400 transition hover:border-rose-500/40 hover:text-rose-400"
								>
									<Trash2 className="h-4 w-4" />
								</button>
							)}
						</>
					)}

					{mode === 'stage' && onDismissStage && (
						<button
							type="button"
							onClick={() => {
								playFoldAwayChime();
								onDismissStage();
							}}
							className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-300 transition hover:bg-slate-700 hover:text-white"
						>
							<X className="h-3.5 w-3.5" />
							접어두기
						</button>
					)}
				</div>
			</div>

			{/* 3-Cut Visual Storyboard Strip + Prop Photo Thumbnails */}
			{((idea.storyboardFrames && idea.storyboardFrames.length > 0) ||
				(mode !== 'chat' && idea.propImageUrls && idea.propImageUrls.length > 0)) && (
				<div className="mt-3 space-y-2.5 rounded-xl border border-indigo-500/20 bg-indigo-950/20 p-3">
					{mode !== 'chat' && idea.propImageUrls && idea.propImageUrls.length > 0 && (
						<div className="flex items-center gap-2">
							<span className="text-[11px] font-bold text-indigo-200">📸 내 소품 사진:</span>
							<div className="flex gap-1.5">
								{idea.propImageUrls.map((url, pIdx) => (
									<img
										key={`${idea.id}-prop-${pIdx}`}
										src={url}
										alt={`소품 ${pIdx + 1}`}
										className="h-10 w-10 rounded-lg border border-indigo-400/40 object-cover"
									/>
								))}
							</div>
						</div>
					)}

					{idea.storyboardFrames && idea.storyboardFrames.length > 0 && (
						<div>
							<div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-indigo-200">
								<Film className="h-3.5 w-3.5 text-indigo-400" />
								한눈에 보는 3컷 촬영 콘티
							</div>
							<div className="grid gap-2 sm:grid-cols-3">
								{idea.storyboardFrames.map((frame, fIdx) => (
									<div
										key={`${idea.id}-frame-${fIdx}`}
										className="rounded-xl border border-slate-800 bg-slate-950/90 p-2.5 text-xs"
									>
										<div className="flex items-center justify-between gap-1">
											<span className="font-bold text-indigo-300">{frame.stepLabel}</span>
											<span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
												{frame.durationSec}
											</span>
										</div>
										<p className="mt-1 text-[11px] leading-snug text-slate-200">{frame.actionKo}</p>
									</div>
								))}
							</div>
						</div>
					)}
				</div>
			)}

			{/* Child-friendly Step-by-Step Mission (Identical Rich Styling Everywhere!) */}
			<div className="mt-3 space-y-2 rounded-xl bg-slate-950/80 p-3.5 text-xs leading-relaxed">
				<p className="text-slate-200">
					<strong className="text-pink-300">🎨 소품 놓는 법:</strong> {idea.propTip}
				</p>
				<p className="text-slate-200">
					<strong className="text-sky-300">📱 카메라 움직이기:</strong> {idea.cameraMission}
				</p>
				<p className="text-slate-200">
					<strong className="text-emerald-300">✨ 빈자리 약속:</strong> {idea.copySpaceTip}
				</p>
				{idea.trendReason && (
					<p className="text-[11px] text-slate-400">💡 인기 비결: {idea.trendReason}</p>
				)}
			</div>

			{/* Action Buttons: Voice Guide Preview + Script Popup + Request 2 SFX */}
			<div className="mt-3 flex flex-wrap items-center gap-2">
				<button
					type="button"
					onClick={handlePlayVoiceGuide}
					disabled={ttsLoading}
					className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/20 px-3.5 py-2 text-xs font-bold text-sky-200 transition hover:bg-sky-500/30"
				>
					{ttsLoading ? (
						<Loader2 className="h-3.5 w-3.5 animate-spin" />
					) : (
						<Volume2 className="h-3.5 w-3.5 text-sky-300" />
					)}
					{ttsLoading
						? '목소리 준비 중…'
						: currentComboCached
							? `${selectedVoiceName ? `${selectedVoiceName} 목소리 ` : ''}다시 듣기 (무료)`
							: `${selectedVoiceName ? `${selectedVoiceName} 목소리로 ` : ''}촬영 가이드 듣기`}
				</button>

				<button
					type="button"
					onClick={() => setShowScriptModal(true)}
					className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-bold text-slate-200 transition hover:border-sky-400 hover:text-white"
				>
					<FileText className="h-3.5 w-3.5 text-sky-300" />
					대본 보기
				</button>

				<button
					type="button"
					onClick={() => onAskSfxForIdea(idea)}
					className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/40 bg-violet-500/20 px-3.5 py-2 text-xs font-bold text-violet-200 transition hover:bg-violet-500/30"
				>
					<Sparkles className="h-3.5 w-3.5 text-violet-300" />
					어울리는 효과음 2개 만들기
				</button>

				{wasCachedFree && (
					<span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
						✨ 저장된 목소리 (무료 재생)
					</span>
				)}
			</div>

			{activeAudioUrl && (
				<audio
					ref={audioRef}
					controls
					src={activeAudioUrl}
					onLoadedMetadata={(e) => applyAudioTuningRate(e.currentTarget)}
					onPlay={(e) => applyAudioTuningRate(e.currentTarget)}
					className="mt-2.5 h-9 w-full"
				/>
			)}

			{/* Linked Favorite Sounds Section — Bridges Ideas & Sound Box directly! */}
			{(linkedSounds.length > 0 || (mode !== 'chat' && unlinkedOrOtherSounds.length > 0)) && (
				<div className="mt-3 rounded-xl border border-pink-500/25 bg-pink-950/15 p-3">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<span className="inline-flex items-center gap-1.5 text-xs font-bold text-pink-200">
							<Music className="h-3.5 w-3.5 text-pink-400" />이 놀이와 함께 찜한 효과음 (
							{linkedSounds.length})
						</span>

						{unlinkedOrOtherSounds.length > 0 && (
							<div className="inline-flex items-center gap-1">
								<Plus className="h-3 w-3 text-pink-300" />
								<select
									value=""
									disabled={linkingSound}
									onChange={(e) => handleAttachExistingSound(e.target.value)}
									className="rounded-lg border border-pink-500/30 bg-slate-950 px-2 py-1 text-[11px] font-semibold text-pink-200 focus:border-pink-400 focus:outline-none"
								>
									<option value="">소리 상자에서 효과음 연결하기…</option>
									{unlinkedOrOtherSounds.map((snd) => (
										<option key={snd.id} value={snd.id}>
											🎵 {snd.label}
										</option>
									))}
								</select>
							</div>
						)}
					</div>

					{linkedSounds.length === 0 ? (
						<p className="mt-1.5 text-[11px] text-slate-400">
							아직 연결된 효과음이 없어요! 위에서 소리 상자의 효과음을 골라 연결하거나 [어울리는 효과음
							2개 만들기]를 눌러보세요.
						</p>
					) : (
						<div className="mt-2.5 grid gap-2 sm:grid-cols-2">
							{linkedSounds.map((snd) => (
								<div
									key={snd.id}
									className="rounded-xl border border-slate-800 bg-slate-950/90 p-2.5 text-xs"
								>
									<div className="flex items-center justify-between gap-1.5">
										<span className="truncate font-bold text-pink-300">🎵 {snd.label}</span>
										<div className="flex shrink-0 items-center gap-1">
											<a
												href={snd.audioUrl}
												download={`${snd.label}.mp3`}
												onClick={() => playDownloadChime()}
												className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-indigo-500"
											>
												<Download className="h-3 w-3" />
												내려받기
											</a>
											{mode !== 'chat' && (
												<button
													type="button"
													onClick={() => handleUnlinkSound(snd.id)}
													title="이 놀이에서 연결 해제"
													className="rounded-lg p-1 text-slate-500 hover:bg-slate-800 hover:text-slate-200"
												>
													<Link2 className="h-3.5 w-3.5" />
												</button>
											)}
										</div>
									</div>
									<audio controls src={snd.audioUrl} className="mt-2 h-8 w-full" />
								</div>
							))}
						</div>
					)}
				</div>
			)}

			{/* Layer Popup: Voice Guide Script Viewer & Editor (Portal to body) */}
			{showScriptModal &&
				createPortal(
					<div
						className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/75 p-4 backdrop-blur-sm sm:p-6"
						onClick={() => setShowScriptModal(false)}
					>
						<div
							className="my-auto max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-700 bg-slate-900 p-5 text-xs text-slate-100 shadow-2xl"
							onClick={(e) => e.stopPropagation()}
						>
							<div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
								<div>
									<span className="rounded-full bg-sky-500/20 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
										📜 촬영 가이드 대본
									</span>
									<h4 className="mt-1.5 text-base font-extrabold text-white">{idea.title}</h4>
								</div>
								<button
									type="button"
									onClick={() => setShowScriptModal(false)}
									className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
								>
									<X className="h-5 w-5" />
								</button>
							</div>

							<div className="mt-4 space-y-2">
								<div className="flex items-center justify-between">
									<span className="font-bold text-slate-200">
										{selectedVoiceName ? `🎤 ${selectedVoiceName}` : '선생님'}가 읽어주는 대본
									</span>
									<div className="flex items-center gap-2">
										{customScript !== defaultScript && (
											<button
												type="button"
												onClick={() => setCustomScript(defaultScript)}
												className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
											>
												<RotateCcw className="h-3 w-3" />
												원래 대본으로
											</button>
										)}
										<SmallCopyButton text={customScript} label="대본 복사" />
									</div>
								</div>

								<textarea
									rows={5}
									value={customScript}
									onChange={(e) => setCustomScript(e.target.value)}
									className="w-full rounded-2xl border border-slate-700 bg-slate-950 p-3.5 text-sm leading-relaxed text-slate-100 focus:border-sky-400 focus:outline-none"
								/>

								<p className="text-[11px] leading-relaxed text-slate-400">
									💡 <strong>자연스럽게 읽히는 꿀팁:</strong> 쉬어가고 싶은 곳에 쉼표(<code>,</code>)나
									말줄임표(<code>...</code>)를 넣고, 숫자는 <code>8초</code> 대신 <code>팔 초</code>
									처럼 한글로 적어주면 진짜 사람처럼 훨씬 자연스럽게 읽어줘요!
								</p>
							</div>

							{activeAudioUrl && (
								<audio
									controls
									src={activeAudioUrl}
									onLoadedMetadata={(e) => applyAudioTuningRate(e.currentTarget)}
									onPlay={(e) => applyAudioTuningRate(e.currentTarget)}
									className="mt-3 h-9 w-full"
								/>
							)}

							<div className="mt-4 flex flex-wrap items-center justify-end gap-2">
								<button
									type="button"
									onClick={handlePlayVoiceGuide}
									disabled={ttsLoading}
									className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-sky-500 disabled:opacity-60"
								>
									{ttsLoading ? (
										<Loader2 className="h-3.5 w-3.5 animate-spin" />
									) : (
										<Volume2 className="h-3.5 w-3.5" />
									)}
									{ttsLoading
										? '목소리 만드는 중…'
										: currentComboCached
											? '이 대본 다시 듣기 (무료)'
											: '이 대본으로 목소리 듣기'}
								</button>
								<button
									type="button"
									onClick={() => {
										playFoldAwayChime();
										setShowScriptModal(false);
									}}
									className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
								>
									닫기
								</button>
							</div>
						</div>
					</div>,
					document.body,
				)}

			{/* Public Trend Verification Links (KR & Global Balanced) */}
			{idea.sources && idea.sources.length > 0 && (
				<div className="mt-3 border-t border-slate-800 pt-2.5">
					<p className="mb-1.5 text-[11px] font-semibold text-slate-400">
						🔍 요즘 진짜 인기인지 직접 눌러서 확인해 보세요 (국내·해외 인기 페이지)
					</p>
					<div className="flex flex-wrap gap-1.5">
						{idea.sources.map((src, sIdx) => (
							<a
								key={`${idea.id}-src-${sIdx}`}
								href={src.url}
								target="_blank"
								rel="noopener noreferrer"
								className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-800/70 px-2.5 py-1 text-[11px] text-slate-200 transition hover:border-indigo-400 hover:text-white"
							>
								<span className="max-w-[220px] truncate">{src.title}</span>
								<ExternalLink className="h-3 w-3 shrink-0 text-slate-400" />
							</a>
						))}
					</div>
				</div>
			)}

			{/* Parent Helper Accordion (KR/EN Title & Tags) */}
			{(idea.krTags || idea.enTags) && (
				<div className="mt-3 border-t border-slate-800 pt-2">
					<button
						type="button"
						onClick={() => {
							if (showParentPack) playFoldAwayChime();
							setShowParentPack((v) => !v);
						}}
						className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-400 hover:text-slate-200"
					>
						<span>👨‍👩‍👧 엄마 아빠용 업로드 제목 &amp; 검색어 꾸러미 보기</span>
						{showParentPack ? (
							<ChevronUp className="h-4 w-4" />
						) : (
							<ChevronDown className="h-4 w-4" />
						)}
					</button>

					{showParentPack && (
						<div className="mt-2 space-y-2 rounded-xl bg-slate-950 p-3 text-xs">
							{idea.krTags && (
								<div className="space-y-1">
									<div className="flex items-center justify-between">
										<strong className="text-emerald-300">🇰🇷 국내 스톡 사이트용</strong>
										<SmallCopyButton text={idea.krTags} label="한글 검색어 복사" />
									</div>
									<p className="text-slate-200">제목: {idea.krTitle}</p>
									<p className="text-[11px] text-slate-400">{idea.krTags}</p>
								</div>
							)}

							{idea.enTags && (
								<div className="space-y-1 border-t border-slate-800 pt-2">
									<div className="flex items-center justify-between">
										<strong className="text-sky-300">🌍 해외 스톡 사이트용</strong>
										<SmallCopyButton text={idea.enTags} label="영어 검색어 복사" />
									</div>
									<p className="text-slate-200">Title: {idea.enTitle}</p>
									<p className="font-mono text-[11px] text-slate-400">{idea.enTags}</p>
								</div>
							)}
						</div>
					)}
				</div>
			)}
		</div>
	);
}

export function IdeaCardsList({
	output,
	selectedVoiceId,
	selectedVoiceName,
	tuning,
	savedIdeas,
	savedSounds,
	onIdeaSaved,
	onSoundLinkChanged,
	onAskSfxForIdea,
}: {
	output: NicheToolOutput;
	selectedVoiceId: string;
	selectedVoiceName?: string;
	tuning: VoiceTuningSettings;
	savedIdeas: SavedIdeaItem[];
	savedSounds: SavedSoundItem[];
	onIdeaSaved: () => void;
	onSoundLinkChanged?: () => void;
	onAskSfxForIdea: (idea: StockIdeaCandidate) => void;
}) {
	const ideas = output.ideas ?? [];
	const [activeSlide, setActiveSlide] = useState(0);
	const [viewAll, setViewAll] = useState(false);

	const safeSlideIdx = ideas.length > 0 ? Math.min(activeSlide, ideas.length - 1) : 0;
	const currentIdea = ideas[safeSlideIdx];

	function goPrev() {
		setActiveSlide((prev) => (prev - 1 + ideas.length) % ideas.length);
	}

	function goNext() {
		setActiveSlide((prev) => (prev + 1) % ideas.length);
	}

	return (
		<div className="my-3 space-y-3">
			{output.copyrightSafety && !output.copyrightSafety.safe && (
				<div className="rounded-xl border border-amber-400/50 bg-amber-950/50 p-3 text-xs text-amber-200">
					⚠️ {output.copyrightSafety.advice}
				</div>
			)}

			{/* Uploaded Prop Photos Observation Banner */}
			{output.propImageUrls && output.propImageUrls.length > 0 && (
				<div className="flex flex-wrap items-center gap-3 rounded-2xl border border-pink-500/30 bg-pink-950/20 p-3 text-xs">
					<div className="flex gap-1.5">
						{output.propImageUrls.map((url, idx) => (
							<img
								key={url}
								src={url}
								alt={`올린 소품 ${idx + 1}`}
								className="h-12 w-12 rounded-xl border border-pink-400/40 object-cover shadow"
							/>
						))}
					</div>
					<div className="flex-1">
						<div className="font-bold text-pink-200">
							📸 올려준 소품 사진 {output.propImageUrls.length}장 분석 완료!
						</div>
						{output.propObservationKo && (
							<p className="mt-0.5 text-slate-200">{output.propObservationKo}</p>
						)}
					</div>
				</div>
			)}

			{output.trendSummary && (
				<div className="rounded-xl border border-indigo-500/30 bg-indigo-950/30 px-3.5 py-2.5 text-xs text-indigo-200">
					📈 <strong>오늘의 국내·해외 유행 소식:</strong> {output.trendSummary}
				</div>
			)}

			{/* 3-Concept Storyboard Slideshow Controls */}
			{ideas.length > 1 && (
				<div className="rounded-2xl border border-slate-800 bg-slate-950/85 p-2.5">
					<div className="flex flex-wrap items-center justify-between gap-2">
						{/* Concept Slide Tabs */}
						<div className="flex flex-wrap items-center gap-1.5">
							{ideas.map((item, idx) => {
								const isSelected = !viewAll && idx === safeSlideIdx;
								const isSaved = savedIdeas.some(
									(s) => s.id === item.id || normalizeTitle(s.title) === normalizeTitle(item.title),
								);
								const tabLabel = item.conceptBadge || `컨셉 ${idx + 1}`;
								return (
									<button
										key={item.id}
										type="button"
										onClick={() => {
											setViewAll(false);
											setActiveSlide(idx);
										}}
										className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
											isSelected
												? 'bg-indigo-600 text-white shadow'
												: 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
										}`}
									>
										<span>{tabLabel}</span>
										{isSaved && <Star className="h-3 w-3 fill-amber-400 text-amber-400" />}
									</button>
								);
							})}
						</div>

						{/* Prev / Next Arrows + View Mode Toggle */}
						<div className="flex items-center gap-1.5">
							{!viewAll && (
								<div className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 px-1.5 py-1">
									<button
										type="button"
										onClick={goPrev}
										title="이전 콘티"
										className="rounded-lg p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
									>
										<ChevronLeft className="h-4 w-4" />
									</button>
									<span className="px-1.5 text-[11px] font-bold text-indigo-300">
										{safeSlideIdx + 1} / {ideas.length}
									</span>
									<button
										type="button"
										onClick={goNext}
										title="다음 콘티"
										className="rounded-lg p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
									>
										<ChevronRight className="h-4 w-4" />
									</button>
								</div>
							)}

							<button
								type="button"
								onClick={() => {
									if (viewAll) playFoldAwayChime();
									setViewAll((v) => !v);
								}}
								className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-slate-300 hover:border-slate-700 hover:text-white"
							>
								<LayoutGrid className="h-3.5 w-3.5" />
								{viewAll ? '슬라이드 쇼로 보기' : '3개 모두 펼치기'}
							</button>
						</div>
					</div>
				</div>
			)}

			{/* Slide Content */}
			{viewAll || ideas.length <= 1 ? (
				<div className="space-y-3">
					{ideas.map((idea, idx) => (
						<SingleIdeaCard
							key={idea.id}
							idea={idea}
							index={idx}
							mode="chat"
							selectedVoiceId={selectedVoiceId}
							selectedVoiceName={selectedVoiceName}
							tuning={tuning}
							savedIdeas={savedIdeas}
							savedSounds={savedSounds}
							onSaved={onIdeaSaved}
							onSoundLinkChanged={onSoundLinkChanged}
							onAskSfxForIdea={onAskSfxForIdea}
						/>
					))}
				</div>
			) : (
				currentIdea && (
					<div>
						<SingleIdeaCard
							key={currentIdea.id}
							idea={currentIdea}
							index={safeSlideIdx}
							mode="chat"
							selectedVoiceId={selectedVoiceId}
							selectedVoiceName={selectedVoiceName}
							tuning={tuning}
							savedIdeas={savedIdeas}
							savedSounds={savedSounds}
							onSaved={onIdeaSaved}
							onSoundLinkChanged={onSoundLinkChanged}
							onAskSfxForIdea={onAskSfxForIdea}
						/>
					</div>
				)
			)}
		</div>
	);
}
