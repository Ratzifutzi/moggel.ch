'use client';

import { ACCEPTED_IMAGE_TYPES } from '@/lib/media';
import { thumbUrl } from '@/lib/media';
import { useRef, useState } from 'react';
import { checkImageFile, uploadImage } from './upload';

type Props = {
	label: string;
	hint: string;
	/** URL of the chosen image, or '' to use the fallback. */
	value: string;
	/** Shown (with `fallbackNote`) while no image is chosen. */
	fallbackUrl?: string;
	fallbackNote: string;
	removeLabel: string;
	shape: 'wide' | 'icon';
	disabled: boolean;
	onChange: (url: string) => void;
	onBusyChange: (busy: boolean) => void;
};

const linkClass =
	'cursor-pointer underline disabled:cursor-not-allowed disabled:opacity-50';

/** A single optional image (cover, favicon) with upload and remove. */
export default function ImageSlot({
	label,
	hint,
	value,
	fallbackUrl,
	fallbackNote,
	removeLabel,
	shape,
	disabled,
	onChange,
	onBusyChange,
}: Props) {
	const fileInput = useRef<HTMLInputElement>(null);
	const [uploading, setUploading] = useState(false);
	const [error, setError] = useState<string | undefined>();

	const shown = value || fallbackUrl || '';

	const upload = async (file: File) => {
		const problem = checkImageFile(file);
		if (problem) return setError(problem);

		setError(undefined);
		setUploading(true);
		onBusyChange(true);
		try {
			onChange((await uploadImage(file)).url);
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Upload failed.');
		} finally {
			setUploading(false);
			onBusyChange(false);
		}
	};

	return (
		<div className='flex flex-row items-center gap-3'>
			<div
				className={`flex flex-none items-center justify-center overflow-hidden rounded-lg border-2 border-dotted bg-gray-50 ${
					shape === 'wide' ? 'h-16 w-28' : 'h-16 w-16'
				}`}
			>
				{shown ? (
					// eslint-disable-next-line @next/next/no-img-element
					<img
						src={thumbUrl(shown)}
						alt=''
						className={
							shape === 'wide'
								? 'h-full w-full object-cover'
								: 'h-8 w-8 object-contain'
						}
					/>
				) : (
					<span className='text-sm text-gray-400'>None</span>
				)}
			</div>

			<div className='flex min-w-0 flex-col'>
				<span>{label}</span>
				<span className='text-sm text-gray-500'>
					{uploading ? 'Uploading…' : value ? hint : fallbackNote}
				</span>
				<div className='flex flex-row flex-wrap gap-x-3 text-sm'>
					<button
						type='button'
						className={linkClass}
						disabled={disabled || uploading}
						onClick={() => fileInput.current?.click()}
					>
						{value ? 'Replace' : 'Upload image'}
					</button>
					{value && (
						<button
							type='button'
							className={linkClass}
							disabled={disabled || uploading}
							onClick={() => onChange('')}
						>
							{removeLabel}
						</button>
					)}
				</div>
				{error && (
					<span role='alert' className='text-sm text-red-600'>
						{error}
					</span>
				)}
			</div>

			<input
				ref={fileInput}
				type='file'
				accept={ACCEPTED_IMAGE_TYPES.join(',')}
				hidden
				onChange={(e) => {
					const file = e.target.files?.[0];
					e.target.value = '';
					if (file) void upload(file);
				}}
			/>
		</div>
	);
}
