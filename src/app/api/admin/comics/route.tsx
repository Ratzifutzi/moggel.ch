import GetUser from '@/helper/GetUser';
import Comic from '@/models/Comic';
import { comicCreateSchema } from '@/Schemas/ComicForm';
import {
	cleanUpImages,
	countExternalImages,
	EXTERNAL_IMAGES_FILTER,
	resolveComicImages,
} from '@/lib/images';
import { thumbUrl } from '@/lib/media';
import { NextRequest, NextResponse } from 'next/server';

const PAGE_SIZE = 12;

export async function GET(req: NextRequest) {
	const user = await GetUser(req);

	if (!user || !user.admin) {
		return NextResponse.json(
			{ ok: false, error: 'Forbidden' },
			{ status: 403 },
		);
	}

	const { searchParams } = new URL(req.url);
	const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10) || 1);

	const total = await Comic.countDocuments();
	const docs = await Comic.find()
		.select(
			'title permalink socialLinks views.at slides titleImage faviconUrl createdAt',
		)
		.sort({ createdAt: -1 })
		.skip((page - 1) * PAGE_SIZE)
		.limit(PAGE_SIZE)
		.lean();

	const comics = docs.map((c) => {
		const cover = c.titleImage || c.slides?.[0]?.url || '';
		return {
			_id: c._id,
			title: c.title,
			permalink: c.permalink,
			socialLinks: (c.socialLinks ?? []).map((l) => ({
				platform: l.platform,
				url: l.url,
				clicks: l.clicks ?? 0,
			})),
			viewCount: c.views?.length ?? 0,
			slideCount: c.slides?.length ?? 0,
			coverUrl: cover ? thumbUrl(cover) : '',
			externalImages: countExternalImages(c),
			createdAt: c.createdAt,
		};
	});

	// Comics (on any page) whose images are still loaded from another website.
	const external = await Comic.find(EXTERNAL_IMAGES_FILTER)
		.select('title')
		.sort({ createdAt: -1 })
		.lean();

	return NextResponse.json({
		ok: true,
		page,
		pageSize: PAGE_SIZE,
		total,
		totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
		comics,
		externalComics: external.map((c) => ({ _id: c._id, title: c.title })),
	});
}

export async function POST(req: NextRequest) {
	const admin = await GetUser(req);

	if (!admin || !admin.admin) {
		return NextResponse.json(
			{ ok: false, error: 'Forbidden' },
			{ status: 403 },
		);
	}

	const body = await req.json().catch(() => null);
	const parsed = comicCreateSchema.safeParse(body);
	if (!parsed.success) {
		return NextResponse.json(
			{ ok: false, error: 'Invalid request body' },
			{ status: 400 },
		);
	}

	const existing = await Comic.findOne({ permalink: parsed.data.permalink });
	if (existing) {
		return NextResponse.json(
			{ ok: false, error: 'Permalink already taken' },
			{ status: 409 },
		);
	}

	const images = await resolveComicImages(parsed.data);
	if (!images.ok) {
		return NextResponse.json(
			{ ok: false, error: images.error },
			{ status: 400 },
		);
	}

	const created = await Comic.create({
		...parsed.data,
		slides: images.slides,
		titleImage: images.titleImage,
		faviconUrl: images.faviconUrl,
		socialLinks: parsed.data.socialLinks.map((l) => ({ ...l, clicks: 0 })),
		views: [],
	});

	void cleanUpImages();

	return NextResponse.json({ ok: true, comic: { _id: created._id } });
}
