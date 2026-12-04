import { type FlueConversationPart, useFlueAgent } from '@flue/react';
import {
	Check,
	Clapperboard,
	Copy,
	PlusCircle,
	Send,
	Sparkles,
	Volume2,
	Wrench,
} from 'lucide-react';
import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

type AgentMode = 'clip-muse' | 'hello';

interface SfxOutputShape {
	mode?: string;
	sceneLabelKo?: string;
	sfxPromptEn?: string;
	durationSeconds?: number;
	audioDataUrl?: string | null;
	foleyTipKo?: string;
}

interface SavedPackageOutputShape {
	saved?: boolean;
	totalSavedClips?: number;
	package?: {
		conceptTitle?: string;
		categoryKo?: string;
		kr?: { title?: string; tagCount?: number; copyPasteTags?: string };
		en?: { title?: string; tagCount?: number; copyPasteTags?: string };
	};
}

const QUICK_PROMPTS: Record<AgentMode, { label: string; prompt: string }[]> = {
	'clip-muse': [
		{
			label: '☁️ 클레이 구름 + 파스텔 색종이',
			prompt:
				'하얀 클레이로 만든 동글동글 구름 모양 소품이랑 파스텔 색종이 있어! 책상 스탠드 켜고 스마트폰으로 신기하게 움직이면서 찍을 수 있는 스톡 아이디어 3가지 알려줘.',
		},
		{
			label: '🪵 나무 블록 + 투명 구슬 탑',
			prompt:
				'작은 원목 블록이랑 투명 구슬로 미니 탑을 쌓았어! 가만히 정면에서 찍는 거 말고 감각적인 카메라 무빙 아이디어 추천해줘.',
		},
		{
			label: '✅ 1번 컨셉으로 확정 (풀 패키지 요청)',
			prompt:
				'1번 아이디어가 제일 재밌어 보여! 이걸로 눈높이 카메라 무빙 콘티, 맞춤 효과음(SFX), 그리고 아빠가 복붙할 한/영 스톡 태그 패키지까지 만들어줘!',
		},
	],
	hello: [
		{
			label: '👋 Hello Flue 인사하기',
			prompt: '안녕 Flue! Cloudflare Workers AI 연결 상태를 알려줘!',
		},
		{
			label: '🎬 ClipMuse 소개 듣기',
			prompt: '이 프로젝트에서 ClipMuse 에이전트는 어떤 역할을 해?',
		},
	],
};

