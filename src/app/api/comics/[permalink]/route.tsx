import Comic from '@/models/Comic';
import { NextRequest, NextResponse } from 'next/server';
import GetUser from '@/helper/GetUser';

export async function GET(
	req: NextRequest,
	{ params }: { params: Promise<{ permalink: string }> },
) {
	const { permalink } = await params;

	const user = await GetUser(req);
	const isLoggedIn = !!user;

	const doc = await Comic.findOne({ permalink })
		.select(
			'title description desoLink faviconUrl permalink titleImage slides meta views.at desoClicks createdAt',
		)
		.lean();

	if (!doc) {
		return NextResponse.json(
			{ ok: false, error: 'Not found' },
			{ status: 404 },
		);
	}

	const slides = doc.slides ?? [];

	return NextResponse.json({
		ok: true,
		comic: {
			_id: String(doc._id),
			title: doc.title,
			description: doc.description,
			desoLink: doc.desoLink,
			faviconUrl: doc.faviconUrl,
			permalink: doc.permalink,
			titleImage: doc.titleImage || slides[0]?.url || '',
			slides,
			// Kept for clients written when a comic had exactly two slides.
			slide1: slides[0],
			slide2: slides[1],
			meta: doc.meta,
			createdAt: doc.createdAt,
			...(isLoggedIn
				? {
						viewCount: doc.views?.length ?? 0,
						desoClicks: doc.desoClicks,
					}
				: {}),
		},
	});
}
