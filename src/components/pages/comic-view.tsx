import Button from '@/components/base/button';
import Link from 'next/link';
import Image from 'next/image';
import DesoImage from '@public/assets/images/deso-logo.svg';
import ViewTracker from '@/app/comic/[permalink]/ViewTracker';
import ComicReader, { type ReaderSlide } from '@/components/comic/ComicReader';
import type { ISlide } from '@/models/Comic';

export interface ComicViewData {
	title: string;
	description: string;
	permalink: string;
	slides: ReaderSlide[];
}

/** Picks what the comic view needs out of a database document. */
export function toComicViewData(doc: {
	title: string;
	description: string;
	permalink: string;
	slides?: ISlide[];
}): ComicViewData {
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
	};
}

export default function ComicView({ comic }: { comic: ComicViewData }) {
	return (
		<div className='flex flex-col gap-4'>
			<ViewTracker permalink={comic.permalink} />

			<h1 className='text-center text-3xl'>{comic.title}</h1>
			<p className='text-center whitespace-pre-line'>{comic.description}</p>

			<ComicReader key={comic.permalink} slides={comic.slides} />

			<div className='flex flex-col items-center pb-6'>
				<Link
					href={`/redirect?permalink=${encodeURIComponent(comic.permalink)}`}
					target='_blank'
					rel='noopener'
				>
					<Button>
						<Image src={DesoImage} alt='Deso Logo' />
						Continue reading on DeSo
					</Button>
				</Link>
				<span>No ads, no account required</span>
			</div>
		</div>
	);
}
