import Comic from '@/models/Comic';
import { redirect } from 'next/navigation';

type SearchParams = Promise<{
	permalink?: string | string[];
	platform?: string | string[];
}>;

const first = (value?: string | string[]) =>
	Array.isArray(value) ? value[0] : value;

export default async function RedirectPage({
	searchParams,
}: {
	searchParams: SearchParams;
}) {
	const params = await searchParams;
	const permalink = first(params.permalink);
	const platform = first(params.platform);

	if (!permalink) {
		redirect('/');
	}

	const comic = await Comic.findOne({ permalink }).select('socialLinks').lean();

	if (!comic) {
		redirect('/');
	}

	// Links from before there were several platforms name none: they lead to
	// the first one, which is DeSo for every comic from that time.
	const links = comic.socialLinks ?? [];
	const link =
		platform === undefined
			? links[0]
			: links.find((l) => l.platform === platform);

	if (!link) {
		redirect(`/comic/${encodeURIComponent(permalink)}`);
	}

	await Comic.updateOne(
		{ _id: comic._id, 'socialLinks.platform': link.platform },
		{ $inc: { 'socialLinks.$.clicks': 1 } },
	);

	redirect(link.url);
}
