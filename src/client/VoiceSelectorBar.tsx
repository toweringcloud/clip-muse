import { Play, Square, Volume2 } from 'lucide-react';
import { useRef, useState } from 'react';
import type { VoiceOptionItem } from '../shared/types.ts';

export function VoiceSelectorBar({
	voices,
	selectedVoiceId,
	onChangeVoiceId,
}: {
	voices: VoiceOptionItem[];
	selectedVoiceId: string;
	onChangeVoiceId: (voiceId: string) => void;
}) {
	const [playingPreview, setPlayingPreview] = useState(false);
	const audioRef = useRef<HTMLAudioElement | null>(null);

	if (voices.length === 0) return null;

	const currentVoice = voices.find((v) => v.voiceId === selectedVoiceId) ?? voices[0];
	const femaleVoices = voices.filter((v) => v.gender === 'female');
	const maleVoices = voices.filter((v) => v.gender !== 'female');

	function handleToggleSample() {
		if (!currentVoice?.previewUrl) return;

		if (playingPreview && audioRef.current) {
			audioRef.current.pause();
			audioRef.current.currentTime = 0;
			setPlayingPreview(false);
			return;
		}

		if (audioRef.current) {
			audioRef.current.pause();
		}

		const audio = new Audio(currentVoice.previewUrl);
		audioRef.current = audio;
		setPlayingPreview(true);
		audio.onended = () => setPlayingPreview(false);
		audio.onerror = () => setPlayingPreview(false);
		audio.play().catch(() => setPlayingPreview(false));
	}

	return (
		<div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/95 px-4 py-2.5 text-xs shadow-md">
			<div className="flex flex-wrap items-center gap-2">
				<span className="inline-flex items-center gap-1.5 font-bold text-sky-300">
					<Volume2 className="h-4 w-4" />
					누가 읽어줄까요?
				</span>

				<select
					value={selectedVoiceId}
					onChange={(e) => {
						if (audioRef.current) {
							audioRef.current.pause();
							setPlayingPreview(false);
						}
						onChangeVoiceId(e.target.value);
					}}
					className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-100 focus:border-sky-400 focus:outline-none"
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

				{currentVoice?.previewUrl && (
					<button
						type="button"
						onClick={handleToggleSample}
						className="inline-flex items-center gap-1 rounded-xl border border-sky-500/30 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/25"
					>
						{playingPreview ? (
							<>
								<Square className="h-3 w-3 fill-current" />
								멈추기
							</>
						) : (
							<>
								<Play className="h-3 w-3 fill-current" />
								미리 들어보기 (무료)
							</>
						)}
					</button>
				)}
			</div>

			<span className="text-[11px] text-emerald-300/90">
				✨ 한 번 들은 설명과 효과음은 자동 저장되어 계속 무료예요!
			</span>
		</div>
	);
}
