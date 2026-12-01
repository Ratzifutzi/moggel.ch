/**
 * Helpers for images hosted by this site. Safe to import from client and
 * server code (no Node or database imports here).
 *
 * Hosted images are stored in MongoDB and served from `/media/<id>.<ext>`;
 * a small WebP preview of each one lives at `/media/<id>.thumb.webp`.
 */

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const MAX_UPLOAD_LABEL = '8 MB';

export const ACCEPTED_IMAGE_TYPES = [
	'image/png',
	'image/jpeg',
	'image/webp',
	'image/gif',
];

const HOSTED_RE = /^\/media\/([a-f0-9]{24})\.[a-z0-9]+$/;

export function mediaUrl(id: string, ext: string): string {
	return `/media/${id}.${ext}`;
}

/** The image id if `url` points at an image hosted by this site. */
export function hostedImageId(url: string | null | undefined): string | null {
	if (!url) return null;
	return HOSTED_RE.exec(url)?.[1] ?? null;
}

export function isHostedImage(url: string | null | undefined): boolean {
	return hostedImageId(url) !== null;
}

/**
 * Preview-sized variant of an image URL. Images that are not hosted here
 * (comics that still point at another website) have no preview, so their
 * original URL is returned.
 */
export function thumbUrl(url: string): string {
	const id = hostedImageId(url);
	return id ? `/media/${id}.thumb.webp` : url;
}
