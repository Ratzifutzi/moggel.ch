'use client';

import Button from '@/components/base/button';
import {
	PLATFORM_NAMES,
	SOCIAL_PLATFORMS,
	type SocialPlatform,
} from '@/config/SocialPlatforms';
import { isHostedImage, thumbUrl } from '@/lib/media';
import { comicCreateSchema } from '@/Schemas/ComicForm';
import { useEffect, useRef, useState } from 'react';
import ConfirmModal from './ConfirmModal';
import ImageSlot from './ImageSlot';
import SlideManager, { type SlideItem } from './SlideManager';
import { Field, inputClass, Modal, Notice } from './ui';
import { checkImageFile, uploadImage } from './upload';

export type ComicFormValues = {
	title: string;
	description: string;
	socialLinks: { platform: SocialPlatform; url: string }[];
	faviconUrl: string;
	permalink: string;
	titleImage: string;
	slides: { url: string; alt: string }[];
	meta: string;
};

type Props = {
	heading: string;
	/** The comic being edited; leave out to create a new one. */
	initial?: Partial<ComicFormValues>;
	submitting: boolean;
	error?: string;
	onClose: () => void;
	onSubmit: (values: ComicFormValues) => void;
};

type TextFields = Omit<ComicFormValues, 'slides' | 'socialLinks'>;
type LinkFields = Record<SocialPlatform, string>;

const FORM_ID = 'comic-editor-form';
const PARALLEL_UPLOADS = 3;

let nextSlideKey = 0;
const newKey = () => `slide-${nextSlideKey++}`;

const linkErrorKey = (platform: SocialPlatform) => `socialLinks.${platform}`;

function slugify(text: string): string {
	return text
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 200);
}

