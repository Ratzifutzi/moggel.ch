'use client';

import { ACCEPTED_IMAGE_TYPES, MAX_UPLOAD_LABEL } from '@/lib/media';
import { useRef, useState } from 'react';
import {
	ArrowLeftIcon,
	ArrowRightIcon,
	CloseIcon,
	StarIcon,
	UploadIcon,
} from './icons';
import { Chip, inputClass } from './ui';

export type SlideItem = {
	key: string;
	alt: string;
	/** Empty until the upload has finished. */
	url: string;
	/** What the card shows: the local file while uploading, else a preview. */
	preview: string;
	status: 'ready' | 'uploading' | 'error';
	progress: number;
	error?: string;
	/** Kept so a failed upload can be retried. */
	file?: File;
	/** The image is still loaded from another website. */
	external?: boolean;
};

type Props = {
	slides: SlideItem[];
	coverUrl: string;
	disabled: boolean;
	/** Keys of slides whose description is missing (shown after a save attempt). */
	missingAlt: Set<string>;
	onAddFiles: (files: File[]) => void;
	onChangeAlt: (key: string, alt: string) => void;
	onMove: (from: number, to: number) => void;
	onRemove: (key: string) => void;
	onRetry: (key: string) => void;
	onToggleCover: (url: string) => void;
};

const pad = (n: number) => String(n).padStart(2, '0');

const toolBase =
	'flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-black/70 transition-colors disabled:cursor-not-allowed disabled:opacity-30';
const toolClass = `${toolBase} bg-white text-black md:hover:bg-gray-100`;
const toolActiveClass = `${toolBase} bg-black text-white`;

