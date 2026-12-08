import { Check, Heart, Loader2, Play, Volume2 } from 'lucide-react';
import { useRef, useState } from 'react';
import type { SfxVariationOption } from '../shared/types.ts';
import type { SavedSoundItem } from './TreasureBoxPanel.tsx';
import { playSoundSavedChime } from './ui-chime.ts';

export interface SfxPairToolOutput {
	sceneTitleKo?: string;
	costGuideKo?: string;
	options?: SfxVariationOption[];
}

function normalizeKey(value?: string): string {
	return (value ?? '').trim().toLowerCase();
}

function SingleSfxOptionBox({
	option,
	sceneTitleKo,
	savedSounds,
	onSoundSaved,
}: {
	option: SfxVariationOption;
	sceneTitleKo?: string;
	savedSounds: SavedSoundItem[];
	onSoundSaved: () => void;
}) {
	const [loadingStream, setLoadingStream] = useState(false);
	const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
	const [localAudioUrl, setLocalAudioUrl] = useState<string | null>(null);
	const [wasCachedFree, setWasCachedFree] = useState(false);
	const [saving, setSaving] = useState(false);
	const audioRef = useRef<HTMLAudioElement | null>(null);

	// Sync directly with D1 database list!
	const matchedSavedSound = savedSounds.find(
		(snd) =>
			(normalizeKey(snd.promptEn) !== '' &&
				normalizeKey(snd.promptEn) === normalizeKey(option.promptEn)) ||
			normalizeKey(snd.label) === normalizeKey(option.labelKo),
	);
	const isSavedInDb = Boolean(matchedSavedSound);
	const effectiveAudioUrl = localAudioUrl ?? matchedSavedSound?.audioUrl ?? null;

	async function handleStreamPreview() {
		if (effectiveAudioUrl && audioRef.current) {
			setWasCachedFree(true);
			audioRef.current.currentTime = 0;
			await audioRef.current.play();
			return;
		}

		setLoadingStream(true);
		try {
			const res = await fetch('/api/sfx/stream', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					promptEn: option.promptEn,
					durationSeconds: option.durationSeconds,
				}),
			});
			if (!res.ok) {
				const err = (await res.json().catch(() => ({}))) as { error?: string };
				throw new Error(err.error || '효과음을 만들지 못했어요.');
			}

			const cacheHeader = res.headers.get('X-Audio-Cache');
			setWasCachedFree(cacheHeader === 'HIT');

			const blob = await res.blob();
			const url = URL.createObjectURL(blob);
			setAudioBlob(blob);
			setLocalAudioUrl(url);
			setTimeout(() => {
				audioRef.current?.play().catch(() => {});
			}, 60);
		} catch (e) {
			alert(e instanceof Error ? e.message : '효과음을 불러오지 못했어요.');
		} finally {
			setLoadingStream(false);
		}
	}

	async function handleSaveToSoundBox() {
		if (!audioBlob || saving || isSavedInDb) return;
		setSaving(true);
		try {
			const fd = new FormData();
			fd.append('audio', new File([audioBlob], 'sfx.mp3', { type: 'audio/mpeg' }));
			fd.append('label', option.labelKo);
			fd.append('promptEn', option.promptEn);
			fd.append('ideaTitle', sceneTitleKo ?? '');
			fd.append('durationSeconds', String(option.durationSeconds));

			const res = await fetch('/api/sounds', {
				method: 'POST',
				body: fd,
			});
			if (res.ok) {
				playSoundSavedChime();
				onSoundSaved();
			}
		} finally {
			setSaving(false);
		}
	}

	return (
		<div className="flex flex-col justify-between rounded-2xl border border-violet-500/30 bg-slate-950/90 p-3.5">
			<div>
				<div className="flex flex-wrap items-center justify-between gap-1.5">
					<span className="inline-block rounded-full bg-violet-500/20 px-2.5 py-0.5 text-[11px] font-bold text-violet-300">
						{option.badge}
					</span>
					{(wasCachedFree || isSavedInDb) && (
						<span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
							✨ 저장된 소리 (무료)
						</span>
					)}
				</div>
				<h5 className="mt-1.5 text-sm font-bold text-white">{option.labelKo}</h5>
				<p className="mt-1 text-xs leading-relaxed text-slate-300">{option.descriptionKo}</p>
			</div>

			<div className="mt-3 space-y-2">
				<div className="flex flex-wrap items-center gap-2">
					<button
						type="button"
						onClick={handleStreamPreview}
						disabled={loadingStream}
						className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-violet-500 disabled:opacity-60"
					>
						{loadingStream ? (
							<Loader2 className="h-3.5 w-3.5 animate-spin" />
						) : (
							<Play className="h-3.5 w-3.5 fill-current" />
						)}
						{loadingStream
							? '소리 만드는 중…'
							: effectiveAudioUrl
								? '다시 들어보기 (무료)'
								: '소리 만들어 들어보기'}
					</button>

					{(audioBlob || isSavedInDb) && (
						<button
							type="button"
							onClick={handleSaveToSoundBox}
							disabled={saving || isSavedInDb}
							className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
								isSavedInDb
									? 'cursor-default bg-pink-500/20 text-pink-300 ring-1 ring-pink-400/40'
									: 'bg-pink-500 text-white hover:bg-pink-400'
							}`}
						>
							{isSavedInDb ? (
								<Check className="h-3.5 w-3.5" />
							) : (
								<Heart className="h-3.5 w-3.5 fill-current" />
							)}
							{isSavedInDb
								? '소리 상자에 담겨 있어요'
								: saving
									? '저장 중…'
									: '이 소리 찜하기!'}
						</button>
					)}
				</div>

				{effectiveAudioUrl && (
					<audio ref={audioRef} controls src={effectiveAudioUrl} className="h-9 w-full" />
				)}
			</div>
		</div>
	);
}

export function SfxPairCard({
	output,
	fallbackIdeaTitle,
	savedSounds,
	onSoundSaved,
}: {
	output: SfxPairToolOutput;
	fallbackIdeaTitle?: string;
	savedSounds: SavedSoundItem[];
	onSoundSaved: () => void;
}) {
	const linkedTitle = output.sceneTitleKo || fallbackIdeaTitle;

	return (
		<div className="my-3 rounded-2xl border border-violet-500/40 bg-violet-950/25 p-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div className="flex items-center gap-2 text-sm font-bold text-violet-200">
					<Volume2 className="h-4 w-4 text-violet-400" />
					<span>🎵 어떤 소리가 더 어울릴까요? 2가지 중 골라 보세요!</span>
				</div>
				{linkedTitle && (
					<span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 text-xs font-semibold text-violet-200">
						🎬 연결된 놀이: {linkedTitle}
					</span>
				)}
			</div>

			<div className="mt-3 grid gap-3 sm:grid-cols-2">
				{(output.options ?? []).map((opt) => (
					<SingleSfxOptionBox
						key={opt.optionId}
						option={opt}
						sceneTitleKo={linkedTitle}
						savedSounds={savedSounds}
						onSoundSaved={onSoundSaved}
					/>
				))}
			</div>

			{output.costGuideKo && (
				<p className="mt-2.5 text-[11px] text-violet-300/75">
					💡 {output.costGuideKo} (한 번 만든 소리는 자동 저장되어 새로고침해도 무료예요!)
				</p>
			)}
		</div>
	);
}
