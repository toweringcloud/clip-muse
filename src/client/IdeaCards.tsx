import {
	Check,
	ChevronDown,
	ChevronUp,
	Copy,
	ExternalLink,
	Loader2,
	Sparkles,
	Star,
	Volume2,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { StockIdeaCandidate, TrendSourceLink } from '../shared/types.ts';

export interface NicheToolOutput {
	mode?: string;
	analyzedMaterials?: string;
	copyrightSafety?: {
		safe: boolean;
		detectedTerms?: string[];
		advice: string;
	};
	trendSummary?: string;
	publicTrendSources?: TrendSourceLink[];
	ideas?: StockIdeaCandidate[];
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

function SingleIdeaCard({
	idea,
	index,
	selectedVoiceId,
	selectedVoiceName,
	onSaved,
	onAskSfxForIdea,
}: {
	idea: StockIdeaCandidate;
	index: number;
	selectedVoiceId: string;
	selectedVoiceName?: string;
	onSaved: () => void;
	onAskSfxForIdea: (idea: StockIdeaCandidate) => void;
}) {
	const [ttsLoading, setTtsLoading] = useState(false);
	// Cache object URLs per voiceId in browser memory too
	const [ttsUrlByVoice, setTtsUrlByVoice] = useState<Record<string, string>>({});
	const [activeAudioUrl, setActiveAudioUrl] = useState<string | null>(null);
	const [wasCachedFree, setWasCachedFree] = useState(false);
	const [saving, setSaving] = useState(false);
	const [saved, setSaved] = useState(false);
	const [showParentPack, setShowParentPack] = useState(false);
	const audioRef = useRef<HTMLAudioElement | null>(null);

	async function handlePlayVoiceGuide() {
		const voiceKey = selectedVoiceId || 'default';
		const existingUrl = ttsUrlByVoice[voiceKey];

		if (existingUrl) {
			setActiveAudioUrl(existingUrl);
			setWasCachedFree(true);
			setTimeout(() => {
				if (audioRef.current) {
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
					text:
						idea.voiceGuideScript ||
						`${idea.title}! ${idea.propTip} ${idea.cameraMission} ${idea.copySpaceTip}`,
				}),
			});
			if (!res.ok) throw new Error('TTS failed');

			const cacheHeader = res.headers.get('X-Audio-Cache');
			setWasCachedFree(cacheHeader === 'HIT');

			const blob = await res.blob();
			const url = URL.createObjectURL(blob);
			setTtsUrlByVoice((prev) => ({ ...prev, [voiceKey]: url }));
			setActiveAudioUrl(url);
			setTimeout(() => {
				audioRef.current?.play().catch(() => {});
			}, 60);
		} catch {
			alert('목소리 가이드를 불러오지 못했어요. 잠시 후 다시 눌러주세요!');
		} finally {
			setTtsLoading(false);
		}
	}

	async function handleSaveIdea() {
		if (saving || saved) return;
		setSaving(true);
		try {
			const res = await fetch('/api/ideas', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(idea),
			});
			if (res.ok) {
				setSaved(true);
				onSaved();
			}
		} finally {
			setSaving(false);
		}
	}

	const currentVoiceCached = Boolean(ttsUrlByVoice[selectedVoiceId || 'default']);

	return (
		<div className="rounded-2xl border border-indigo-500/30 bg-slate-900/95 p-4 shadow-md">
			<div className="flex flex-wrap items-start justify-between gap-2">
				<div>
					<span className="inline-block rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-xs font-bold text-indigo-300">
						추천 놀이 {index + 1}
					</span>
					<h4 className="mt-1 text-base font-bold text-white">{idea.title}</h4>
					<p className="mt-0.5 text-xs text-slate-300">{idea.summary}</p>
				</div>

				<button
					type="button"
					onClick={handleSaveIdea}
					disabled={saving || saved}
					className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
						saved
							? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40'
							: 'bg-amber-500 text-slate-950 hover:bg-amber-400'
					}`}
				>
					<Star className={`h-3.5 w-3.5 ${saved ? 'fill-amber-300' : 'fill-slate-950'}`} />
					{saved ? '보물함에 담겼어요!' : saving ? '담는 중…' : '내 보물함에 담기'}
				</button>
			</div>

			{/* Child-friendly Step-by-Step Mission */}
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
				<p className="text-[11px] text-slate-400">💡 인기 비결: {idea.trendReason}</p>
			</div>

			{/* Action Buttons: Voice Guide Preview + Request 2 SFX */}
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
						: currentVoiceCached
							? `🔊 ${selectedVoiceName ? `${selectedVoiceName} 목소리 ` : ''}다시 듣기 (무료)`
							: `🔊 ${selectedVoiceName ? `${selectedVoiceName} 목소리로 ` : ''}촬영 가이드 듣기`}
				</button>

				<button
					type="button"
					onClick={() => onAskSfxForIdea(idea)}
					className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/40 bg-violet-500/20 px-3.5 py-2 text-xs font-bold text-violet-200 transition hover:bg-violet-500/30"
				>
					<Sparkles className="h-3.5 w-3.5 text-violet-300" />🎵 어울리는 효과음 2개 만들기
				</button>

				{wasCachedFree && (
					<span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
						✨ 저장된 목소리 (무료 재생)
					</span>
				)}
			</div>

			{activeAudioUrl && (
				<audio ref={audioRef} controls src={activeAudioUrl} className="mt-2.5 h-9 w-full" />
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
			<div className="mt-3 border-t border-slate-800 pt-2">
				<button
					type="button"
					onClick={() => setShowParentPack((v) => !v)}
					className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-400 hover:text-slate-200"
				>
					<span>👨‍👩‍👧 엄마 아빠용 업로드 제목 &amp; 검색어 꾸러미 보기</span>
					{showParentPack ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
				</button>

				{showParentPack && (
					<div className="mt-2 space-y-2 rounded-xl bg-slate-950 p-3 text-xs">
						<div className="space-y-1">
							<div className="flex items-center justify-between">
								<strong className="text-emerald-300">🇰🇷 국내 스톡 사이트용</strong>
								<SmallCopyButton text={idea.krTags} label="한글 검색어 복사" />
							</div>
							<p className="text-slate-200">제목: {idea.krTitle}</p>
							<p className="text-[11px] text-slate-400">{idea.krTags}</p>
						</div>

						<div className="space-y-1 border-t border-slate-800 pt-2">
							<div className="flex items-center justify-between">
								<strong className="text-sky-300">🌍 해외 스톡 사이트용</strong>
								<SmallCopyButton text={idea.enTags} label="영어 검색어 복사" />
							</div>
							<p className="text-slate-200">Title: {idea.enTitle}</p>
							<p className="font-mono text-[11px] text-slate-400">{idea.enTags}</p>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}

export function IdeaCardsList({
	output,
	selectedVoiceId,
	selectedVoiceName,
	onIdeaSaved,
	onAskSfxForIdea,
}: {
	output: NicheToolOutput;
	selectedVoiceId: string;
	selectedVoiceName?: string;
	onIdeaSaved: () => void;
	onAskSfxForIdea: (idea: StockIdeaCandidate) => void;
}) {
	return (
		<div className="my-3 space-y-3">
			{output.copyrightSafety && !output.copyrightSafety.safe && (
				<div className="rounded-xl border border-amber-400/50 bg-amber-950/50 p-3 text-xs text-amber-200">
					⚠️ {output.copyrightSafety.advice}
				</div>
			)}

			{output.trendSummary && (
				<div className="rounded-xl border border-indigo-500/30 bg-indigo-950/30 px-3.5 py-2.5 text-xs text-indigo-200">
					📈 <strong>오늘의 국내·해외 유행 소식:</strong> {output.trendSummary}
				</div>
			)}

			<div className="space-y-3">
				{(output.ideas ?? []).map((idea, idx) => (
					<SingleIdeaCard
						key={idea.id}
						idea={idea}
						index={idx}
						selectedVoiceId={selectedVoiceId}
						selectedVoiceName={selectedVoiceName}
						onSaved={onIdeaSaved}
						onAskSfxForIdea={onAskSfxForIdea}
					/>
				))}
			</div>
		</div>
	);
}