export default function SlideManager({
	slides,
	coverUrl,
	disabled,
	missingAlt,
	onAddFiles,
	onChangeAlt,
	onMove,
	onRemove,
	onRetry,
	onToggleCover,
}: Props) {
	const fileInput = useRef<HTMLInputElement>(null);
	const [filesOver, setFilesOver] = useState(false);
	const [dragFrom, setDragFrom] = useState<number | null>(null);
	const [dragOver, setDragOver] = useState<number | null>(null);

	const hasFiles = (e: React.DragEvent) =>
		e.dataTransfer.types.includes('Files');

	return (
		<div className='flex flex-col gap-3'>
			<div
				onDragOver={(e) => {
					if (!hasFiles(e) || disabled) return;
					e.preventDefault();
					setFilesOver(true);
				}}
				onDragLeave={() => setFilesOver(false)}
				onDrop={(e) => {
					if (!hasFiles(e) || disabled) return;
					e.preventDefault();
					setFilesOver(false);
					onAddFiles([...e.dataTransfer.files]);
				}}
				className={`flex flex-col items-center gap-1 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors ${
					filesOver ? 'border-black bg-gray-100' : 'border-gray-400 bg-gray-50'
				}`}
			>
				<UploadIcon className='h-7 w-7' />
				<span className='text-lg'>Drop the slides here</span>
				<span className='text-sm text-gray-600'>
					As many as you like, in one go. PNG, JPEG, WebP or GIF, up to{' '}
					{MAX_UPLOAD_LABEL} each.
				</span>
				<button
					type='button'
					disabled={disabled}
					onClick={() => fileInput.current?.click()}
					className='mt-2 cursor-pointer rounded-lg border-2 border-dotted bg-white px-4 py-1.5 transition-all disabled:cursor-not-allowed disabled:opacity-50 md:hover:bg-gray-100'
				>
					Choose images
				</button>
				<input
					ref={fileInput}
					type='file'
					accept={ACCEPTED_IMAGE_TYPES.join(',')}
					multiple
					hidden
					onChange={(e) => {
						onAddFiles([...(e.target.files ?? [])]);
						e.target.value = '';
					}}
				/>
			</div>

			{slides.length > 0 && (
				<>
					<p className='text-sm text-gray-600'>
						{slides.length} {slides.length === 1 ? 'slide' : 'slides'}, shown to
						readers in this order. Drag a picture or use the arrows to reorder.
						The star picks the cover.
					</p>

					<ol className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
						{slides.map((slide, i) => {
							const isCover = !!slide.url && slide.url === coverUrl;
							const altId = `slide-alt-${slide.key}`;
							const altMissing = missingAlt.has(slide.key);

							return (
								<li
									key={slide.key}
									onDragOver={(e) => {
										if (dragFrom === null) return;
										e.preventDefault();
										setDragOver(i);
									}}
									onDrop={(e) => {
										if (dragFrom === null) return;
										e.preventDefault();
										onMove(dragFrom, i);
										setDragFrom(null);
										setDragOver(null);
									}}
									className={`flex flex-col overflow-hidden rounded-xl border-2 bg-white transition-all ${
										dragOver === i && dragFrom !== i
											? 'border-solid border-black'
											: slide.status === 'error'
												? 'border-dotted border-red-500'
												: 'border-dotted'
									} ${dragFrom === i ? 'opacity-40' : ''}`}
								>
									<div
										draggable={!disabled}
										onDragStart={(e) => {
											e.dataTransfer.effectAllowed = 'move';
											e.dataTransfer.setData('text/plain', String(i));
											setDragFrom(i);
										}}
										onDragEnd={() => {
											setDragFrom(null);
											setDragOver(null);
										}}
										className='relative aspect-[16/10] cursor-grab bg-gray-50 active:cursor-grabbing'
									>
										{/* eslint-disable-next-line @next/next/no-img-element */}
										<img
											src={slide.preview}
											alt=''
											draggable={false}
											className={`h-full w-full object-contain ${slide.status === 'ready' ? '' : 'opacity-50'}`}
										/>

										<span className='absolute top-1.5 left-1.5 rounded-full border border-black/70 bg-white px-2 text-sm'>
											{pad(i + 1)}
										</span>

										<div className='absolute top-1.5 right-1.5 flex flex-row gap-1'>
											<button
												type='button'
												className={toolClass}
												aria-label={`Move slide ${i + 1} earlier`}
												title='Move earlier'
												disabled={disabled || i === 0}
												onClick={() => onMove(i, i - 1)}
											>
												<ArrowLeftIcon />
											</button>
											<button
												type='button'
												className={toolClass}
												aria-label={`Move slide ${i + 1} later`}
												title='Move later'
												disabled={disabled || i === slides.length - 1}
												onClick={() => onMove(i, i + 1)}
											>
												<ArrowRightIcon />
											</button>
											<button
												type='button'
												className={isCover ? toolActiveClass : toolClass}
												aria-label={`Use slide ${i + 1} as cover`}
												aria-pressed={isCover}
												title={isCover ? 'This is the cover' : 'Use as cover'}
												disabled={disabled || slide.status !== 'ready'}
												onClick={() => onToggleCover(slide.url)}
											>
												<StarIcon filled={isCover} />
											</button>
											<button
												type='button'
												className={toolClass}
												aria-label={`Remove slide ${i + 1}`}
												title='Remove'
												disabled={disabled}
												onClick={() => onRemove(slide.key)}
											>
												<CloseIcon />
											</button>
										</div>

										<div className='absolute bottom-1.5 left-1.5 flex flex-row gap-1'>
											{isCover && <Chip tone='dark'>Cover</Chip>}
											{slide.external && (
												<Chip
													tone='warn'
													title='This image is still loaded from another website.'
												>
													External
												</Chip>
											)}
										</div>

										{slide.status === 'uploading' && (
											<div
												role='progressbar'
												aria-label={`Uploading slide ${i + 1}`}
												aria-valuemin={0}
												aria-valuemax={100}
												aria-valuenow={Math.round(slide.progress * 100)}
												className='absolute inset-x-0 bottom-0 h-1.5 bg-gray-200'
											>
												<div
													className='h-full bg-black transition-[width]'
													style={{ width: `${slide.progress * 100}%` }}
												/>
											</div>
										)}
									</div>

									<div className='flex flex-col gap-1 border-t-2 border-dotted p-2'>
										{slide.status === 'error' ? (
											<div className='flex flex-row items-center justify-between gap-2 text-sm text-red-600'>
												<span role='alert'>{slide.error}</span>
												{slide.file && (
													<button
														type='button'
														className='cursor-pointer underline'
														onClick={() => onRetry(slide.key)}
													>
														Try again
													</button>
												)}
											</div>
										) : (
											<>
												<label htmlFor={altId} className='sr-only'>
													Description of slide {i + 1}
												</label>
												<textarea
													id={altId}
													value={slide.alt}
													onChange={(e) =>
														onChangeAlt(slide.key, e.target.value)
													}
													placeholder='Describe this slide (alt text)'
													rows={2}
													aria-invalid={altMissing || undefined}
													disabled={disabled}
													className={`${inputClass} resize-y text-sm`}
												/>
												{altMissing && (
													<span role='alert' className='text-sm text-red-600'>
														Add a description for this slide.
													</span>
												)}
											</>
										)}
									</div>
								</li>
							);
						})}
					</ol>
				</>
			)}
		</div>
	);
}
