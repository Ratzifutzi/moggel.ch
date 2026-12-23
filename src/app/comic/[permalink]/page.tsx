import Comic from '@/models/Comic';
import { notFound } from 'next/navigation';
import ComicView, { toComicViewData } from '@/components/pages/comic-view';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

type Params = Promise<{ permalink: string }>;

export async function generateMetadata({
	params,
}: {
	params: Params;
}): Promise<Metadata> {
	const { permalink } = await params;
	const doc = await Comic.findOne({ permalink })
		.select('title description permalink meta titleImage slides faviconUrl')
		.lean();

	if (!doc) return { title: 'Comic not found' };

	const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://moggel.ch';
	const pageUrl = `${siteUrl}/comic/${doc.permalink ?? permalink}`;

	const firstSlide = doc.slides?.[0];
	const rawImage = doc.titleImage || firstSlide?.url || '';
	const imageUrl = rawImage
		? rawImage.startsWith('http')
			? rawImage
			: `${siteUrl}${rawImage.startsWith('/') ? '' : '/'}${rawImage}`
		: undefined;

	const description = doc.meta || doc.description.slice(0, 160);

	return {
		metadataBase: new URL(siteUrl),
		title: doc.title,
		description,
		alternates: { canonical: pageUrl },
		openGraph: {
			type: 'article',
			siteName: 'Moggel',
			title: doc.title,
			description,
			url: pageUrl,
			images: imageUrl
				? [
						{
							url: imageUrl,
							alt: firstSlide?.alt || doc.title,
						},
					]
				: undefined,
		},
		twitter: {
			card: 'summary_large_image',
			title: doc.title,
			description,
			images: imageUrl ? [imageUrl] : undefined,
		},
		icons: doc.faviconUrl ? { icon: doc.faviconUrl } : undefined,
		other: {
			// Generic image meta consumed by some embeds (e.g. DeSocialWorld)
			...(imageUrl ? { image: imageUrl } : {}),
		},
	};
}

export default async function ComicPage({ params }: { params: Params }) {
	const { permalink } = await params;

	const doc = await Comic.findOne({ permalink })
		.select('title description permalink slides socialLinks')
		.lean();

	if (!doc) notFound();

	return <ComicView comic={toComicViewData(doc)} />;
}