function CopyButton({ text, label }: { text: string; label: string }) {
	const [copied, setCopied] = useState(false);

	async function handleCopy() {
		await navigator.clipboard.writeText(text);
		setCopied(true);
		setTimeout(() => setCopied(false), 1800);
	}

	return (
		<button
			type="button"
			onClick={handleCopy}
			className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-indigo-400 hover:bg-slate-800"
		>
			{copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
			{copied ? '복사 완료!' : label}
		</button>
	);
}

function ToolPartCard({ part }: { part: Extract<FlueConversationPart, { type: 'dynamic-tool' }> }) {
	if (part.toolName === 'generate_sfx' && part.state === 'output-available') {
		const out = (part.output ?? {}) as SfxOutputShape;
		return (
			<div className="my-2 rounded-xl border border-violet-500/30 bg-violet-950/30 p-3.5 text-xs">
				<div className="flex items-center justify-between gap-2 font-semibold text-violet-200">
					<span className="inline-flex items-center gap-1.5">
						<Volume2 className="h-4 w-4 text-violet-400" />
						ElevenLabs SFX 스튜디오 — {out.sceneLabelKo ?? '맞춤 효과음'}
					</span>
					<span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-[11px] text-violet-300">
						{out.mode === 'live-elevenlabs' ? 'MP3 생성 완료' : '프롬프트 프리셋'}
					</span>
				</div>
				{out.sfxPromptEn && (
					<div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-slate-900/80 px-3 py-2 font-mono text-[11px] text-slate-300">
						<span className="truncate">Prompt: &quot;{out.sfxPromptEn}&quot;</span>
						<CopyButton text={out.sfxPromptEn} label="프롬프트 복사" />
					</div>
				)}
				{out.audioDataUrl && (
					<div className="mt-2.5 flex flex-wrap items-center gap-3">
						<audio controls src={out.audioDataUrl} className="h-9 max-w-full flex-1" />
						<a
							href={out.audioDataUrl}
							download="clipmuse-sfx.mp3"
							className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500"
						>
							MP3 다운로드
						</a>
					</div>
				)}
				{out.foleyTipKo && <p className="mt-2 text-slate-300/90">{out.foleyTipKo}</p>}
			</div>
		);
	}

	if (part.toolName === 'save_stock_package' && part.state === 'output-available') {
		const out = (part.output ?? {}) as SavedPackageOutputShape;
		const pkg = out.package;
		if (pkg) {
			return (
				<div className="my-2 rounded-xl border border-emerald-500/30 bg-emerald-950/25 p-4 text-xs">
					<div className="flex items-center justify-between">
						<span className="font-semibold text-emerald-300">
							📦 스톡 업로드 메타데이터 패키지 (누적 저장 {out.totalSavedClips ?? 1}건)
						</span>
						{pkg.categoryKo && (
							<span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-emerald-200">
								{pkg.categoryKo}
							</span>
						)}
					</div>

					{pkg.kr && (
						<div className="mt-3 space-y-1.5 rounded-lg border border-slate-800 bg-slate-900/80 p-3">
							<div className="flex items-center justify-between gap-2">
								<strong className="text-slate-200">🇰🇷 국내 플랫폼용 ({pkg.kr.tagCount}개 태그)</strong>
								<CopyButton text={pkg.kr.copyPasteTags ?? ''} label="한글 태그 전체 복사" />
							</div>
							<p className="text-slate-300">제목: {pkg.kr.title}</p>
							<p className="leading-relaxed text-slate-400">{pkg.kr.copyPasteTags}</p>
						</div>
					)}

					{pkg.en && (
						<div className="mt-2.5 space-y-1.5 rounded-lg border border-slate-800 bg-slate-900/80 p-3">
							<div className="flex items-center justify-between gap-2">
								<strong className="text-slate-200">🌍 글로벌 플랫폼용 ({pkg.en.tagCount}개 태그)</strong>
								<CopyButton text={pkg.en.copyPasteTags ?? ''} label="영문 태그 전체 복사" />
							</div>
							<p className="text-slate-300">Title: {pkg.en.title}</p>
							<p className="font-mono text-[11px] leading-relaxed text-slate-400">
								{pkg.en.copyPasteTags}
							</p>
						</div>
					)}
				</div>
			);
		}
	}

	return (
		<div className="my-1.5 inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-400">
			<Wrench className="h-3.5 w-3.5 text-amber-400" />
			<span>
				도구 실행: <code className="text-slate-200">{part.toolName}</code>
			</span>
			<span className="text-[11px] text-slate-500">
				{part.state === 'input-available'
					? '실행 중…'
					: part.state === 'output-error'
						? '오류'
						: '완료'}
			</span>
		</div>
	);
}

export function App() {
	const [mode, setMode] = useState<AgentMode>('clip-muse');
	const [sessionMap, setSessionMap] = useState<Record<AgentMode, string>>({
		'clip-muse': 'studio-1',
		hello: 'hello-1',
	});
	const [input, setInput] = useState('');

	const conversationId = sessionMap[mode];
	const agent = useFlueAgent({
		url: `/agents/${mode}/${conversationId}`,
	});

	const isBusy = agent.status === 'submitted' || agent.status === 'streaming';

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		const trimmed = input.trim();
		if (!trimmed || isBusy) return;
		setInput('');
		await agent.sendMessage(trimmed);
	}

	function handleNewSession() {
		const nextId = `${mode}-${Date.now().toString(36)}`;
		setSessionMap((prev) => ({ ...prev, [mode]: nextId }));
	}

	return (
		<div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-6 sm:px-6">
			{/* Header */}
			<header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 px-5 py-4 backdrop-blur">
				<div className="flex items-center gap-3">
					<div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-400 ring-1 ring-indigo-500/30">
						<Clapperboard className="h-5 w-5" />
					</div>
					<div>
						<div className="flex items-center gap-2">
							<h1 className="text-lg font-bold tracking-tight text-white">ClipMuse (클립뮤즈)</h1>
							<span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
								Flue + Workers AI
							</span>
						</div>
						<p className="text-xs text-slate-400">
							미니멀 오브제 소품 × 카메라 무빙 스톡 영상 감독 & 한/영 메타데이터 에이전트
						</p>
					</div>
				</div>

				{/* Agent Switcher + New Session */}
				<div className="flex items-center gap-2">
					<div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1">
						<button
							type="button"
							onClick={() => setMode('clip-muse')}
							className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
								mode === 'clip-muse'
									? 'bg-indigo-600 text-white shadow'
									: 'text-slate-400 hover:text-slate-200'
							}`}
						>
							<Sparkles className="h-3.5 w-3.5" />
							ClipMuse 감독
						</button>
						<button
							type="button"
							onClick={() => setMode('hello')}
							className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
								mode === 'hello'
									? 'bg-indigo-600 text-white shadow'
									: 'text-slate-400 hover:text-slate-200'
							}`}
						>
							👋 Hello Flue
						</button>
					</div>

					<button
						type="button"
						onClick={handleNewSession}
						title="새 대화 시작"
						className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white"
					>
						<PlusCircle className="h-3.5 w-3.5" />새 세션
					</button>
				</div>
			</header>

			{/* Transcript Area */}
			<main className="mt-4 flex flex-1 flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/40 p-4 sm:p-6">
				<div className="space-y-4 overflow-y-auto pr-1">
					{agent.messages.length === 0 ? (
						<div className="my-10 text-center">
							<p className="text-base font-semibold text-slate-200">
								{mode === 'clip-muse'
									? '🎨 오늘 책상 위에 어떤 미니멀 소품이나 재료가 있나요?'
									: '👋 Hello Flue! Cloudflare Durable Object 에이전트와 인사해 보세요'}
							</p>
							<p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-slate-400">
								{mode === 'clip-muse'
									? '만든 소품(종이, 클레이, 원목 블록 등)을 알려주면 아이 눈높이 카메라 무빙 미션 3가지를 추천하고, 선택 시 효과음(SFX)과 아빠용 한/영 태그 패키지를 만들어 드려요!'
									: '`src/agents/hello.ts`에 정의된 기본 Hello Flue 에이전트가 Cloudflare Workers AI 위에서 실행됩니다.'}
							</p>

							<div className="mt-5 flex flex-wrap justify-center gap-2">
								{QUICK_PROMPTS[mode].map((item) => (
									<button
										key={item.label}
										type="button"
										onClick={() => agent.sendMessage(item.prompt)}
										className="rounded-xl border border-slate-700/80 bg-slate-800/60 px-3.5 py-2 text-xs text-slate-200 transition hover:border-indigo-400 hover:bg-slate-800"
									>
										{item.label}
									</button>
								))}
							</div>
						</div>
					) : (
						agent.messages
							.filter((m) => m.role !== 'system')
							.map((message) => {
								const isUser = message.role === 'user';
								return (
									<div
										key={message.id}
										className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
									>
										<div
											className={`max-w-3xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
												isUser
													? 'bg-indigo-600 text-white'
													: 'border border-slate-800 bg-slate-900/90 text-slate-100'
											}`}
										>
											{message.parts.map((part, idx) => {
												if (part.type === 'text') {
													return (
														<div
															key={`${message.id}-text-${idx}`}
															className="prose prose-invert prose-sm max-w-none prose-p:my-1.5 prose-li:my-0.5"
														>
															<ReactMarkdown remarkPlugins={[remarkGfm]}>
																{part.text}
															</ReactMarkdown>
														</div>
													);
												}
												if (part.type === 'dynamic-tool') {
													return <ToolPartCard key={part.toolCallId} part={part} />;
												}
												return null;
											})}
										</div>
									</div>
								);
							})
					)}

					{isBusy && (
						<div className="flex items-center gap-2 text-xs text-indigo-300">
							<span className="h-2 w-2 animate-ping rounded-full bg-indigo-400" />
							<span>에이전트가 생각하고 도구를 실행하는 중입니다…</span>
						</div>
					)}

					{agent.error && (
						<div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-xs text-rose-200">
							연결 오류: {agent.error.message}
						</div>
					)}
				</div>

				{/* Quick chips + Input Form */}
				<div className="mt-6 border-t border-slate-800/80 pt-4">
					{agent.messages.length > 0 && (
						<div className="mb-2.5 flex flex-wrap gap-1.5">
							{QUICK_PROMPTS[mode].map((item) => (
								<button
									key={item.label}
									type="button"
									disabled={isBusy}
									onClick={() => agent.sendMessage(item.prompt)}
									className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-indigo-500/50 hover:text-white disabled:opacity-50"
								>
									{item.label}
								</button>
							))}
						</div>
					)}

					<form onSubmit={handleSubmit} className="flex gap-2">
						<input
							type="text"
							value={input}
							onChange={(e) => setInput(e.target.value)}
							placeholder={
								mode === 'clip-muse'
									? '오늘 만든 소품이나 재료(예: 하얀 클레이 구름, 원목 블록)를 입력해 보세요…'
									: 'Hello Flue 에이전트에게 메시지를 보내보세요…'
							}
							className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
						/>
						<button
							type="submit"
							disabled={!input.trim() || isBusy}
							className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
						>
							<Send className="h-4 w-4" />
							전송
						</button>
					</form>
				</div>
			</main>
		</div>
	);
}