export default function ComicEditor({
	heading,
	initial,
	submitting,
	error,
	onClose,
	onSubmit,
}: Props) {
	const isNew = !initial;

	const [fields, setFields] = useState<TextFields>({
		title: initial?.title ?? '',
		description: initial?.description ?? '',
		faviconUrl: initial?.faviconUrl ?? '',
		permalink: initial?.permalink ?? '',
		titleImage: initial?.titleImage ?? '',
		meta: initial?.meta ?? '',
	});
	// One field per platform; an empty one means the comic is not posted there.
	const [links, setLinks] = useState<LinkFields>(() => {
		const byPlatform = Object.fromEntries(
			SOCIAL_PLATFORMS.map((p) => [p, '']),
		) as LinkFields;
		for (const link of initial?.socialLinks ?? []) {
			byPlatform[link.platform] = link.url;
		}
		return byPlatform;
	});
	const [slides, setSlides] = useState<SlideItem[]>(() =>
		(initial?.slides ?? []).map((s) => ({
			key: newKey(),
			alt: s.alt,
			url: s.url,
			preview: thumbUrl(s.url),
			status: 'ready',
			progress: 1,
			external: !isHostedImage(s.url),
		})),
	);

	// A new comic's permalink follows the title until it is edited by hand.
	const [permalinkEdited, setPermalinkEdited] = useState(!isNew);
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [missingAlt, setMissingAlt] = useState<Set<string>>(new Set());
	const [dirty, setDirty] = useState(false);
	const [confirmDiscard, setConfirmDiscard] = useState(false);
	const [busySlots, setBusySlots] = useState(0);

	const formRef = useRef<HTMLFormElement>(null);
	const queue = useRef<{ key: string; file: File }[]>([]);
	const running = useRef(0);
	const previews = useRef<string[]>([]);

	// Free the local previews of uploaded files when the editor closes.
	useEffect(() => {
		const urls = previews.current;
		return () => urls.forEach((url) => URL.revokeObjectURL(url));
	}, []);

	const setField = <K extends keyof TextFields>(
		key: K,
		value: TextFields[K],
	) => {
		setDirty(true);
		setFields((f) => ({ ...f, [key]: value }));
		setErrors((e) => ({ ...e, [key]: '' }));
	};

	const setLink = (platform: SocialPlatform, url: string) => {
		setDirty(true);
		setLinks((l) => ({ ...l, [platform]: url }));
		setErrors((e) => ({ ...e, [linkErrorKey(platform)]: '' }));
	};

	const patchSlide = (key: string, patch: Partial<SlideItem>) =>
		setSlides((list) =>
			list.map((s) => (s.key === key ? { ...s, ...patch } : s)),
		);

	const runUploads = () => {
		while (running.current < PARALLEL_UPLOADS && queue.current.length > 0) {
			const { key, file } = queue.current.shift()!;
			running.current++;
			uploadImage(file, (progress) => patchSlide(key, { progress }))
				.then((image) =>
					patchSlide(key, {
						status: 'ready',
						progress: 1,
						url: image.url,
						file: undefined,
					}),
				)
				.catch((err: Error) =>
					patchSlide(key, { status: 'error', error: err.message }),
				)
				.finally(() => {
					running.current--;
					runUploads();
				});
		}
	};

	const addFiles = (files: File[]) => {
		if (files.length === 0) return;
		setDirty(true);
		setErrors((e) => ({ ...e, slides: '' }));

		// Several files arrive in no reliable order; sort "page2" before "page10".
		const sorted = [...files].sort((a, b) =>
			a.name.localeCompare(b.name, undefined, { numeric: true }),
		);

		const added: SlideItem[] = sorted.map((file) => {
			const key = newKey();
			const preview = URL.createObjectURL(file);
			previews.current.push(preview);

			const problem = checkImageFile(file);
			if (problem) {
				return {
					key,
					alt: '',
					url: '',
					preview,
					status: 'error',
					progress: 0,
					error: problem,
				};
			}

			queue.current.push({ key, file });
			return {
				key,
				alt: '',
				url: '',
				preview,
				status: 'uploading',
				progress: 0,
				file,
			};
		});

		setSlides((list) => [...list, ...added]);
		runUploads();
	};

	const retry = (key: string) => {
		const slide = slides.find((s) => s.key === key);
		if (!slide?.file) return;
		patchSlide(key, { status: 'uploading', progress: 0, error: undefined });
		queue.current.push({ key, file: slide.file });
		runUploads();
	};

	const removeSlide = (key: string) => {
		setDirty(true);
		const removed = slides.find((s) => s.key === key);
		queue.current = queue.current.filter((job) => job.key !== key);
		setSlides((list) => list.filter((s) => s.key !== key));
		// The cover can't stay on a slide that is gone.
		if (removed?.url && removed.url === fields.titleImage) {
			setFields((f) => ({ ...f, titleImage: '' }));
		}
	};

	const moveSlide = (from: number, to: number) => {
		if (from === to) return;
		setDirty(true);
		setSlides((list) => {
			const next = [...list];
			const [moved] = next.splice(from, 1);
			next.splice(to, 0, moved);
			return next;
		});
	};

	const uploading = slides.filter((s) => s.status === 'uploading').length;
	const failed = slides.filter((s) => s.status === 'error').length;
	const busy = uploading > 0 || busySlots > 0;

	const submit = () => {
		const values: ComicFormValues = {
			...fields,
			socialLinks: SOCIAL_PLATFORMS.map((platform) => ({
				platform,
				url: links[platform].trim(),
			})).filter((l) => l.url),
			slides: slides.map((s) => ({ url: s.url, alt: s.alt })),
		};

		const found: Record<string, string> = {};
		const noAlt = new Set<string>();

		if (failed > 0) found.slides = 'failed';

		const parsed = comicCreateSchema.safeParse(values);
		if (!parsed.success) {
			for (const issue of parsed.error.issues) {
				const [field, index, part] = issue.path;
				if (field === 'slides' && typeof index === 'number') {
					const slide = slides[index];
					if (part === 'alt' && slide.status === 'ready') noAlt.add(slide.key);
				} else if (field === 'socialLinks' && typeof index === 'number') {
					const key = linkErrorKey(values.socialLinks[index].platform);
					found[key] ??= issue.message;
				} else if (typeof field === 'string') {
					found[field] ??= issue.message;
				}
			}
		}

		setErrors(found);
		setMissingAlt(noAlt);

		if (Object.keys(found).length > 0 || noAlt.size > 0) {
			// Bring the first problem into view once it is rendered.
			requestAnimationFrame(() =>
				formRef.current
					?.querySelector('[aria-invalid="true"], [role="alert"]')
					?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
			);
			return;
		}

		onSubmit(parsed.data as ComicFormValues);
	};

	const requestClose = () => {
		if (submitting) return;
		if (dirty) setConfirmDiscard(true);
		else onClose();
	};

	const firstSlide = slides.find((s) => s.status === 'ready');

	// `errors.slides` only records that the last save attempt had a problem
	// with the slides; whether it still applies is checked against the list.
	const slidesError = !errors.slides
		? ''
		: failed > 0
			? 'Some images could not be uploaded. Try them again or remove them.'
			: slides.length === 0
				? 'Add at least one slide.'
				: '';
	const hasProblems =
		Object.entries(errors).some(([key, text]) => key !== 'slides' && text) ||
		!!slidesError ||
		slides.some((s) => missingAlt.has(s.key));

	return (
		<>
			<Modal
				heading={heading}
				size='lg'
				onClose={requestClose}
				footer={
					<>
						<span className='mr-auto text-sm text-gray-600'>
							{uploading > 0
								? `Uploading ${uploading} ${uploading === 1 ? 'image' : 'images'}…`
								: hasProblems
									? 'Please check the marked fields.'
									: ''}
						</span>
						<Button type='button' onClick={requestClose} disabled={submitting}>
							Cancel
						</Button>
						<Button
							type='submit'
							form={FORM_ID}
							variant='primary'
							disabled={submitting || busy}
						>
							{submitting
								? 'Saving…'
								: isNew
									? 'Publish comic'
									: 'Save changes'}
						</Button>
					</>
				}
			>
				<form
					id={FORM_ID}
					ref={formRef}
					noValidate
					onSubmit={(e) => {
						e.preventDefault();
						submit();
					}}
					className='flex flex-col gap-6'
				>
					{error && <Notice>{error}</Notice>}

					<section className='flex flex-col gap-3'>
						<h3 className='text-xl'>Details</h3>

						<Field label='Title' htmlFor='title' required error={errors.title}>
							<input
								id='title'
								type='text'
								value={fields.title}
								onChange={(e) => {
									setField('title', e.target.value);
									if (!permalinkEdited) {
										setFields((f) => ({
											...f,
											permalink: slugify(e.target.value),
										}));
									}
								}}
								className={inputClass}
								aria-invalid={!!errors.title || undefined}
								disabled={submitting}
							/>
						</Field>

						<Field
							label='Permalink'
							htmlFor='permalink'
							required
							error={errors.permalink}
							hint={`The comic's address: /comic/${fields.permalink || 'my-comic'}`}
						>
							<input
								id='permalink'
								type='text'
								value={fields.permalink}
								onChange={(e) => {
									setPermalinkEdited(true);
									setField('permalink', e.target.value);
								}}
								className={`${inputClass} font-mono`}
								placeholder='my-comic'
								aria-invalid={!!errors.permalink || undefined}
								disabled={submitting}
							/>
						</Field>

						<Field
							label='Description'
							htmlFor='description'
							required
							error={errors.description}
						>
							<textarea
								id='description'
								value={fields.description}
								onChange={(e) => setField('description', e.target.value)}
								className={`${inputClass} min-h-24`}
								aria-invalid={!!errors.description || undefined}
								disabled={submitting}
							/>
						</Field>

						<Field
							label='Search description'
							htmlFor='meta'
							hint='Shown by search engines and in link previews. Uses the description if empty.'
						>
							<textarea
								id='meta'
								value={fields.meta}
								onChange={(e) => setField('meta', e.target.value)}
								className={`${inputClass} min-h-16`}
								disabled={submitting}
							/>
						</Field>
					</section>

					<section className='flex flex-col gap-3'>
						<div>
							<h3 className='text-xl'>Social links</h3>
							<p className='text-sm text-gray-600'>
								Each link adds a &quot;Like &amp; comment on …&quot; button
								below the comic. Leave a platform empty if the comic is not
								posted there.
							</p>
						</div>
						{SOCIAL_PLATFORMS.map((platform) => {
							const id = `link-${platform}`;
							const error = errors[linkErrorKey(platform)];
							return (
								<Field
									key={platform}
									label={PLATFORM_NAMES[platform]}
									htmlFor={id}
									error={error}
								>
									<input
										id={id}
										type='url'
										value={links[platform]}
										onChange={(e) => setLink(platform, e.target.value)}
										className={inputClass}
										placeholder='https://'
										aria-invalid={!!error || undefined}
										disabled={submitting}
									/>
								</Field>
							);
						})}
					</section>

					<section className='flex flex-col gap-3'>
						<h3 className='text-xl'>Slides</h3>
						{slidesError && <Notice>{slidesError}</Notice>}
						<SlideManager
							slides={slides}
							coverUrl={fields.titleImage}
							disabled={submitting}
							missingAlt={missingAlt}
							onAddFiles={addFiles}
							onChangeAlt={(key, alt) => {
								setDirty(true);
								patchSlide(key, { alt });
								if (missingAlt.has(key) && alt.trim()) {
									setMissingAlt((set) => {
										const next = new Set(set);
										next.delete(key);
										return next;
									});
								}
							}}
							onMove={moveSlide}
							onRemove={removeSlide}
							onRetry={retry}
							onToggleCover={(url) =>
								setField('titleImage', fields.titleImage === url ? '' : url)
							}
						/>
					</section>

					<section className='flex flex-col gap-3'>
						<h3 className='text-xl'>Cover and icon</h3>
						<ImageSlot
							label='Cover'
							hint='Shown in the archive and in link previews.'
							fallbackNote={
								firstSlide
									? 'Using the first slide. Star a slide or upload another image to change it.'
									: 'Uses the first slide.'
							}
							fallbackUrl={firstSlide?.url}
							removeLabel='Use the first slide'
							shape='wide'
							value={fields.titleImage}
							disabled={submitting}
							onChange={(url) => setField('titleImage', url)}
							onBusyChange={(on) => setBusySlots((n) => n + (on ? 1 : -1))}
						/>
						<ImageSlot
							label='Browser tab icon'
							hint="Shown in the browser tab on this comic's page."
							fallbackNote='Optional. The normal Moggel icon is used if empty.'
							removeLabel='Remove'
							shape='icon'
							value={fields.faviconUrl}
							disabled={submitting}
							onChange={(url) => setField('faviconUrl', url)}
							onBusyChange={(on) => setBusySlots((n) => n + (on ? 1 : -1))}
						/>
					</section>
				</form>
			</Modal>

			{confirmDiscard && (
				<ConfirmModal
					heading='Discard changes?'
					message='What you changed in this comic has not been saved.'
					confirmLabel='Discard'
					cancelLabel='Keep editing'
					onCancel={() => setConfirmDiscard(false)}
					onConfirm={onClose}
				/>
			)}
		</>
	);
}
