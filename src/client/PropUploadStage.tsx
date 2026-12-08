import { Camera, Clapperboard, ImagePlus, Loader2, Sparkles, X } from 'lucide-react';
import { useRef, useState } from 'react';
import {
	type CompressedPropImage,
	compressImageUnder1MB,
	formatBytes,
} from './image-compressor.ts';

const SLOT_GUIDES = [
	{
		slotTitle: '1번 주인공 소품',
		subHint: '오늘 만든 소품을 찰칵! (필수)',
		emoji: '🎨',
	},
	{
		slotTitle: '2번 다른 각도 · 짝꿍 소품',
		subHint: '옆모습이나 함께 둘 재료 (선택)',
		emoji: '✨',
	},
	{
		slotTitle: '3번 배경 · 색종이 세팅',
		subHint: '바닥 색종이나 책상 모습 (선택)',
		emoji: '🌈',
	},
];

export function PropUploadStage({
	disabled,
	onSubmitProps,
	onQuickPrompt,
	quickPrompts,
}: {
	disabled?: boolean;
	onSubmitProps: (photos: CompressedPropImage[], note: string) => Promise<void>;
	onQuickPrompt: (prompt: string) => void;
	quickPrompts: { label: string; prompt: string }[];
}) {
	const [photos, setPhotos] = useState<CompressedPropImage[]>([]);
	const [compressing, setCompressing] = useState(false);
	const [uploading, setUploading] = useState(false);
	const [dragOver, setDragOver] = useState(false);
	const [note, setNote] = useState('');
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
	const fileInputRef = useRef<HTMLInputElement | null>(null);

	async function handleFilesSelected(fileList: FileList | File[] | null) {
		if (!fileList || disabled || uploading) return;
		const incoming = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
		if (incoming.length === 0) {
			setErrorMsg('사진 파일(JPG, PNG, WEBP 등)을 골라주세요!');
			return;
		}

		const remainingSlots = 3 - photos.length;
		if (remainingSlots <= 0) {
			setErrorMsg('소품 사진은 최대 3장까지만 올릴 수 있어요!');
			return;
		}

		const slice = incoming.slice(0, remainingSlots);
		setErrorMsg(
			incoming.length > remainingSlots
				? '최대 3장까지 가능해서 앞쪽 사진만 먼저 담았어요!'
				: null,
		);
		setCompressing(true);

		try {
			const compressedResults: CompressedPropImage[] = [];
			for (const rawFile of slice) {
				const item = await compressImageUnder1MB(rawFile);
				compressedResults.push(item);
			}
			setPhotos((prev) => [...prev, ...compressedResults].slice(0, 3));
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : '사진을 줄이는 중 문제가 생겼어요.');
		} finally {
			setCompressing(false);
			if (fileInputRef.current) {
				fileInputRef.current.value = '';
			}
		}
	}

	function handleRemovePhoto(id: string) {
		setPhotos((prev) => {
			const target = prev.find((p) => p.id === id);
			if (target) URL.revokeObjectURL(target.previewUrl);
			return prev.filter((p) => p.id !== id);
		});
		setErrorMsg(null);
	}

	async function handleStartStoryboard() {
		if (photos.length === 0 || uploading || disabled) return;
		setUploading(true);
		setErrorMsg(null);
		try {
			await onSubmitProps(photos, note.trim());
		} catch (err) {
			setErrorMsg(err instanceof Error ? err.message : '사진을 서버로 보내는 중 문제가 생겼어요.');
		} finally {
			setUploading(false);
		}
	}

	return (
		<div className="mx-auto my-4 w-full max-w-3xl">
			{/* Kid-friendly Hero Headline */}
			<div className="text-center">
				<span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3.5 py-1 text-xs font-bold text-indigo-200">
					<Camera className="h-3.5 w-3.5 text-indigo-300" />
					소품 사진 촬영 스튜디오 (1~3장)
				</span>
				<h2 className="mt-2.5 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
					📸 짜잔! 오늘 내가 만든 소품 사진을 올려볼까?
				</h2>
				<p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-slate-300 sm:text-sm">
					클레이, 색종이, 나무 블록 무엇이든 좋아! 사진을 <strong>1장부터 3장까지</strong> 올려주면
					감독님이 사진을 꼼꼼히 살펴보고 <strong>서로 다른 3가지 촬영 콘티 슬라이드 쇼</strong>로
					만들어 줄게!
				</p>
			</div>

			{/* Hidden File Input */}
			<input
				ref={fileInputRef}
				type="file"
				accept="image/*"
				multiple
				className="hidden"
				onChange={(e) => handleFilesSelected(e.target.files)}
			/>

			{/* Centered 3-Slot Prop Image Placeholder Board */}
			<div
				onDragOver={(e) => {
					e.preventDefault();
					setDragOver(true);
				}}
				onDragLeave={() => setDragOver(false)}
				onDrop={(e) => {
					e.preventDefault();
					setDragOver(false);
					handleFilesSelected(e.dataTransfer.files);
				}}
				className={`mt-5 rounded-3xl border-2 border-dashed p-4 transition sm:p-5 ${
					dragOver
						? 'border-indigo-400 bg-indigo-950/40'
						: 'border-slate-700/90 bg-slate-950/65 hover:border-indigo-500/50'
				}`}
			>
				<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
					{SLOT_GUIDES.map((slot, idx) => {
						const photo = photos[idx];

						if (photo) {
							return (
								<div
									key={photo.id}
									className="group relative flex h-48 flex-col justify-between overflow-hidden rounded-2xl border border-indigo-400/50 bg-slate-900 shadow-md"
								>
									<img
										src={photo.previewUrl}
										alt={photo.originalName}
										className="h-full w-full object-cover"
									/>

									{/* Top Badge + Remove Button */}
									<div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-slate-950/85 to-transparent p-2.5">
										<span className="rounded-full bg-indigo-600/90 px-2 py-0.5 text-[10px] font-bold text-white">
											소품 {idx + 1}
										</span>
										<button
											type="button"
											onClick={() => handleRemovePhoto(photo.id)}
											title="이 사진 빼기"
											className="rounded-full bg-slate-950/85 p-1 text-slate-200 transition hover:bg-rose-600 hover:text-white"
										>
											<X className="h-3.5 w-3.5" />
										</button>
									</div>

									{/* Bottom Auto-Compression Info */}
									<div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/70 to-transparent p-2.5 text-[10px]">
										<div className="truncate font-semibold text-white">{photo.originalName}</div>
										<div className="text-emerald-300">
											✨ {formatBytes(photo.originalBytes)} → {formatBytes(photo.compressedBytes)}{' '}
											(1MB 이하 압축 완료!)
										</div>
									</div>
								</div>
							);
						}

						return (
							<button
								key={slot.slotTitle}
								type="button"
								disabled={compressing || uploading || disabled}
								onClick={() => fileInputRef.current?.click()}
								className="group flex h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700/90 bg-slate-900/55 p-4 text-center transition hover:border-indigo-400 hover:bg-slate-900 disabled:opacity-50"
							>
								<div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800/90 text-2xl shadow-inner transition group-hover:scale-105 group-hover:bg-indigo-500/20">
									{slot.emoji}
								</div>
								<span className="mt-2.5 text-xs font-extrabold text-slate-200 group-hover:text-white">
									{slot.slotTitle}
								</span>
								<span className="mt-1 text-[11px] leading-snug text-slate-400">{slot.subHint}</span>
								<span className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-indigo-300 group-hover:bg-indigo-600 group-hover:text-white">
									<ImagePlus className="h-3 w-3" />
									사진 고르기
								</span>
							</button>
						);
					})}
				</div>

				{/* Status / Compression Helper Bar */}
				<div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
					<span>
						💡 큰 스마트폰 사진도 <strong>자동으로 1MB 이하로 가볍게 줄여서</strong> 빠르게 보내줘요!
					</span>
					<span className="font-bold text-indigo-300">현재 {photos.length} / 3장 선택됨</span>
				</div>

				{compressing && (
					<div className="mt-2.5 flex items-center gap-2 rounded-xl bg-indigo-950/50 px-3 py-2 text-xs text-indigo-200">
						<Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
						사진을 화질은 선명하게, 용량은 1MB 이하로 쏙 줄이고 있어요…
					</div>
				)}

				{errorMsg && (
					<div className="mt-2.5 rounded-xl border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
						⚠️ {errorMsg}
					</div>
				)}

				{/* Optional short note + Launch 3-Concept Storyboard Button when >=1 photo uploaded */}
				{photos.length > 0 && (
					<div className="mt-4 space-y-2.5 border-t border-slate-800 pt-4">
						<input
							type="text"
							value={note}
							onChange={(e) => setNote(e.target.value)}
							placeholder="(선택) 감독님께 한마디 더 알려줄까요? 예: 책상 스탠드 조명이 있고 스마트폰으로 찍을 거예요!"
							className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
						/>

						<div className="flex flex-wrap items-center justify-end gap-2">
							{photos.length < 3 && (
								<button
									type="button"
									disabled={compressing || uploading}
									onClick={() => fileInputRef.current?.click()}
									className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-xs font-bold text-slate-200 hover:border-indigo-400"
								>
									<ImagePlus className="h-3.5 w-3.5" />
									사진 더 추가 ({photos.length}/3)
								</button>
							)}

							<button
								type="button"
								disabled={compressing || uploading || disabled}
								onClick={handleStartStoryboard}
								className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-indigo-950/60 transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
							>
								{uploading ? (
									<>
										<Loader2 className="h-4 w-4 animate-spin" />
										사진 보내고 콘티 3개 만드는 중…
									</>
								) : (
									<>
										<Clapperboard className="h-4 w-4" />
										<Sparkles className="h-3.5 w-3.5" />이 소품 사진으로 3가지 컨셉 콘티 만들기!
									</>
								)}
							</button>
						</div>
					</div>
				)}
			</div>

			{/* Text-only Quick Start Prompts (if child doesn't have a photo yet) */}
			<div className="mt-5 text-center">
				<p className="text-[11px] font-semibold text-slate-400">
					아직 사진이 없나요? 아래 버튼이나 마이크·글자로 먼저 물어봐도 좋아요!
				</p>
				<div className="mt-2.5 flex flex-wrap justify-center gap-2">
					{quickPrompts.map((item) => (
						<button
							key={item.label}
							type="button"
							disabled={disabled || uploading}
							onClick={() => onQuickPrompt(item.prompt)}
							className="rounded-2xl border border-slate-800 bg-slate-900/75 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-indigo-400 hover:bg-slate-800 disabled:opacity-50"
						>
							{item.label}
						</button>
					))}
				</div>
			</div>
		</div>
	);
}
