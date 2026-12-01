import { createHash } from 'crypto';
import sharp, { type Metadata } from 'sharp';
import { Types } from 'mongoose';
import Comic, { type ISlide } from '@/models/Comic';
import MediaImage from '@/models/MediaImage';
import {
	hostedImageId,
	MAX_UPLOAD_BYTES,
	MAX_UPLOAD_LABEL,
	mediaUrl,
	thumbUrl,
} from '@/lib/media';

/** Thrown when an upload is not an image we are willing to host. */
export class ImageRejectedError extends Error {}

const FORMATS: Record<string, { ext: string; contentType: string }> = {
	png: { ext: 'png', contentType: 'image/png' },
	jpeg: { ext: 'jpg', contentType: 'image/jpeg' },
	webp: { ext: 'webp', contentType: 'image/webp' },
	gif: { ext: 'gif', contentType: 'image/gif' },
};

const THUMB_WIDTH = 720;

// Uploads that never ended up on a comic are removed after this long.
const ORPHAN_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export type StoredImage = {
	id: string;
	url: string;
	thumbUrl: string;
	width: number;
	height: number;
};

/**
 * Validates `input` as an image and stores it. The bytes are kept exactly as
 * uploaded; the format is detected from the content, never from the file name
 * or the type the browser claimed.
 */
export async function storeImage(
	input: Buffer,
	info: { originalName?: string; uploadedBy?: string } = {},
): Promise<StoredImage> {
	if (input.length === 0) throw new ImageRejectedError('The file is empty.');
	if (input.length > MAX_UPLOAD_BYTES) {
		throw new ImageRejectedError(
			`The image is larger than ${MAX_UPLOAD_LABEL}.`,
		);
	}

	let metadata: Metadata;
	let thumb: Buffer;
	try {
		metadata = await sharp(input).metadata();
		thumb = await sharp(input)
			.rotate() // apply the EXIF orientation
			.resize({ width: THUMB_WIDTH, withoutEnlargement: true })
			.webp({ quality: 82 })
			.toBuffer();
	} catch {
		throw new ImageRejectedError('This file is not a readable image.');
	}

	const format = FORMATS[metadata.format ?? ''];
	if (!format) {
		throw new ImageRejectedError(
			'Only PNG, JPEG, WebP and GIF images are supported.',
		);
	}

	// Size as displayed, i.e. after the EXIF orientation is applied.
	const width = metadata.autoOrient?.width ?? metadata.width;
	const height = metadata.autoOrient?.height ?? metadata.height;
	if (!width || !height) {
		throw new ImageRejectedError('This file is not a readable image.');
	}

	const doc = await MediaImage.create({
		data: input,
		thumb,
		contentType: format.contentType,
		ext: format.ext,
		size: input.length,
		width,
		height,
		hash: createHash('sha256').update(input).digest('hex'),
		originalName: (info.originalName ?? '').slice(0, 200),
		uploadedBy: info.uploadedBy ?? '',
	});

	const id = String(doc._id);
	const url = mediaUrl(id, format.ext);
	return { id, url, thumbUrl: thumbUrl(url), width, height };
}

type ComicImages = {
	slides?: { url: string }[];
	titleImage?: string;
	faviconUrl?: string;
};

/** Every image URL a comic refers to. */
export function comicImageUrls(comic: ComicImages): string[] {
	return [
		...(comic.slides ?? []).map((s) => s.url),
		comic.titleImage ?? '',
		comic.faviconUrl ?? '',
	].filter(Boolean);
}

/** How many of a comic's images are still loaded from another website. */
export function countExternalImages(comic: ComicImages): number {
	return comicImageUrls(comic).filter((url) => !hostedImageId(url)).length;
}

/** Mongo filter matching comics with at least one image not hosted here. */
export const EXTERNAL_IMAGES_FILTER = {
	$or: [
		{ slides: { $elemMatch: { url: { $not: /^\/media\// } } } },
		{ titleImage: { $nin: ['', null], $not: /^\/media\// } },
		{ faviconUrl: { $nin: ['', null], $not: /^\/media\// } },
	],
};

type ResolveInput = {
	slides?: { url: string; alt: string }[];
	titleImage?: string;
	faviconUrl?: string;
};

type ResolveResult =
	| {
			ok: true;
			slides?: ISlide[];
			titleImage?: string;
			faviconUrl?: string;
	  }
	| { ok: false; error: string };

/**
 * Checks the image URLs submitted for a comic and fills in what the server
 * knows about them. Every image has to be one that was uploaded here. The
 * only exception: URLs the comic already had before (`existing`), so comics
 * that still point at another website can be edited without importing first.
 */
export async function resolveComicImages(
	input: ResolveInput,
	existing?: ComicImages,
): Promise<ResolveResult> {
	const alreadyOnComic = new Set(existing ? comicImageUrls(existing) : []);
	const submitted = comicImageUrls(input);

	const ids = [
		...new Set(submitted.map(hostedImageId).filter((id): id is string => !!id)),
	];
	const docs = await MediaImage.find({ _id: { $in: ids } })
		.select('ext width height')
		.lean();
	const hosted = new Map(docs.map((d) => [String(d._id), d]));

	let problem: string | undefined;

	const resolve = (url: string) => {
		const id = hostedImageId(url);
		if (id) {
			const doc = hosted.get(id);
			if (doc) {
				return {
					url: mediaUrl(id, doc.ext),
					width: doc.width,
					height: doc.height,
				};
			}
			problem ??= 'One of the images no longer exists. Please upload it again.';
		} else if (alreadyOnComic.has(url)) {
			return { url };
		} else {
			problem ??= 'Images have to be uploaded, links are not accepted.';
		}
		return { url };
	};

	const result: ResolveResult = { ok: true };
	if (input.slides !== undefined) {
		result.slides = input.slides.map((s) => ({
			...resolve(s.url),
			alt: s.alt,
		}));
	}
	if (input.titleImage !== undefined) {
		result.titleImage = input.titleImage ? resolve(input.titleImage).url : '';
	}
	if (input.faviconUrl !== undefined) {
		result.faviconUrl = input.faviconUrl ? resolve(input.faviconUrl).url : '';
	}

	return problem ? { ok: false, error: problem } : result;
}

/** Ids of all hosted images that at least one comic refers to. */
async function referencedImageIds(): Promise<Set<string>> {
	const comics = await Comic.find()
		.select('slides.url titleImage faviconUrl')
		.lean();
	const ids = new Set<string>();
	for (const comic of comics) {
		for (const url of comicImageUrls(comic)) {
			const id = hostedImageId(url);
			if (id) ids.add(id);
		}
	}
	return ids;
}

/**
 * Deletes stored images that no comic uses any more: the given candidates
 * right away (images just taken off a comic), plus uploads that were never
 * saved on a comic and are older than a day.
 *
 * Never throws; a failed cleanup only leaves unused images behind.
 */
export async function cleanUpImages(candidateUrls: string[] = []) {
	try {
		const referenced = await referencedImageIds();
		const inUse = [...referenced].map((id) => new Types.ObjectId(id));

		const candidates = candidateUrls
			.map(hostedImageId)
			.filter((id): id is string => !!id && !referenced.has(id));

		await MediaImage.deleteMany({
			$or: [
				{ _id: { $in: candidates } },
				{
					_id: { $nin: inUse },
					createdAt: { $lt: new Date(Date.now() - ORPHAN_MAX_AGE_MS) },
				},
			],
		});
	} catch (err) {
		console.error('[images] Cleanup failed:', err);
	}
}
