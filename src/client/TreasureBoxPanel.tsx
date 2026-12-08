import { Download, Music, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type {
	StockIdeaCandidate,
	StoryboardFrame,
	TrendSourceLink,
	VoiceTuningSettings,
} from '../shared/types.ts';
import { SingleIdeaCard } from './IdeaCards.tsx';
import { playDownloadChime, playSoundSavedChime } from './ui-chime.ts';

export interface SavedIdeaItem {
	id: string;
	title: string;
	conceptBadge?: string;
	summary: string;
	propTip: string;
	cameraMission: string;
	copySpaceTip: string;
	storyboardFrames?: StoryboardFrame[];
	propImageUrls?: string[];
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
	ideaTitle: string;
	audioUrl: string;
	durationSeconds: number;
	creditsUsed: number;
	createdAt: string;
}

export function TreasureBoxPanel({
	ideas,
	sounds,
	selectedVoiceId,
	selectedVoiceName,
	tuning,
	onRefresh,
	onDeleteIdea,
	onDeleteSound,
	onRecallIdeaToMain,
	onAskSfxForIdea,
}: {
	ideas: SavedIdeaItem[];
	sounds: SavedSoundItem[];
	selectedVoiceId: string;
	selectedVoiceName?: string;
	tuning: VoiceTuningSettings;
	onRefresh: () => void;
	onDeleteIdea: (id: string) => void;
	onDeleteSound: (id: string) => void;
	onRecallIdeaToMain: (idea: StockIdeaCandidate) => void;
	onAskSfxForIdea: (idea: StockIdeaCandidate) => void;
}) {
	const [subTab, setSubTab] = useState<'ideas' | 'sounds'>('ideas');

	async function handleChangeSoundLink(soundId: string, nextIdeaTitle: string) {
		const res = await fetch(`/api/sounds/${soundId}`, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ ideaTitle: nextIdeaTitle }),
		});
		if (res.ok) {
			if (nextIdeaTitle) playSoundSavedChime();
			onRefresh();
		}
	}

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div>
					<h2 className="text-base font-bold text-white">🎁 내가 모은 보물함</h2>
					<p className="text-xs text-slate-400">
						마음에 들어서 찜해 둔 촬영 아이디어와 효과음을 메인 놀이터 그대로 보고 언제든 다시 꺼내 쓸 수
						있어요!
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
					<div className="space-y-4">
						{ideas.map((item, idx) => {
							const candidate: StockIdeaCandidate = {
								id: item.id,
								title: item.title,
								conceptBadge: item.conceptBadge,
								summary: item.summary,
								propTip: item.propTip,
								cameraMission: item.cameraMission,
								copySpaceTip: item.copySpaceTip,
								storyboardFrames: item.storyboardFrames,
								propImageUrls: item.propImageUrls,
								voiceGuideScript: item.voiceGuideScript,
								trendReason: item.trendReason,
								sources: item.sources ?? [],
								krTitle: item.krTitle,
								krTags: item.krTags,
								enTitle: item.enTitle,
								enTags: item.enTags,
							};

							return (
								<SingleIdeaCard
									key={item.id}
									idea={candidate}
									index={idx}
									mode="treasure"
									selectedVoiceId={selectedVoiceId}
									selectedVoiceName={selectedVoiceName}
									tuning={tuning}
									savedIdeas={ideas}
									savedSounds={sounds}
									onSaved={onRefresh}
									onSoundLinkChanged={onRefresh}
									onAskSfxForIdea={onAskSfxForIdea}
									onRecallToMain={onRecallIdeaToMain}
									onDeleteIdea={onDeleteIdea}
								/>
							);
						})}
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
							className="rounded-2xl border border-violet-500/30 bg-slate-900/95 p-4 text-xs shadow-md"
						>
							<div className="flex items-start justify-between gap-2">
								<div>
									<span className="inline-block rounded-full bg-pink-500/20 px-2.5 py-0.5 text-[11px] font-bold text-pink-300">
										💖 찜한 효과음 · {snd.durationSeconds}초
									</span>
									<h4 className="mt-1.5 text-sm font-bold text-white">🎵 {snd.label}</h4>
								</div>
								<div className="flex items-center gap-1">
									<a
										href={snd.audioUrl}
										download={`${snd.label}.mp3`}
										onClick={() => playDownloadChime()}
										className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-500"
									>
										<Download className="h-3.5 w-3.5" />
										내려받기
									</a>
									<button
										type="button"
										onClick={() => onDeleteSound(snd.id)}
										title="지우기"
										className="rounded-xl border border-slate-800 bg-slate-950 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
									>
										<Trash2 className="h-4 w-4" />
									</button>
								</div>
							</div>

							<audio controls src={snd.audioUrl} className="mt-3 h-9 w-full" />

							{ideas.length > 0 && (
								<div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-800 pt-2.5">
									<span className="text-[11px] font-semibold text-slate-400">🎬 연결된 놀이:</span>
									<select
										value={snd.ideaTitle || ''}
										onChange={(e) => handleChangeSoundLink(snd.id, e.target.value)}
										className="max-w-[230px] flex-1 truncate rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-slate-200 focus:border-pink-400 focus:outline-none"
									>
										<option value="">연결 안 됨 (눌러서 놀이 고르기)</option>
										{ideas.map((idea) => (
											<option key={idea.id} value={idea.title}>
												{idea.title}
											</option>
										))}
									</select>
								</div>
							)}
						</div>
					))}
				</div>
			)}
		</div>
	);
}
