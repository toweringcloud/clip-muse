import { type FlueConversationPart, useFlueAgent } from '@flue/react';
import {
	Clapperboard,
	Gift,
	ImagePlus,
	Loader2,
	PlusCircle,
	Send,
	Sparkles,
	Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
	DEFAULT_VOICE_TUNING,
	type StockIdeaCandidate,
	type VoiceOptionItem,
	type VoiceTuningSettings,
} from '../shared/types.ts';
import { IdeaCardsList, type NicheToolOutput, SingleIdeaCard } from './IdeaCards.tsx';
import { type CompressedPropImage, compressImageUnder1MB } from './image-compressor.ts';
import { PropUploadStage } from './PropUploadStage.tsx';
import { SfxPairCard, type SfxPairToolOutput } from './SfxPairCard.tsx';
import {
	type SavedIdeaItem,
	type SavedSoundItem,
	TreasureBoxPanel,
} from './TreasureBoxPanel.tsx';
import {
	playClearHistoryChime,
	playDirectorTabChime,
	playHelloTabChime,
	playRecallToStageChime,
	playTreasureTabChime,
} from './ui-chime.ts';
import { VoiceRecorderButton } from './VoiceRecorderButton.tsx';
import { VoiceSelectorBar } from './VoiceSelectorBar.tsx';

type ViewTab = 'clip-muse' | 'treasure' | 'hello';

const QUICK_PROMPTS: Record<'clip-muse' | 'hello', { label: string; prompt: string }[]> = {
	'clip-muse': [
		{
			label: '🔥 오늘 요즘 유행하는 촬영 아이디어 추천해줘!',
			prompt:
				'요즘 한국이랑 해외에서 인기 많은 트렌드를 찾아서, 내가 책상 위에서 색종이랑 클레이로 재미있게 움직이며 찍을 수 있는 아이디어 3가지 알려줘!',
		},
		{
			label: '☁️ 하얀 클레이 구름 + 파스텔 색종이',
			prompt:
				'하얀 클레이로 만든 동글동글 구름이랑 파스텔 색종이가 있어! 스마트폰으로 멋지게 움직이면서 찍는 법이랑 어울리는 효과음 2가지도 같이 추천해줘!',
		},
		{
			label: '🎵 사각사각 종이 + 몽글몽글 바람 소리 만들기',
			prompt:
				'종이 별이 구름 사이로 미끄러질 때 어울리는 신비롭고 포근한 효과음 2가지를 만들어서 들려줘!',
		},
	],
	hello: [
		{
			label: '👋 안녕! 반갑게 인사하기',
			prompt: '안녕! 오늘 클립뮤즈 놀이터에서 어떤 걸 할 수 있는지 쉽게 알려줘!',
		},
	],
};

