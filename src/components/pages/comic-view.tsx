import Button from '@/components/base/button';
import Link from 'next/link';
import Image, { type StaticImageData } from 'next/image';
import DesoLogo from '@public/assets/images/deso-logo.svg';
import RiftnLogo from '@public/assets/images/riftn-logo.svg';
import ViewTracker from '@/app/comic/[permalink]/ViewTracker';
import ComicReader, { type ReaderSlide } from '@/components/comic/ComicReader';
import {
	PLATFORM_NAMES,
	SOCIAL_PLATFORMS,
	type SocialPlatform,
} from '@/config/SocialPlatforms';
import type { ISlide, ISocialLink } from '@/models/Comic';

const PLATFORM_LOGOS: Record<SocialPlatform, StaticImageData> = {
	deso: DesoLogo,
	riftn: RiftnLogo,
};

export interface ComicViewData {
	title: string;
	description: string;
	permalink: string;
	slides: ReaderSlide[];
	/** The platforms the comic is linked to, in the order they are listed. */
	platforms: SocialPlatform[];
}

/** Picks what the comic view needs out of a database document. */
export function toComicViewData(doc: {
	title: string;
	description: string;
	permalink: string;
	slides?: ISlide[];
	socialLinks?: ISocialLink[];
}): ComicViewData {
	const linked = new Set((doc.socialLinks ?? []).map((l) => l.platform));

	return {
		title: doc.title,
		description: doc.description,
		permalink: doc.permalink,
		slides: (doc.slides ?? []).map((s) => ({
			url: s.url,
			alt: s.alt,
			width: s.width,
			height: s.height,
		})),
		platforms: SOCIAL_PLATFORMS.filter((p) => linked.has(p)),
	};
}

export default function ComicView({ comic }: { comic: ComicViewData }) {
	return (
		<div className='flex flex-col gap-4'>
			<ViewTracker permalink={comic.permalink} />

			<h1 className='text-center text-3xl'>{comic.title}</h1>
			<p className='text-center whitespace-pre-line'>{comic.description}</p>

			<ComicReader key={comic.permalink} slides={comic.slides} />

			{comic.platforms.length > 0 && (
				<div className='flex flex-col items-center gap-1 pb-6'>
					<div className='flex flex-row flex-wrap justify-center gap-2'>
						{comic.platforms.map((platform) => (
							<Link
								key={platform}
								href={`/redirect?permalink=${encodeURIComponent(comic.permalink)}&platform=${platform}`}
								target='_blank'
								rel='noopener'
							>
								<Button>
									<Image
										src={PLATFORM_LOGOS[platform]}
										alt=''
										className='h-9 w-auto'
									/>
									Like &amp; comment on {PLATFORM_NAMES[platform]}
								</Button>
							</Link>
						))}
					</div>
					<span>No ads, no account required</span>
				</div>
			)}
		</div>
	);
}
