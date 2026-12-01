import MediaImage from '@/models/MediaImage';
import { NextRequest } from 'next/server';

// /media/<id>.<ext> is the uploaded image, /media/<id>.thumb.webp its preview.
const FILE_RE = /^([a-f0-9]{24})(\.thumb)?\.[a-z0-9]+$/;

function notFound() {
	return new Response('Not found', { status: 404 });
}

export async function GET(
	req: NextRequest,
	{ params }: { params: Promise<{ file: string }> },
) {
	const { file } = await params;
	const match = FILE_RE.exec(file);
	if (!match) return notFound();

	const wantsThumb = !!match[2];
	const image = await MediaImage.findById(match[1]).select(
		wantsThumb ? 'thumb hash' : 'data contentType hash',
	);
	if (!image) return notFound();

	// An image never changes once stored, so browsers may keep it forever.
	const headers = {
		'Cache-Control': 'public, max-age=31536000, immutable',
		ETag: `"${image.hash}${wantsThumb ? '-thumb' : ''}"`,
	};

	if (req.headers.get('if-none-match') === headers.ETag) {
		return new Response(null, { status: 304, headers });
	}

	const body = wantsThumb ? image.thumb : image.data;

	return new Response(new Uint8Array(body), {
		headers: {
			...headers,
			'Content-Type': wantsThumb ? 'image/webp' : image.contentType,
			'Content-Length': String(body.length),
			'X-Content-Type-Options': 'nosniff',
			'Content-Security-Policy': "default-src 'none'",
		},
	});
}
