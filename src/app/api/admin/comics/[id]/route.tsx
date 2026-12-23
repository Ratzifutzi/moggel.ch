import GetUser from '@/helper/GetUser';
import Comic from '@/models/Comic';
import { comicUpdateSchema } from '@/Schemas/ComicForm';
import {
	cleanUpImages,
	comicImageUrls,
	resolveComicImages,
} from '@/lib/images';
import { NextRequest, NextResponse } from 'next/server';
import { isValidObjectId } from 'mongoose';

export async function GET(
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

	const comic = await Comic.findById(id)
		.select(
			'title description socialLinks faviconUrl permalink titleImage slides meta',
		)
		.lean();
	if (!comic) {
		return NextResponse.json(
			{ ok: false, error: 'Comic not found' },
			{ status: 404 },
		);
	}

	return NextResponse.json({
		ok: true,
		comic: {
			...comic,
			socialLinks: (comic.socialLinks ?? []).map((l) => ({
				platform: l.platform,
				url: l.url,
			})),
		},
	});
}

export async function PATCH(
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

	const body = await req.json().catch(() => null);
	const parsed = comicUpdateSchema.safeParse(body);
	if (!parsed.success) {
		return NextResponse.json(
			{ ok: false, error: 'Invalid request body' },
			{ status: 400 },
		);
	}

	const target = await Comic.findById(id);
	if (!target) {
		return NextResponse.json(
			{ ok: false, error: 'Comic not found' },
			{ status: 404 },
		);
	}

	if (parsed.data.permalink && parsed.data.permalink !== target.permalink) {
		const clash = await Comic.findOne({ permalink: parsed.data.permalink });
		if (clash) {
			return NextResponse.json(
				{ ok: false, error: 'Permalink already taken' },
				{ status: 409 },
			);
		}
		target.permalink = parsed.data.permalink;
	}

	const previousImages = comicImageUrls(target);
	const images = await resolveComicImages(parsed.data, target);
	if (!images.ok) {
		return NextResponse.json(
			{ ok: false, error: images.error },
			{ status: 400 },
		);
	}

	if (parsed.data.title !== undefined) target.title = parsed.data.title;
	if (parsed.data.description !== undefined)
		target.description = parsed.data.description;
	if (parsed.data.socialLinks !== undefined) {
		// A platform that stays linked keeps its clicks, even with a new link.
		const clicks = new Map(
			target.socialLinks.map((l) => [l.platform, l.clicks]),
		);
		target.socialLinks = parsed.data.socialLinks.map((l) => ({
			...l,
			clicks: clicks.get(l.platform) ?? 0,
		}));
	}
	if (images.faviconUrl !== undefined) target.faviconUrl = images.faviconUrl;
	if (images.titleImage !== undefined) target.titleImage = images.titleImage;
	if (images.slides !== undefined) target.slides = images.slides;
	if (parsed.data.meta !== undefined) target.meta = parsed.data.meta;

	await target.save({ validateModifiedOnly: true });

	// Drop the stored images this edit took off the comic.
	void cleanUpImages(previousImages);

	return NextResponse.json({ ok: true, comic: { _id: target._id } });
}

export async function DELETE(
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

	const result = await Comic.findByIdAndDelete(id);
	if (!result) {
		return NextResponse.json(
			{ ok: false, error: 'Comic not found' },
			{ status: 404 },
		);
	}

	void cleanUpImages(comicImageUrls(result));

	return NextResponse.json({ ok: true });
}
