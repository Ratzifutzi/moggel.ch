'use client';

import RequiredIndicator from '@/components/form/RequiredIndicator';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { CloseIcon } from './icons';

export const inputClass =
	'w-full rounded-lg border-2 border-gray-300 bg-white px-3 py-2 placeholder:text-gray-400 focus:border-black focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-red-500';

export async function parseError(res: Response): Promise<string> {
	const body = await res.json().catch(() => null);
	return body?.error ?? 'Request failed';
}

export function Field({
	label,
	htmlFor,
	required,
	hint,
	error,
	children,
}: {
	label: string;
	htmlFor: string;
	required?: boolean;
	hint?: ReactNode;
	error?: string;
	children: ReactNode;
}) {
	return (
		<div className='flex flex-col gap-1'>
			<label htmlFor={htmlFor}>
				{label} {required && <RequiredIndicator />}
			</label>
			{children}
			{error ? (
				<span role='alert' className='text-sm text-red-600'>
					{error}
				</span>
			) : (
				hint && <span className='text-sm text-gray-500'>{hint}</span>
			)}
		</div>
	);
}

const CHIP_TONES = {
	plain: 'border-dotted border-gray-400 text-gray-700',
	dark: 'border-black bg-black text-white',
	warn: 'border-amber-500 bg-amber-50 text-amber-800',
	bad: 'border-red-500 bg-red-50 text-red-700',
};

export function Chip({
	tone = 'plain',
	title,
	children,
}: {
	tone?: keyof typeof CHIP_TONES;
	title?: string;
	children: ReactNode;
}) {
	return (
		<span
			title={title}
			className={`inline-flex items-center gap-1 rounded-full border px-2 text-sm whitespace-nowrap ${CHIP_TONES[tone]}`}
		>
			{children}
		</span>
	);
}

const NOTICE_TONES = {
	bad: 'border-red-500 bg-red-50 text-red-700',
	warn: 'border-amber-500 bg-amber-50 text-amber-900',
	good: 'border-green-600 bg-green-50 text-green-800',
};

export function Notice({
	tone = 'bad',
	children,
}: {
	tone?: keyof typeof NOTICE_TONES;
	children: ReactNode;
}) {
	return (
		<div
			role={tone === 'bad' ? 'alert' : 'status'}
			className={`rounded-lg border-2 border-dotted px-3 py-2 ${NOTICE_TONES[tone]}`}
		>
			{children}
		</div>
	);
}

/** One row of the lists on the admin tabs. */
export function Row({ children }: { children: ReactNode }) {
	return (
		<li className='flex flex-col gap-3 rounded-xl border-2 border-dotted bg-white p-3 text-black sm:flex-row sm:items-center'>
			{children}
		</li>
	);
}

// Only the modal opened last reacts to Escape (e.g. a confirmation on top of
// the comic editor).
const openModals: symbol[] = [];

const MODAL_SIZES = {
	sm: 'sm:max-w-md',
	lg: 'sm:max-w-3xl',
};

export function Modal({
	heading,
	size = 'sm',
	role = 'dialog',
	onClose,
	footer,
	children,
}: {
	heading: string;
	size?: keyof typeof MODAL_SIZES;
	role?: 'dialog' | 'alertdialog';
	onClose: () => void;
	footer?: ReactNode;
	children: ReactNode;
}) {
	const headingId = useId();
	const panelRef = useRef<HTMLDivElement>(null);
	const onCloseRef = useRef(onClose);

	useEffect(() => {
		onCloseRef.current = onClose;
	});

	// Move focus into the dialog so Tab reaches its controls first.
	useEffect(() => {
		panelRef.current?.focus();
	}, []);

	useEffect(() => {
		const id = Symbol();
		openModals.push(id);
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && openModals.at(-1) === id) onCloseRef.current();
		};
		window.addEventListener('keydown', onKey);
		return () => {
			window.removeEventListener('keydown', onKey);
			openModals.splice(openModals.indexOf(id), 1);
		};
	}, []);

	return (
		<div
			className='fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4'
			onMouseDown={(e) => {
				if (e.target === e.currentTarget) onClose();
			}}
		>
			<div
				ref={panelRef}
				role={role}
				aria-modal='true'
				aria-labelledby={headingId}
				tabIndex={-1}
				className={`animate-pop-in flex max-h-[92svh] w-full flex-col rounded-t-2xl border-2 border-dotted bg-white text-black outline-none motion-reduce:animate-none sm:rounded-2xl ${MODAL_SIZES[size]}`}
			>
				<header className='flex flex-row items-center justify-between gap-3 border-b-2 border-dotted px-5 py-3'>
					<h2 id={headingId} className='text-2xl'>
						{heading}
					</h2>
					<button
						type='button'
						onClick={onClose}
						aria-label='Close'
						className='flex h-8 w-8 cursor-pointer items-center justify-center rounded-full md:hover:bg-gray-100'
					>
						<CloseIcon className='h-5 w-5' />
					</button>
				</header>

				<div className='min-h-0 flex-1 overflow-y-auto px-5 py-4'>
					{children}
				</div>

				{footer && (
					<footer className='flex flex-row flex-wrap items-center justify-end gap-2 border-t-2 border-dotted px-5 py-3'>
						{footer}
					</footer>
				)}
			</div>
		</div>
	);
}
