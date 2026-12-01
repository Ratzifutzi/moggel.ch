import GetUser from '@/helper/GetUser';
import { ImageRejectedError, storeImage } from '@/lib/images';
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL } from '@/lib/media';
import { NextRequest, NextResponse } from 'next/server';

function fail(error: string, status: number) {
	return NextResponse.json({ ok: false, error }, { status });
}

/** Uploads one image (multipart field `file`) and returns its URL. */
export async function POST(req: NextRequest) {
	const admin = await GetUser(req);
	if (!admin || !admin.admin) return fail('Forbidden', 403);

	// A form on another website can post files with the admin's cookies, but
	// it cannot add this header.
	if (req.headers.get('x-requested-with') !== 'moggel-admin') {
		return fail('Forbidden', 403);
	}

	const tooLarge = `The image is larger than ${MAX_UPLOAD_LABEL}.`;
	// The multipart wrapping adds a little on top of the file itself.
	if (Number(req.headers.get('content-length')) > MAX_UPLOAD_BYTES + 100_000) {
		return fail(tooLarge, 413);
	}

	const form = await req.formData().catch(() => null);
	const file = form?.get('file');
	if (!(file instanceof File)) return fail('No image was sent.', 400);
	if (file.size > MAX_UPLOAD_BYTES) return fail(tooLarge, 413);

	try {
		const image = await storeImage(Buffer.from(await file.arrayBuffer()), {
			originalName: file.name,
			uploadedBy: admin.username,
		});
		return NextResponse.json({ ok: true, image });
	} catch (err) {
		if (err instanceof ImageRejectedError) return fail(err.message, 400);
		throw err;
	}
}