function ToolPartRenderer({
	part,
	selectedVoiceId,
	selectedVoiceName,
	tuning,
	savedIdeas,
	savedSounds,
	fallbackIdeaTitle,
	onIdeaSaved,
	onSoundSaved,
	onAskSfxForIdea,
}: {
	part: Extract<FlueConversationPart, { type: 'dynamic-tool' }>;
	selectedVoiceId: string;
	selectedVoiceName?: string;
	tuning: VoiceTuningSettings;
	savedIdeas: SavedIdeaItem[];
	savedSounds: SavedSoundItem[];
	fallbackIdeaTitle?: string;
	onIdeaSaved: () => void;
	onSoundSaved: () => void;
	onAskSfxForIdea: (idea: StockIdeaCandidate) => void;
}) {
	if (part.state === 'input-available') {
		const label =
			part.toolName === 'explore_stock_niches'
				? '🔍 소품 모양과 요즘 인기 트렌드를 살펴보고 3가지 컨셉 콘티를 만들고 있어요…'
				: part.toolName === 'propose_sfx_pair'
					? '🎵 고를 수 있는 효과음 2가지를 준비하고 있어요…'
					: '✨ 감독님이 준비 중이에요…';
		return (
			<div className="my-2 inline-flex items-center gap-2 rounded-xl border border-indigo-500/30 bg-indigo-950/30 px-3.5 py-2 text-xs text-indigo-200">
				<Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
				<span>{label}</span>
			</div>
		);
	}

	if (part.toolName === 'explore_stock_niches' && part.state === 'output-available') {
		return (
			<IdeaCardsList
				output={(part.output ?? {}) as NicheToolOutput}
				selectedVoiceId={selectedVoiceId}
				selectedVoiceName={selectedVoiceName}
				tuning={tuning}
				savedIdeas={savedIdeas}
				savedSounds={savedSounds}
				onIdeaSaved={onIdeaSaved}
				onSoundLinkChanged={onSoundSaved}
				onAskSfxForIdea={onAskSfxForIdea}
			/>
		);
	}

	if (part.toolName === 'propose_sfx_pair' && part.state === 'output-available') {
		return (
			<SfxPairCard
				output={(part.output ?? {}) as SfxPairToolOutput}
				fallbackIdeaTitle={fallbackIdeaTitle}
				savedSounds={savedSounds}
				onSoundSaved={onSoundSaved}
			/>
		);
	}

	return null;
}

