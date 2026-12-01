import {
	ACCEPTED_IMAGE_TYPES,
	MAX_UPLOAD_BYTES,
	MAX_UPLOAD_LABEL,
} from '@/lib/media';

export type UploadedImage = {
	url: string;
	thumbUrl: string;
	width: number;
	height: number;
};

/** Why a file can't be uploaded, or undefined if it looks fine. */
export function checkImageFile(file: File): string | undefined {
	if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
		return 'Only PNG, JPEG, WebP and GIF images are supported.';
	}
	if (file.size > MAX_UPLOAD_BYTES) {
		return `The image is larger than ${MAX_UPLOAD_LABEL}.`;
	}
}

/** Uploads one image; `onProgress` is called with a fraction from 0 to 1. */
export function uploadImage(
	file: File,
	onProgress?: (fraction: number) => void,
): Promise<UploadedImage> {
	return new Promise((resolve, reject) => {
		const xhr = new XMLHttpRequest();
		xhr.open('POST', '/api/admin/images');
		xhr.setRequestHeader('X-Requested-With', 'moggel-admin');
		xhr.responseType = 'json';

		xhr.upload.onprogress = (e) => {
			if (e.lengthComputable) onProgress?.(e.loaded / e.total);
		};
		xhr.onerror = () =>
			reject(new Error('Upload failed. Check your connection.'));
		xhr.onload = () => {
			const body = xhr.response as {
				ok?: boolean;
				error?: string;
				image?: UploadedImage;
			} | null;
			if (xhr.status === 200 && body?.ok && body.image) resolve(body.image);
			else reject(new Error(body?.error ?? 'Upload failed.'));
		};

		const form = new FormData();
		form.append('file', file);
		xhr.send(form);
	});
}
