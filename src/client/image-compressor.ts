export interface CompressedPropImage {
	id: string;
	file: File;
	base64Data: string;
	mimeType: 'image/jpeg';
	previewUrl: string;
	originalName: string;
	originalBytes: number;
	compressedBytes: number;
	width: number;
	height: number;
}

const MAX_BYTES = 950 * 1024; // Strictly under 1MB (1,048,576 bytes) with safety margin

function loadImageElement(file: File): Promise<HTMLImageElement> {
	return new Promise((resolve, reject) => {
		const objectUrl = URL.createObjectURL(file);
		const img = new Image();
		img.onload = () => {
			URL.revokeObjectURL(objectUrl);
			resolve(img);
		};
		img.onerror = () => {
			URL.revokeObjectURL(objectUrl);
			reject(new Error('사진을 불러오지 못했어요. JPG나 PNG 사진으로 다시 골라볼까요?'));
		};
		img.src = objectUrl;
	});
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
	return new Promise((resolve, reject) => {
		canvas.toBlob(
			(blob) => {
				if (!blob) {
					reject(new Error('사진 압축 중 문제가 생겼어요.'));
					return;
				}
				resolve(blob);
			},
			'image/jpeg',
			quality,
		);
	});
}

function blobToBase64(blob: Blob): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onloadend = () => {
			const res = String(reader.result ?? '');
			const commaIdx = res.indexOf(',');
			resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
		};
		reader.onerror = () => reject(new Error('사진 변환에 실패했어요.'));
		reader.readAsDataURL(blob);
	});
}

/**
 * Automatically resizes and compresses any user-selected photo to <= 1MB JPEG
 * before uploading to the Cloudflare Worker server.
 */
export async function compressImageUnder1MB(file: File): Promise<CompressedPropImage> {
	const img = await loadImageElement(file);
	const origW = img.naturalWidth || img.width;
	const origH = img.naturalHeight || img.height;

	let maxDim = 1360;
	let quality = 0.84;
	let finalBlob: Blob | null = null;
	let finalW = origW;
	let finalH = origH;

	for (let attempt = 0; attempt < 6; attempt++) {
		const scale = Math.min(1, maxDim / Math.max(origW, origH));
		finalW = Math.max(1, Math.round(origW * scale));
		finalH = Math.max(1, Math.round(origH * scale));

		const canvas = document.createElement('canvas');
		canvas.width = finalW;
		canvas.height = finalH;
		const ctx = canvas.getContext('2d');
		if (!ctx) throw new Error('브라우저 캔버스를 열 수 없어요.');

		// Fill soft white background in case of transparent PNGs
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(0, 0, finalW, finalH);
		ctx.drawImage(img, 0, 0, finalW, finalH);

		const blob = await canvasToBlob(canvas, quality);
		finalBlob = blob;

		if (blob.size <= MAX_BYTES) {
			break;
		}

		// Step down quality & resolution until strictly <= 1MB
		quality = Math.max(0.45, quality - 0.12);
		maxDim = Math.round(maxDim * 0.82);
	}

	if (!finalBlob) {
		throw new Error('사진을 1MB 이하로 줄이지 못했어요.');
	}

	const cleanBaseName = file.name.replace(/\.[^.]+$/, '') || 'prop';
	const compressedFile = new File([finalBlob], `${cleanBaseName}.jpg`, {
		type: 'image/jpeg',
	});
	const base64Data = await blobToBase64(finalBlob);
	const previewUrl = URL.createObjectURL(finalBlob);

	return {
		id: `prop_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
		file: compressedFile,
		base64Data,
		mimeType: 'image/jpeg',
		previewUrl,
		originalName: file.name,
		originalBytes: file.size,
		compressedBytes: finalBlob.size,
		width: finalW,
		height: finalH,
	};
}

export function formatBytes(bytes: number): string {
	if (bytes < 1024) return `${bytes}B`;
	if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}
