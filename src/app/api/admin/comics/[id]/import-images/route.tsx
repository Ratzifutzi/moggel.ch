import GetUser from '@/helper/GetUser';
import Comic from '@/models/Comic';
import { storeImage } from '@/lib/images';
import { isHostedImage } from '@/lib/media';
import { downloadImage } from '@/lib/remoteImage';
import { NextRequest, NextResponse } from 'next/server';
import { isValidObjectId } from 'mongoose';

/**
 * Copies the images a comic still loads from another website into our own
 * storage and points the comic at the copies. Images that can't be copied
 * keep their old link and are reported back, so the import can be repeated.
 */
export async function POST(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	const admin = await GetUser(req);

	if (!admin || !admin.admin) {
		return NextResponse.json(
			{ ok: false, error: 'Forbidden' },
			{ status: 403 },
		);
	}

	const { id } = await params;
	if (!isValidObjectId(id)) {
		return NextResponse.json(
			{ ok: false, error: 'Invalid comic id' },
			{ status: 400 },
		);
	}

	const comic = await Comic.findById(id);
	if (!comic) {
		return NextResponse.json(
			{ ok: false, error: 'Comic not found' },
			{ status: 404 },
		);
	}

	// The same link can be used more than once (e.g. slide 1 as title image).
	const copies = new Map<string, Awaited<ReturnType<typeof storeImage>>>();
	const failed: { what: string; error: string }[] = [];
	let imported = 0;

	const copy = async (url: string, what: string) => {
		if (!url || isHostedImage(url)) return undefined;
		try {
			let stored = copies.get(url);
			if (!stored) {
				stored = await storeImage(await downloadImage(url), {
					originalName: url,
					uploadedBy: admin.username,
				});
				copies.set(url, stored);
			}
			imported++;
			return stored;
		} catch (err) {
			failed.push({
				what,
				error: err instanceof Error ? err.message : 'Download failed.',
			});
			return undefined;
		}
	};

	const slides = [];
	for (const [index, slide] of comic.slides.entries()) {
		const stored = await copy(slide.url, `Slide ${index + 1}`);
		slides.push(
			stored
				? {
						url: stored.url,
						alt: slide.alt,
						width: stored.width,
						height: stored.height,
					}
				: slide,
		);
	}
	comic.slides = slides;

	const titleImage = await copy(comic.titleImage, 'Cover image');
	if (titleImage) comic.titleImage = titleImage.url;

	const favicon = await copy(comic.faviconUrl, 'Favicon');
	if (favicon) comic.faviconUrl = favicon.url;

	if (imported > 0) await comic.save({ validateModifiedOnly: true });

	return NextResponse.json({ ok: true, imported, failed });
}