export function App() {
	const [tab, setTab] = useState<ViewTab>('clip-muse');
	const [sessionMap, setSessionMap] = useState<Record<'clip-muse' | 'hello', string>>(() => {
		const fallback = { 'clip-muse': 'studio-1', hello: 'hello-1' };
		try {
			const raw = localStorage.getItem('clipmuse_session_map');
			if (raw) {
				const parsed = JSON.parse(raw) as Partial<Record<'clip-muse' | 'hello', string>>;
				return {
					'clip-muse': parsed['clip-muse'] || fallback['clip-muse'],
					hello: parsed.hello || fallback.hello,
				};
			}
		} catch {
			// Ignore storage read error
		}
		return fallback;
	});
	const [input, setInput] = useState('');
	const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
	const [savedIdeas, setSavedIdeas] = useState<SavedIdeaItem[]>([]);
	const [savedSounds, setSavedSounds] = useState<SavedSoundItem[]>([]);
	const [stagedIdea, setStagedIdea] = useState<StockIdeaCandidate | null>(null);
	const [lastFocusedIdeaTitle, setLastFocusedIdeaTitle] = useState<string>('');
	const [inlineUploading, setInlineUploading] = useState(false);
	const inlinePhotoInputRef = useRef<HTMLInputElement | null>(null);
	const [voices, setVoices] = useState<VoiceOptionItem[]>([]);
	const [selectedVoiceId, setSelectedVoiceId] = useState<string>(() => {
		try {
			return localStorage.getItem('clipmuse_voice_id') ?? '';
		} catch {
			return '';
		}
	});
	const [voiceTuning, setVoiceTuning] = useState<VoiceTuningSettings>(() => {
		try {
			const raw = localStorage.getItem('clipmuse_voice_tuning');
			if (raw) {
				return { ...DEFAULT_VOICE_TUNING, ...(JSON.parse(raw) as Partial<VoiceTuningSettings>) };
			}
		} catch {
			// Ignore parse error
		}
		return DEFAULT_VOICE_TUNING;
	});

	const activeAgentName: 'clip-muse' | 'hello' = tab === 'hello' ? 'hello' : 'clip-muse';
	const conversationId = sessionMap[activeAgentName];
	const agent = useFlueAgent({
		url: `/agents/${activeAgentName}/${conversationId}`,
	});

	const isBusy = agent.status === 'submitted' || agent.status === 'streaming';

	const refreshTreasureBox = useCallback(async () => {
		try {
			const [ideasRes, soundsRes] = await Promise.all([
				fetch('/api/ideas'),
				fetch('/api/sounds'),
			]);
			if (ideasRes.ok) {
				const d = (await ideasRes.json()) as { items?: SavedIdeaItem[] };
				setSavedIdeas(d.items ?? []);
			}
			if (soundsRes.ok) {
				const d = (await soundsRes.json()) as { items?: SavedSoundItem[] };
				setSavedSounds(d.items ?? []);
			}
		} catch {
			// Ignore background refresh error
		}
	}, []);

	useEffect(() => {
		refreshTreasureBox();
	}, [refreshTreasureBox]);

	useEffect(() => {
		let cancelled = false;
		fetch('/api/voices')
			.then((r) =>
				r.ok
					? (r.json() as Promise<{ defaultVoiceId?: string; voices?: VoiceOptionItem[] }>)
					: null,
			)
			.then((data) => {
				if (cancelled || !data) return;
				const list = data.voices ?? [];
				setVoices(list);
				setSelectedVoiceId((prev) => {
					if (prev && list.some((v) => v.voiceId === prev)) return prev;
					return data.defaultVoiceId ?? list[0]?.voiceId ?? '';
				});
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, []);

	function handleChangeVoice(nextVoiceId: string) {
		setSelectedVoiceId(nextVoiceId);
		try {
			localStorage.setItem('clipmuse_voice_id', nextVoiceId);
		} catch {
			// Ignore storage quota errors
		}
	}

	function handleChangeTuning(nextTuning: VoiceTuningSettings) {
		setVoiceTuning(nextTuning);
		try {
			localStorage.setItem('clipmuse_voice_tuning', JSON.stringify(nextTuning));
		} catch {
			// Ignore storage quota errors
		}
	}

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		const trimmed = input.trim();
		if (!trimmed || isBusy) return;
		setInput('');
		setVoiceNotice(null);
		if (tab === 'treasure') setTab('clip-muse');
		await agent.sendMessage(trimmed);
	}

	async function handleVoiceTranscript(text: string) {
		setVoiceNotice(`🎙️ 들은 이야기: "${text}"`);
		if (tab === 'treasure') setTab('clip-muse');
		await agent.sendMessage(text);
	}

	function handleRecallIdeaToMain(idea: StockIdeaCandidate) {
		playRecallToStageChime();
		setStagedIdea(idea);
		setLastFocusedIdeaTitle(idea.title);
		setTab('clip-muse');
		window.scrollTo({ top: 0, behavior: 'smooth' });
	}

	async function handleAskSfxForIdea(idea: StockIdeaCandidate) {
		setLastFocusedIdeaTitle(idea.title);
		if (tab === 'treasure') {
			setStagedIdea(idea);
			setTab('clip-muse');
		}
		await agent.sendMessage(
			`"${idea.title}" 장면에 딱 어울리는 서로 다른 느낌의 효과음 2가지를 만들어서 골라 들을 수 있게 해줘! (sceneTitleKo는 "${idea.title}"로 맞춰줘)`,
		);
	}

	async function handleDeleteIdea(id: string) {
		await fetch(`/api/ideas/${id}`, { method: 'DELETE' });
		if (stagedIdea?.id === id) {
			setStagedIdea(null);
		}
		refreshTreasureBox();
	}

	async function handleDeleteSound(id: string) {
		await fetch(`/api/sounds/${id}`, { method: 'DELETE' });
		refreshTreasureBox();
	}

	async function handleSubmitProps(photos: CompressedPropImage[], note: string) {
		if (photos.length === 0 || isBusy) return;
		setVoiceNotice(null);
		if (tab === 'treasure') setTab('clip-muse');

		const fd = new FormData();
		for (const p of photos) {
			fd.append('photos', p.file);
		}
		const uploadRes = await fetch('/api/props/upload', {
			method: 'POST',
			body: fd,
		});
		if (!uploadRes.ok) {
			const errData = (await uploadRes.json().catch(() => ({}))) as { error?: string };
			throw new Error(errData.error ?? '소품 사진 업로드에 실패했어요.');
		}
		const { batchId } = (await uploadRes.json()) as { batchId: string; imageUrls: string[] };

		const userText =
			note ||
			`내가 만든 소품 사진 ${photos.length}장이야! 이 소품들의 모양과 색감을 살려서 서로 다른 3가지 컨셉의 참신한 촬영 콘티 슬라이드 쇼로 추천해줘!`;

		await agent.sendMessage(`${userText}\n\n[소품사진묶음:${batchId}]`, {
			images: photos.map((p) => ({
				type: 'image' as const,
				data: p.base64Data,
				mimeType: p.mimeType,
				filename: p.file.name,
			})),
		});
	}

	async function handleInlinePhotosPicked(fileList: FileList | null) {
		if (!fileList || isBusy || inlineUploading) return;
		const rawFiles = Array.from(fileList)
			.filter((f) => f.type.startsWith('image/'))
			.slice(0, 3);
		if (rawFiles.length === 0) return;

		setInlineUploading(true);
		setVoiceNotice('📸 소품 사진을 1MB 이하로 줄여서 감독님께 보내고 있어요…');
		try {
			const compressed: CompressedPropImage[] = [];
			for (const f of rawFiles) {
				compressed.push(await compressImageUnder1MB(f));
			}
			const note = input.trim();
			setInput('');
			await handleSubmitProps(compressed, note);
			for (const c of compressed) {
				URL.revokeObjectURL(c.previewUrl);
			}
			setVoiceNotice(null);
		} catch (err) {
			setVoiceNotice(
				`⚠️ ${err instanceof Error ? err.message : '사진을 보내는 중 문제가 생겼어요.'}`,
			);
		} finally {
			setInlineUploading(false);
			if (inlinePhotoInputRef.current) {
				inlinePhotoInputRef.current.value = '';
			}
		}
	}

	function resetActiveSession(withClearChime = false) {
		if (withClearChime) {
			playClearHistoryChime();
		}
		const nextId = `${activeAgentName}-${Date.now().toString(36)}`;
		setSessionMap((prev) => {
			const nextMap = { ...prev, [activeAgentName]: nextId };
			try {
				localStorage.setItem('clipmuse_session_map', JSON.stringify(nextMap));
			} catch {
				// Ignore storage quota errors
			}
			return nextMap;
		});
		setStagedIdea(null);
		setLastFocusedIdeaTitle('');
		setVoiceNotice(null);
		setInput('');
	}

	function handleNewSession() {
		resetActiveSession(false);
	}

	function handleClearPlaygroundHistory() {
		resetActiveSession(true);
	}

	const visibleMessages = agent.messages.filter((m) => m.role !== 'system');
	const hasPlaygroundHistory = visibleMessages.length > 0 || Boolean(stagedIdea);

	const totalTreasures = savedIdeas.length + savedSounds.length;
	const selectedVoiceName = voices.find((v) => v.voiceId === selectedVoiceId)?.name;

	return (
		<div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 pb-6 sm:px-6">
			{/* Sticky Top Header + Voice Picker */}
			<div className="sticky top-0 z-40 -mx-4 bg-slate-950/90 px-4 pt-4 pb-3 backdrop-blur-md sm:-mx-6 sm:px-6">
				<header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-800 bg-slate-900/95 px-5 py-4 shadow-lg">
					<div className="flex items-center gap-3">
						<div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-400 ring-1 ring-indigo-500/30">
							<Clapperboard className="h-6 w-6" />
						</div>
						<div>
							<h1 className="text-lg font-extrabold tracking-tight text-white">
								🎬 클립뮤즈 (ClipMuse)
							</h1>
							<p className="text-xs text-slate-300">
								내가 만든 귀여운 소품을 멋진 카메라 움직임과 효과음으로 완성하는 촬영 놀이터!
							</p>
						</div>
					</div>

					{/* Child-friendly Navigation */}
					<div className="flex flex-wrap items-center gap-2">
						<div className="inline-flex rounded-2xl border border-slate-800 bg-slate-950 p-1">
							<button
								type="button"
								onClick={() => {
									playDirectorTabChime();
									setTab('clip-muse');
								}}
								className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
									tab === 'clip-muse'
										? 'bg-indigo-600 text-white shadow'
										: 'text-slate-400 hover:text-slate-200'
								}`}
							>
								<Sparkles className="h-3.5 w-3.5" />
								클립뮤즈 감독님
							</button>

							<button
								type="button"
								onClick={() => {
									playTreasureTabChime();
									setTab('treasure');
									refreshTreasureBox();
								}}
								className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
									tab === 'treasure'
										? 'bg-amber-500 text-slate-950 shadow'
										: 'text-slate-400 hover:text-slate-200'
								}`}
							>
								<Gift className="h-3.5 w-3.5" />내 보물함
								{totalTreasures > 0 && (
									<span className="rounded-full bg-slate-900/80 px-1.5 py-0.2 text-[10px] text-amber-300">
										{totalTreasures}
									</span>
								)}
							</button>

							<button
								type="button"
								onClick={() => {
									playHelloTabChime();
									setTab('hello');
								}}
								className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
									tab === 'hello'
										? 'bg-indigo-600 text-white shadow'
										: 'text-slate-400 hover:text-slate-200'
								}`}
							>
								👋 인사하기
							</button>
						</div>

						{tab !== 'treasure' && (
							<>
								<button
									type="button"
									onClick={handleNewSession}
									title="새로운 이야기 시작하기"
									className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-300 transition hover:border-slate-700 hover:text-white"
								>
									<PlusCircle className="h-3.5 w-3.5" />새 대화
								</button>

								{hasPlaygroundHistory && (
									<button
										type="button"
										disabled={isBusy}
										onClick={handleClearPlaygroundHistory}
										title="메인 놀이터 대화 히스토리 모두 비우기"
										className="inline-flex items-center gap-1.5 rounded-2xl border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs font-bold text-rose-200 transition hover:border-rose-400 hover:bg-rose-500/20 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
									>
										<Trash2 className="h-3.5 w-3.5" />
										히스토리 비우기
									</button>
								)}
							</>
						)}
					</div>
				</header>

				{/* Voice Picker Bar (visible on both ClipMuse & Treasure Box so voice guide works identically!) */}
				{(tab === 'clip-muse' || tab === 'treasure') && (
					<VoiceSelectorBar
						voices={voices}
						selectedVoiceId={selectedVoiceId}
						onChangeVoiceId={handleChangeVoice}
						tuning={voiceTuning}
						onChangeTuning={handleChangeTuning}
					/>
				)}
			</div>

			{/* Main Content */}
			<main className="mt-1 flex flex-1 flex-col justify-between rounded-3xl border border-slate-800 bg-slate-900/45 p-4 sm:p-6">
				{tab === 'treasure' ? (
					<TreasureBoxPanel
						ideas={savedIdeas}
						sounds={savedSounds}
						selectedVoiceId={selectedVoiceId}
						selectedVoiceName={selectedVoiceName}
						tuning={voiceTuning}
						onRefresh={refreshTreasureBox}
						onDeleteIdea={handleDeleteIdea}
						onDeleteSound={handleDeleteSound}
						onRecallIdeaToMain={handleRecallIdeaToMain}
						onAskSfxForIdea={handleAskSfxForIdea}
					/>
				) : (
					<>
						<div className="space-y-4 overflow-y-auto pr-1">
							{/* Main Playground History Header & Clear Action */}
							{hasPlaygroundHistory && (
								<div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800/90 bg-slate-950/70 px-3.5 py-2 text-xs">
									<span className="text-slate-400">
										💬 지금 놀이터 대화 기록 ({visibleMessages.length}개) ·{' '}
										<span className="text-slate-500">보물함에 담은 아이디어와 소리는 그대로 안전해요!</span>
									</span>
									<button
										type="button"
										disabled={isBusy}
										onClick={handleClearPlaygroundHistory}
										title="메인 놀이터의 대화 히스토리를 깨끗하게 비우기"
										className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-[11px] font-bold text-rose-200 transition hover:border-rose-400 hover:bg-rose-500/20 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
									>
										<Trash2 className="h-3.5 w-3.5" />
										히스토리 비우기
									</button>
								</div>
							)}

							{/* Recalled Idea Stage on Main Playground */}
							{tab === 'clip-muse' && stagedIdea && (
								<div className="mb-2">
									<SingleIdeaCard
										idea={stagedIdea}
										mode="stage"
										selectedVoiceId={selectedVoiceId}
										selectedVoiceName={selectedVoiceName}
										tuning={voiceTuning}
										savedIdeas={savedIdeas}
										savedSounds={savedSounds}
										onSaved={refreshTreasureBox}
										onSoundLinkChanged={refreshTreasureBox}
										onAskSfxForIdea={handleAskSfxForIdea}
										onDismissStage={() => setStagedIdea(null)}
									/>
								</div>
							)}

							{agent.messages.length === 0 && !stagedIdea ? (
								tab === 'clip-muse' ? (
									<PropUploadStage
										key={conversationId}
										disabled={isBusy}
										onSubmitProps={handleSubmitProps}
										onQuickPrompt={(prompt) => agent.sendMessage(prompt)}
										quickPrompts={QUICK_PROMPTS['clip-muse']}
									/>
								) : (
									<div className="my-10 text-center">
										<p className="text-lg font-extrabold text-white">
											👋 안녕! 클립뮤즈 안내 친구에게 인사해 보세요!
										</p>
										<p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-slate-300">
											클립뮤즈 놀이터가 잘 연결되어 있는지 가볍게 인사를 나누어 볼 수 있어요.
										</p>

										<div className="mt-6 flex flex-wrap justify-center gap-2">
											{QUICK_PROMPTS.hello.map((item) => (
												<button
													key={item.label}
													type="button"
													onClick={() => agent.sendMessage(item.prompt)}
													className="rounded-2xl border border-slate-700/80 bg-slate-800/70 px-4 py-2.5 text-xs font-semibold text-slate-100 transition hover:border-indigo-400 hover:bg-slate-800"
												>
													{item.label}
												</button>
											))}
										</div>
									</div>
								)
							) : (
								agent.messages
									.filter((m) => m.role !== 'system')
									.map((message) => {
										const isUser = message.role === 'user';
										const imageParts = message.parts.filter(
											(
												p,
											): p is Extract<FlueConversationPart, { type: 'file' }> =>
												p.type === 'file' &&
												typeof p.mediaType === 'string' &&
												p.mediaType.startsWith('image/') &&
												Boolean(p.url),
										);

										return (
											<div
												key={message.id}
												className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
											>
												<div
													className={`w-full max-w-3xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
														isUser
															? 'w-auto bg-indigo-600 text-white'
															: 'border border-slate-800 bg-slate-900/90 text-slate-100'
													}`}
												>
													{imageParts.length > 0 && (
														<div className="mb-2.5 flex flex-wrap gap-2">
															{imageParts.map((img, imgIdx) => (
																<img
																	key={`${message.id}-img-${imgIdx}`}
																	src={img.url}
																	alt={img.filename ?? `소품 사진 ${imgIdx + 1}`}
																	className="h-24 w-24 rounded-xl border border-white/25 object-cover shadow-sm sm:h-28 sm:w-28"
																/>
															))}
														</div>
													)}

													{message.parts.map((part, idx) => {
														if (part.type === 'text') {
															const cleanedText = part.text
																.replace(/\n*\s*\[소품사진묶음:[^\]]+\]/g, '')
																.trim();
															if (!cleanedText) return null;
															return (
																<div
																	key={`${message.id}-text-${idx}`}
																	className="prose prose-invert prose-sm max-w-none prose-p:my-1.5 prose-li:my-0.5"
																>
																	<ReactMarkdown remarkPlugins={[remarkGfm]}>
																		{cleanedText}
																	</ReactMarkdown>
																</div>
															);
														}
														if (part.type === 'dynamic-tool') {
															return (
																<ToolPartRenderer
																	key={part.toolCallId}
																	part={part}
																	selectedVoiceId={selectedVoiceId}
																	selectedVoiceName={selectedVoiceName}
																	tuning={voiceTuning}
																	savedIdeas={savedIdeas}
																	savedSounds={savedSounds}
																	fallbackIdeaTitle={lastFocusedIdeaTitle || stagedIdea?.title}
																	onIdeaSaved={refreshTreasureBox}
																	onSoundSaved={refreshTreasureBox}
																	onAskSfxForIdea={handleAskSfxForIdea}
																/>
															);
														}
														return null;
													})}
												</div>
											</div>
										);
									})
							)}

							{isBusy && (
								<div className="flex items-center gap-2 text-xs font-medium text-indigo-300">
									<span className="h-2.5 w-2.5 animate-ping rounded-full bg-indigo-400" />
									<span>감독님이 재미있는 촬영 아이디어와 소리를 찾고 있어요…</span>
								</div>
							)}

							{agent.error && (
								<div className="rounded-2xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-xs text-rose-200">
									앗, 잠깐 연결이 멈췄어요: {agent.error.message}
								</div>
							)}
						</div>

						{/* Voice & Text Input Bar */}
						<div className="mt-6 border-t border-slate-800/80 pt-4">
							{voiceNotice && (
								<p className="mb-2 text-xs font-medium text-pink-300">{voiceNotice}</p>
							)}

							{(agent.messages.length > 0 || stagedIdea) && (
								<div className="mb-2.5 flex flex-wrap gap-1.5">
									{QUICK_PROMPTS[activeAgentName].map((item) => (
										<button
											key={item.label}
											type="button"
											disabled={isBusy}
											onClick={() => agent.sendMessage(item.prompt)}
											className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-indigo-500/50 hover:text-white disabled:opacity-50"
										>
											{item.label}
										</button>
									))}
								</div>
							)}

							<form onSubmit={handleSubmit} className="flex flex-wrap gap-2 sm:flex-nowrap">
								<VoiceRecorderButton
									disabled={isBusy || inlineUploading}
									onTranscriptReady={handleVoiceTranscript}
									onError={(msg) => setVoiceNotice(`⚠️ ${msg}`)}
								/>

								{tab === 'clip-muse' && (
									<>
										<input
											ref={inlinePhotoInputRef}
											type="file"
											accept="image/*"
											multiple
											className="hidden"
											onChange={(e) => handleInlinePhotosPicked(e.target.files)}
										/>
										<button
											type="button"
											disabled={isBusy || inlineUploading}
											onClick={() => inlinePhotoInputRef.current?.click()}
											title="소품 사진 1~3장 올리기 (자동 1MB 이하 압축)"
											className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-700 bg-slate-900 px-3.5 py-3 text-xs font-bold text-indigo-200 transition hover:border-indigo-400 hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
										>
											{inlineUploading ? (
												<Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
											) : (
												<ImagePlus className="h-4 w-4 text-indigo-400" />
											)}
											<span>소품 사진</span>
										</button>
									</>
								)}

								<input
									type="text"
									value={input}
									onChange={(e) => setInput(e.target.value)}
									placeholder="만든 소품이나 듣고 싶은 효과음을 적어보세요! (예: 클레이 구름, 사각사각 종이 소리)"
									className="min-w-[200px] flex-1 rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
								/>

								<button
									type="submit"
									disabled={!input.trim() || isBusy || inlineUploading}
									className="inline-flex items-center gap-1.5 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
								>
									<Send className="h-4 w-4" />
									보내기
								</button>
							</form>
						</div>
					</>
				)}
			</main>
		</div>
	);
}
