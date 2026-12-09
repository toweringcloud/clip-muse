import { Loader2, Mic, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface VoiceRecorderButtonProps {
	disabled?: boolean;
	onTranscriptReady: (text: string) => void;
	onError: (msg: string) => void;
}

const SILENCE_THRESHOLD = 0.022; // RMS volume threshold for speech vs silence
const SILENCE_DURATION_MS = 2000; // Auto-finish after 2.0s of silence once speech started
const MAX_RECORD_MS = 25000;

export function VoiceRecorderButton({
	disabled,
	onTranscriptReady,
	onError,
}: VoiceRecorderButtonProps) {
	const [phase, setPhase] = useState<'idle' | 'listening' | 'converting'>('idle');
	const [silenceProgress, setSilenceProgress] = useState(0); // 0..100%

	const mediaRecorderRef = useRef<MediaRecorder | null>(null);
	const audioContextRef = useRef<AudioContext | null>(null);
	const streamRef = useRef<MediaStream | null>(null);
	const rafRef = useRef<number | null>(null);
	const chunksRef = useRef<BlobPart[]>([]);

	function cleanupAudioResources() {
		if (rafRef.current) {
			cancelAnimationFrame(rafRef.current);
			rafRef.current = null;
		}
		if (audioContextRef.current) {
			audioContextRef.current.close().catch(() => {});
			audioContextRef.current = null;
		}
		if (streamRef.current) {
			for (const track of streamRef.current.getTracks()) {
				track.stop();
			}
			streamRef.current = null;
		}
		setSilenceProgress(0);
	}

	useEffect(() => {
		return () => cleanupAudioResources();
	}, []);

	function stopRecordingNow() {
		const recorder = mediaRecorderRef.current;
		if (recorder && recorder.state !== 'inactive') {
			recorder.stop();
		}
	}

	async function startRecording() {
		if (disabled || phase !== 'idle') return;

		try {
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			streamRef.current = stream;
			chunksRef.current = [];

			const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
				? 'audio/webm;codecs=opus'
				: 'audio/webm';

			const recorder = new MediaRecorder(stream, { mimeType });
			mediaRecorderRef.current = recorder;

			recorder.ondataavailable = (ev) => {
				if (ev.data.size > 0) {
					chunksRef.current.push(ev.data);
				}
			};

			recorder.onstop = async () => {
				cleanupAudioResources();
				const blob = new Blob(chunksRef.current, { type: mimeType });
				if (blob.size < 800) {
					setPhase('idle');
					onError('목소리가 너무 작았어요! 마이크 가까이에서 다시 말해 줄래요?');
					return;
				}

				setPhase('converting');
				try {
					const fd = new FormData();
					fd.append('audio', new File([blob], 'voice.webm', { type: mimeType }));

					const res = await fetch('/api/voice/stt', {
						method: 'POST',
						body: fd,
					});
					const data = (await res.json()) as { text?: string; error?: string };
					setPhase('idle');

					if (!res.ok || data.error) {
						onError(data.error ?? '목소리를 알아듣지 못했어요. 다시 한 번 말해 줄래요?');
						return;
					}

					if (!data.text) {
						onError('들리는 말이 없었어요! 다시 버튼을 누르고 이야기해 봐요.');
						return;
					}

					onTranscriptReady(data.text);
				} catch {
					setPhase('idle');
					onError('목소리를 보내는 중 인터넷 연결이 잠깐 흔들렸어요.');
				}
			};

			// Set up Web Audio API volume monitor for 2-second silence auto-stop
			const audioCtx = new AudioContext();
			audioContextRef.current = audioCtx;
			const source = audioCtx.createMediaStreamSource(stream);
			const analyser = audioCtx.createAnalyser();
			analyser.fftSize = 1024;
			source.connect(analyser);

			const buffer = new Float32Array(analyser.fftSize);
			let hasSpoken = false;
			let silenceStartedAt: number | null = null;
			const startedAt = performance.now();

			const monitor = () => {
				analyser.getFloatTimeDomainData(buffer);
				let sumSquares = 0;
				for (let i = 0; i < buffer.length; i++) {
					sumSquares += buffer[i] * buffer[i];
				}
				const rms = Math.sqrt(sumSquares / buffer.length);
				const now = performance.now();

				if (rms > SILENCE_THRESHOLD) {
					hasSpoken = true;
					silenceStartedAt = null;
					setSilenceProgress(0);
				} else if (hasSpoken) {
					if (silenceStartedAt === null) {
						silenceStartedAt = now;
					}
					const elapsedSilence = now - silenceStartedAt;
					const pct = Math.min(100, Math.round((elapsedSilence / SILENCE_DURATION_MS) * 100));
					setSilenceProgress(pct);

					if (elapsedSilence >= SILENCE_DURATION_MS) {
						stopRecordingNow();
						return;
					}
				} else if (now - startedAt > 7000 && !hasSpoken) {
					// If no voice at all for 7 seconds, stop automatically
					stopRecordingNow();
					return;
				}

				if (now - startedAt >= MAX_RECORD_MS) {
					stopRecordingNow();
					return;
				}

				rafRef.current = requestAnimationFrame(monitor);
			};

			recorder.start(200);
			setPhase('listening');
			rafRef.current = requestAnimationFrame(monitor);
		} catch {
			cleanupAudioResources();
			setPhase('idle');
			onError('마이크 사용을 허용해 주어야 목소리로 이야기할 수 있어요!');
		}
	}

	if (phase === 'converting') {
		return (
			<button
				type="button"
				disabled
				className="inline-flex items-center gap-1.5 rounded-2xl border border-amber-400/40 bg-amber-500/20 px-3.5 py-3 text-xs font-bold text-amber-200"
			>
				<Loader2 className="h-4 w-4 animate-spin" />
				목소리 적는 중…
			</button>
		);
	}

	if (phase === 'listening') {
		return (
			<button
				type="button"
				onClick={stopRecordingNow}
				className="relative inline-flex items-center gap-1.5 overflow-hidden rounded-2xl border border-rose-400/60 bg-rose-600 px-3.5 py-3 text-xs font-bold text-white shadow-lg shadow-rose-950/50 transition hover:bg-rose-500"
			>
				<span
					className="absolute inset-y-0 left-0 bg-rose-900/50 transition-all duration-100"
					style={{ width: `${silenceProgress}%` }}
				/>
				<span className="relative flex items-center gap-2">
					<Square className="h-4 w-4 fill-current" />
					<span>말씀 중… (2초 쉬면 자동 전송!)</span>
				</span>
			</button>
		);
	}

	return (
		<button
			type="button"
			disabled={disabled}
			onClick={startRecording}
			title="눌러서 목소리로 말하기 (말이 끝나고 2초 쉬면 자동으로 보내져요!)"
			className="inline-flex items-center gap-1.5 rounded-2xl border border-pink-400/40 bg-pink-500/20 px-3.5 py-3 text-xs font-bold text-pink-200 transition hover:border-pink-400 hover:bg-pink-500/30 disabled:cursor-not-allowed disabled:opacity-50"
		>
			<Mic className="h-4 w-4 text-pink-300" />
			<span className="hidden sm:inline">말로 하기</span>
		</button>
	);
}
