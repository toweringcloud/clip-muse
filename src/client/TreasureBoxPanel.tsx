import { Check, Copy, Download, ExternalLink, Music, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { TrendSourceLink } from '../shared/types.ts';

export interface SavedIdeaItem {
	id: string;
	title: string;
	summary: string;
	propTip: string;
	cameraMission: string;
	copySpaceTip: string;
	voiceGuideScript: string;
	trendReason: string;
	sources: TrendSourceLink[];
	krTitle: string;
	krTags: string;
	enTitle: string;
	enTags: string;
	createdAt: string;
}

export interface SavedSoundItem {
	id: string;
	label: string;
	promptEn: string;
	audioUrl: string;
	durationSeconds: number;
	creditsUsed: number;
	createdAt: string;
}

function CopyChip({ text, label }: { text: string; label: string }) {
	const [copied, setCopied] = useState(false);

	async function onCopy() {
		await navigator.clipboard.writeText(text);
		setCopied(true);
		setTimeout(() => setCopied(false), 1500);
	}

	return (
		<button
			type="button"
			onClick={onCopy}
			className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-indigo-400"
		>
			{copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
			{copied ? '복사 끝!' : label}
		</button>
	);
}

export function TreasureBoxPanel({
	ideas,
	sounds,
	onDeleteIdea,
	onDeleteSound,
}: {
	ideas: SavedIdeaItem[];
	sounds: SavedSoundItem[];
	onDeleteIdea: (id: string) => void;
	onDeleteSound: (id: string) => void;
}) {
	const [subTab, setSubTab] = useState<'ideas' | 'sounds'>('ideas');

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div>
					<h2 className="text-base font-bold text-white">🎁 내가 모은 보물함</h2>
					<p className="text-xs text-slate-400">
						마음에 들어서 찜해 둔 촬영 아이디어와 효과음을 언제든 다시 꺼내 쓸 수 있어요!
					</p>
				</div>

				<div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1">
					<button
						type="button"
						onClick={() => setSubTab('ideas')}
						className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
							subTab === 'ideas' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
						}`}
					>
						<Star className="h-3.5 w-3.5" />
						찜한 아이디어 ({ideas.length})
					</button>
					<button
						type="button"
						onClick={() => setSubTab('sounds')}
						className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
							subTab === 'sounds' ? 'bg-pink-500 text-white' : 'text-slate-400 hover:text-white'
						}`}
					>
						<Music className="h-3.5 w-3.5" />
						찜한 소리 상자 ({sounds.length})
					</button>
				</div>
			</div>

			{subTab === 'ideas' ? (
				ideas.length === 0 ? (
					<div className="rounded-2xl border border-dashed border-slate-800 py-14 text-center text-sm text-slate-400">
						아직 보물함에 담긴 아이디어가 없어요! 감독님과 이야기하고 ⭐ 버튼을 눌러 담아보세요.
					</div>
				) : (
					<div className="space-y-3">
						{ideas.map((item) => (
							<div
								key={item.id}
								className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 text-xs"
							>
								<div className="flex items-start justify-between gap-2">
									<div>
										<h3 className="text-sm font-bold text-amber-300">{item.title}</h3>
										<p className="mt-0.5 text-slate-300">{item.summary}</p>
									</div>
									<button
										type="button"
										onClick={() => onDeleteIdea(item.id)}
										title="지우기"
										className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
									>
										<Trash2 className="h-4 w-4" />
									</button>
								</div>

								<div className="mt-3 space-y-1.5 rounded-xl bg-slate-950 p-3 text-slate-200">
									<p>🎨 소품 놓기: {item.propTip}</p>
									<p>📱 카메라 움직이기: {item.cameraMission}</p>
									<p>✨ 빈자리 약속: {item.copySpaceTip}</p>
								</div>

								{item.sources?.length > 0 && (
									<div className="mt-2.5 flex flex-wrap gap-1.5">
										{item.sources.map((s, i) => (
											<a
												key={`${item.id}-link-${i}`}
												href={s.url}
												target="_blank"
												rel="noopener noreferrer"
												className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2 py-1 text-[11px] text-slate-300 hover:border-indigo-400 hover:text-white"
											>
												<span className="max-w-[200px] truncate">{s.title}</span>
												<ExternalLink className="h-3 w-3" />
											</a>
										))}
									</div>
								)}

								<div className="mt-3 flex flex-wrap gap-2 border-t border-slate-800 pt-2.5">
									{item.krTags && <CopyChip text={item.krTags} label="🇰🇷 한글 검색어 복사" />}
									{item.enTags && <CopyChip text={item.enTags} label="🌍 영어 검색어 복사" />}
								</div>
							</div>
						))}
					</div>
				)
			) : sounds.length === 0 ? (
				<div className="rounded-2xl border border-dashed border-slate-800 py-14 text-center text-sm text-slate-400">
					아직 찜한 효과음이 없어요! 마음에 드는 소리에 💖 버튼을 눌러 모아보세요.
				</div>
			) : (
				<div className="grid gap-3 sm:grid-cols-2">
					{sounds.map((snd) => (
						<div
							key={snd.id}
							className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 text-xs"
						>
							<div className="flex items-start justify-between gap-2">
								<div>
									<h4 className="text-sm font-bold text-pink-300">🎵 {snd.label}</h4>
									<p className="mt-0.5 text-[11px] text-slate-400">길이: {snd.durationSeconds}초</p>
								</div>
								<div className="flex items-center gap-1">
									<a
										href={snd.audioUrl}
										download={`${snd.label}.mp3`}
										className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-500"
									>
										<Download className="h-3.5 w-3.5" />
										내려받기
									</a>
									<button
										type="button"
										onClick={() => onDeleteSound(snd.id)}
										title="지우기"
										className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
									>
										<Trash2 className="h-4 w-4" />
									</button>
								</div>
							</div>

							<audio controls src={snd.audioUrl} className="mt-3 h-9 w-full" />
						</div>
					))}
				</div>
			)}
		</div>
	);
}
