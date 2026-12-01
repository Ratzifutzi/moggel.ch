'use client';

import Button from '@/components/base/button';
import { thumbUrl } from '@/lib/media';
import { useCallback, useEffect, useRef, useState } from 'react';

export type ReaderSlide = {
	url: string;
	alt: string;
	width?: number;
	height?: number;
};

// Small, repeating tilt for the thumbnails so the strip looks hand-laid.
const TILTS = [
	'-rotate-3',
	'rotate-2',
	'-rotate-1',
	'rotate-3',
	'-rotate-2',
	'rotate-1',
];

const SWIPE_DISTANCE = 40;

const pad = (n: number) => String(n).padStart(2, '0');

function isTyping(target: EventTarget | null): boolean {
	return (
		target instanceof HTMLElement &&
		(target.isContentEditable ||
			['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
	);
}

/**
 * Shows the pages of a comic as a stack of cards to flip through, with a
 * switch to a plain list of all pages.
 */
export default function ComicReader({ slides }: { slides: ReaderSlide[] }) {
	const [showAll, setShowAll] = useState(false);
	const [index, setIndex] = useState(0);
	const [direction, setDirection] = useState<'next' | 'prev'>('next');

	const stripRef = useRef<HTMLDivElement>(null);
	const swipeStart = useRef<{ x: number; y: number } | null>(null);
	const swiped = useRef(false);

	const count = slides.length;
	const current = Math.min(index, count - 1);

	const go = useCallback(
		(to: number) => {
			const next = Math.max(0, Math.min(count - 1, to));
			setIndex((from) => {
				if (next !== from) setDirection(next > from ? 'next' : 'prev');
				return next;
			});
		},
		[count],
	);

	// Arrow keys flip pages, unless the visitor is typing somewhere.
	useEffect(() => {
		if (showAll || count < 2) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.altKey || e.ctrlKey || e.metaKey || isTyping(e.target)) return;
			if (e.key === 'ArrowRight') go(current + 1);
			if (e.key === 'ArrowLeft') go(current - 1);
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [showAll, count, current, go]);

	// Load the neighbouring pages ahead of time so flipping feels instant.
	useEffect(() => {
		for (const slide of [slides[current + 1], slides[current - 1]]) {
			if (slide) new window.Image().src = slide.url;
		}
	}, [slides, current]);

	// Keep the active thumbnail in view when the strip scrolls sideways.
	useEffect(() => {
		const strip = stripRef.current;
		const active = strip?.querySelector<HTMLElement>('[aria-current="true"]');
		if (!strip || !active) return;
		strip.scrollTo({
			left: active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2,
			behavior: 'smooth',
		});
	}, [current, showAll]);

	if (count === 0) return null;

	if (count === 1) {
		const slide = slides[0];
		return (
			<div className='rounded-xl border-2 border-dotted bg-white p-2'>
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img
					src={slide.url}
					alt={slide.alt}
					width={slide.width}
					height={slide.height}
					className='h-auto w-full rounded-lg'
				/>
				<Caption text={slide.alt} />
			</div>
		);
	}

	if (showAll) {
		return (
			<div className='flex flex-col gap-6'>
				<div className='flex flex-row items-center justify-between gap-3'>
					<span className='text-xl'>All {count} pages</span>
					<Button onClick={() => setShowAll(false)}>Back to cards</Button>
				</div>

				<ol className='flex flex-col gap-8'>
					{slides.map((slide, i) => (
						<li key={i}>
							<figure className='flex flex-col gap-1'>
								<div className='rounded-xl border-2 border-dotted bg-white p-2'>
									{/* eslint-disable-next-line @next/next/no-img-element */}
									<img
										src={slide.url}
										alt={slide.alt}
										width={slide.width}
										height={slide.height}
										loading={i < 2 ? 'eager' : 'lazy'}
										className='h-auto w-full rounded-lg'
									/>
									<Caption text={slide.alt} />
								</div>
								<figcaption className='px-2 text-sm text-gray-600'>
									{pad(i + 1)} / {pad(count)}
								</figcaption>
							</figure>
						</li>
					))}
				</ol>

				<div className='flex justify-center'>
					<Button onClick={() => setShowAll(false)}>Back to cards</Button>
				</div>
			</div>
		);
	}

	const slide = slides[current];
	const remaining = count - 1 - current;
	const isLast = remaining === 0;

	return (
		<section
			aria-roledescription='carousel'
			aria-label='Comic pages'
			className='flex flex-col items-center gap-3'
		>
			{/* The padding leaves room for the cards peeking out behind. */}
			<div className='w-full pt-4 pr-8 pb-8 pl-3'>
				{/* As wide as the page allows, narrower for upright pages, but
				    never so narrow that the text below the picture gets cramped. */}
				<div className='relative mx-auto w-fit max-w-full min-w-[min(100%,22rem)]'>
					{remaining > 1 && (
						<div
							aria-hidden
							className='absolute inset-0 translate-x-4 translate-y-3 rotate-[3.5deg] rounded-xl border-2 border-dotted bg-white'
						/>
					)}
					{remaining > 0 && (
						<div
							aria-hidden
							className='absolute inset-0 translate-x-2 translate-y-1.5 rotate-[1.75deg] rounded-xl border-2 border-dotted bg-white'
						/>
					)}

					<div
						key={current}
						className={`relative rounded-xl border-2 border-dotted bg-white p-2 motion-reduce:animate-none ${direction === 'next' ? 'animate-card-next' : 'animate-card-prev'}`}
					>
						<div
							className={`touch-pan-y select-none ${isLast ? '' : 'cursor-pointer'}`}
							onPointerDown={(e) => {
								swipeStart.current = { x: e.clientX, y: e.clientY };
								swiped.current = false;
							}}
							onPointerUp={(e) => {
								const start = swipeStart.current;
								swipeStart.current = null;
								if (!start) return;
								const dx = e.clientX - start.x;
								const dy = e.clientY - start.y;
								if (
									Math.abs(dx) > SWIPE_DISTANCE &&
									Math.abs(dx) > Math.abs(dy)
								) {
									swiped.current = true;
									go(current + (dx < 0 ? 1 : -1));
								}
							}}
							onPointerCancel={() => (swipeStart.current = null)}
							onClick={() => {
								// Tapping the top card deals the next one.
								if (!swiped.current) go(current + 1);
							}}
						>
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img
								src={slide.url}
								alt={slide.alt}
								width={slide.width}
								height={slide.height}
								draggable={false}
								className='mx-auto block h-auto max-h-[65svh] w-auto max-w-full rounded-lg'
							/>
						</div>
						{/* Takes the card's width instead of stretching a narrow card. */}
						<Caption text={slide.alt} className='w-0 min-w-full' />
					</div>

					<span
						aria-live='polite'
						className='absolute -top-3.5 right-4 rounded-full border-2 border-dotted bg-white px-3 text-sm'
					>
						<span className='sr-only'>Page </span>
						{pad(current + 1)} / {pad(count)}
					</span>

					<FlipButton
						side='left'
						label='Previous page'
						disabled={current === 0}
						onClick={() => go(current - 1)}
					/>
					<FlipButton
						side='right'
						label='Next page'
						disabled={isLast}
						onClick={() => go(current + 1)}
					/>
				</div>
			</div>

			{/* Thumbnails shrink to fit the row; with many pages the row scrolls. */}
			<div
				ref={stripRef}
				className='relative flex w-full [scrollbar-width:thin] flex-row gap-1.5 overflow-x-auto px-3 py-3'
			>
				{slides.map((s, i) => {
					const active = i === current;
					return (
						<button
							key={i}
							type='button'
							onClick={() => go(i)}
							aria-label={`Go to page ${i + 1}`}
							aria-current={active ? 'true' : undefined}
							className={`h-12 max-w-20 min-w-11 flex-1 basis-0 cursor-pointer overflow-hidden rounded-md border-2 bg-white transition-all duration-200 first:ml-auto last:mr-auto motion-reduce:transition-none ${
								active
									? '-translate-y-1.5 scale-110 -rotate-6 border-solid border-black shadow-[2px_3px_0_rgba(0,0,0,0.85)]'
									: `border-dotted opacity-75 md:hover:-translate-y-0.5 md:hover:opacity-100 ${TILTS[i % TILTS.length]}`
							}`}
						>
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img
								src={thumbUrl(s.url)}
								alt=''
								loading='lazy'
								draggable={false}
								className='h-full w-full object-cover'
							/>
						</button>
					);
				})}
			</div>

			<Button onClick={() => setShowAll(true)}>Show all {count} pages</Button>
		</section>
	);
}

/**
 * The slide's text, written out below it: it often carries part of the story.
 * Screen readers already get the same text as the image's description.
 */
function Caption({
	text,
	className = '',
}: {
	text: string;
	className?: string;
}) {
	return (
		<p
			aria-hidden
			className={`px-2 pt-2 pb-1 text-center whitespace-pre-line ${className}`}
		>
			{text}
		</p>
	);
}

function FlipButton({
	side,
	label,
	disabled,
	onClick,
}: {
	side: 'left' | 'right';
	label: string;
	disabled: boolean;
	onClick: () => void;
}) {
	return (
		<button
			type='button'
			aria-label={label}
			disabled={disabled}
			onClick={onClick}
			className={`absolute top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-2 border-dotted bg-white text-xl leading-none transition-all disabled:pointer-events-none disabled:opacity-0 md:hover:scale-110 md:hover:bg-gray-100 ${side === 'left' ? '-left-3' : '-right-3'}`}
		>
			<svg
				viewBox='0 0 24 24'
				className={`h-5 w-5 ${side === 'left' ? 'rotate-180' : ''}`}
				fill='none'
				stroke='currentColor'
				strokeWidth='2.5'
				strokeLinecap='round'
				strokeLinejoin='round'
				aria-hidden
			>
				<path d='M9 5l7 7-7 7' />
			</svg>
		</button>
	);
}
