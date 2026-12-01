import Comic from '@/models/Comic';
import { NextRequest, NextResponse } from 'next/server';
import GetUser from '@/helper/GetUser';

export async function GET(req: NextRequest) {
	const user = await GetUser(req);
	const isLoggedIn = !!user;

	const docs = await Comic.find()
		.select('title permalink titleImage slides views.at createdAt')
		.sort({ createdAt: -1 })
		.lean();

	const comics = docs.map((c) => ({
		_id: String(c._id),
		title: c.title,
		permalink: c.permalink,
		titleImage: c.titleImage || c.slides?.[0]?.url || '',
		slideCount: c.slides?.length ?? 0,
		// Kept for clients written when a comic had exactly two slides.
		slide1: c.slides?.[0],
		createdAt: c.createdAt,
		...(isLoggedIn ? { viewCount: c.views?.length ?? 0 } : {}),
	}));

	return NextResponse.json({ ok: true, comics });
}
