'use client';

import Button from '@/components/base/button';
import Pagination from '@/components/base/pagination';
import { PLATFORM_NAMES, type SocialPlatform } from '@/config/SocialPlatforms';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import ComicEditor, { type ComicFormValues } from './ComicEditor';
import ConfirmModal from './ConfirmModal';
import { PlusIcon } from './icons';
import { Chip, Notice, parseError, Row } from './ui';

type ComicRow = {
	_id: string;
	title: string;
	permalink: string;
	socialLinks: { platform: SocialPlatform; url: string; clicks: number }[];
	viewCount: number;
	slideCount: number;
	coverUrl: string;
	externalImages: number;
	createdAt: string;
};

type ExternalComic = { _id: string; title: string };

type ComicsResponse = {
	ok: boolean;
	page: number;
	pageSize: number;
	total: number;
	totalPages: number;
	comics: ComicRow[];
	externalComics: ExternalComic[];
};

type ComicFull = ComicFormValues & { _id: string };

type ModalState =
	{ mode: 'create' } | { mode: 'edit'; comic: ComicFull } | null;

type ImportState = {
	running: boolean;
	done: number;
	total: number;
	current: string;
	imported: number;
	problems: string[];
};

const plural = (n: number, one: string, many = `${one}s`) =>
	`${n} ${n === 1 ? one : many}`;

const formatDate = (iso: string) =>
	new Date(iso).toLocaleDateString('en-GB', {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
	});

export default function Comics() {
	const [page, setPage] = useState(1);
	const [modal, setModal] = useState<ModalState>(null);
	const [modalError, setModalError] = useState<string | undefined>();
	const [loadingEditId, setLoadingEditId] = useState<string | undefined>();
	const [actionError, setActionError] = useState<string | undefined>();
	const [pendingDelete, setPendingDelete] = useState<ComicRow | null>(null);
	const [importState, setImportState] = useState<ImportState | null>(null);

	const queryClient = useQueryClient();

	const { data, isLoading, isError } = useQuery<ComicsResponse>({
		queryKey: ['admin', 'comics', page],
		queryFn: async () => {
			const res = await fetch(`/api/admin/comics?page=${page}`);
			if (!res.ok) throw new Error('Failed to load comics');
			return res.json();
		},
		placeholderData: (prev) => prev,
	});

	const invalidate = () =>
		queryClient.invalidateQueries({ queryKey: ['admin', 'comics'] });

	const createMutation = useMutation({
		mutationFn: async (values: ComicFormValues) => {
			const res = await fetch('/api/admin/comics', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(values),
			});
			if (!res.ok) throw new Error(await parseError(res));
			return res.json();
		},
		onSuccess: () => {
			setModal(null);
			setModalError(undefined);
			setPage(1);
			invalidate();
		},
		onError: (err: Error) => setModalError(err.message),
	});

	const updateMutation = useMutation({
		mutationFn: async ({
			id,
			values,
		}: {
			id: string;
			values: ComicFormValues;
		}) => {
			const res = await fetch(`/api/admin/comics/${id}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(values),
			});
			if (!res.ok) throw new Error(await parseError(res));
			return res.json();
		},
		onSuccess: () => {
			setModal(null);
			setModalError(undefined);
			invalidate();
		},
		onError: (err: Error) => setModalError(err.message),
	});

	const deleteMutation = useMutation({
		mutationFn: async (id: string) => {
			const res = await fetch(`/api/admin/comics/${id}`, { method: 'DELETE' });
			if (!res.ok) throw new Error(await parseError(res));
			return res.json();
		},
		onSuccess: () => invalidate(),
		onError: (err: Error) => setActionError(err.message),
	});

	const openEdit = async (id: string) => {
		setLoadingEditId(id);
		setActionError(undefined);
		try {
			const res = await fetch(`/api/admin/comics/${id}`);
			if (!res.ok) throw new Error(await parseError(res));
			const body = await res.json();
			setModalError(undefined);
			setModal({ mode: 'edit', comic: body.comic });
		} catch (err) {
			setActionError(
				err instanceof Error ? err.message : 'Failed to load comic',
			);
		} finally {
			setLoadingEditId(undefined);
		}
	};

	// Copies the images of older comics from other websites into our storage,
	// one comic at a time so the progress is visible.
	const importExternalImages = async (comics: ExternalComic[]) => {
		const state: ImportState = {
			running: true,
			done: 0,
			total: comics.length,
			current: '',
			imported: 0,
			problems: [],
		};

		for (const comic of comics) {
			state.current = comic.title;
			setImportState({ ...state });
			try {
				const res = await fetch(
					`/api/admin/comics/${comic._id}/import-images`,
					{ method: 'POST' },
				);
				if (!res.ok) throw new Error(await parseError(res));
				const body: {
					imported: number;
					failed: { what: string; error: string }[];
				} = await res.json();
				state.imported += body.imported;
				for (const f of body.failed) {
					state.problems.push(`${comic.title} – ${f.what}: ${f.error}`);
				}
			} catch (err) {
				state.problems.push(
					`${comic.title}: ${err instanceof Error ? err.message : 'Import failed.'}`,
				);
			}
			state.done++;
		}

		state.running = false;
		setImportState({ ...state });
		invalidate();
	};

	if (isLoading) return <p>Loading...</p>;
	if (isError || !data) return <p>Failed to load comics.</p>;

	const handleSubmit = (values: ComicFormValues) => {
		setModalError(undefined);
		if (modal?.mode === 'create') {
			createMutation.mutate(values);
		} else if (modal?.mode === 'edit') {
			updateMutation.mutate({ id: modal.comic._id, values });
		}
	};

	const submitting = createMutation.isPending || updateMutation.isPending;
	const external = data.externalComics;

	return (
		<div className='flex flex-col gap-4'>
			<div className='flex flex-row items-center justify-between gap-3'>
				<span className='text-gray-600'>{plural(data.total, 'comic')}</span>
				<Button
					variant='primary'
					onClick={() => {
						setModalError(undefined);
						setModal({ mode: 'create' });
					}}
				>
					<PlusIcon />
					New comic
				</Button>
			</div>

			{actionError && <Notice>{actionError}</Notice>}

			{importState?.running ? (
				<Notice tone='warn'>
					<p>
						Copying images: comic {importState.done + 1} of {importState.total}{' '}
						({importState.current})
					</p>
					<div className='mt-2 h-1.5 overflow-hidden rounded-full bg-amber-200'>
						<div
							className='h-full bg-amber-600 transition-[width]'
							style={{
								width: `${(importState.done / importState.total) * 100}%`,
							}}
						/>
					</div>
				</Notice>
			) : (
				<>
					{importState && (
						<Notice tone={importState.problems.length > 0 ? 'bad' : 'good'}>
							<p>
								Copied {plural(importState.imported, 'image')} to Moggel.
								{importState.problems.length > 0 &&
									` ${plural(importState.problems.length, 'image')} could not be copied and still load from the other website:`}
							</p>
							{importState.problems.length > 0 && (
								<ul className='mt-1 list-disc pl-5 text-sm'>
									{importState.problems.map((problem, i) => (
										<li key={i}>{problem}</li>
									))}
								</ul>
							)}
						</Notice>
					)}

					{external.length > 0 && (
						<Notice tone='warn'>
							<div className='flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between'>
								<p>
									{plural(external.length, 'comic')} still{' '}
									{external.length === 1 ? 'loads' : 'load'} images from another
									website. Copy them over one comic at a time with its
									&quot;Copy images&quot; button, or all at once.
								</p>
								<Button
									onClick={() => importExternalImages(external)}
									className='flex-none self-start whitespace-nowrap sm:self-auto'
									title='Copy the images of every comic listed here as external.'
								>
									{external.length === 1 ? 'Copy images' : 'Copy all'}
								</Button>
							</div>
						</Notice>
					)}
				</>
			)}

			{data.comics.length === 0 ? (
				<p className='rounded-xl border-2 border-dotted p-6 text-center text-gray-600'>
					No comics yet. Add the first one with &quot;New comic&quot;.
				</p>
			) : (
				<ul className='flex flex-col gap-3'>
					{data.comics.map((c) => (
						<Row key={c._id}>
							<div className='aspect-[16/10] w-full flex-none overflow-hidden rounded-lg border border-gray-200 bg-gray-50 sm:w-32'>
								{c.coverUrl && (
									// eslint-disable-next-line @next/next/no-img-element
									<img
										src={c.coverUrl}
										alt=''
										loading='lazy'
										className='h-full w-full object-cover'
									/>
								)}
							</div>

							<div className='flex min-w-0 flex-1 flex-col gap-1'>
								<span className='truncate text-lg leading-tight'>
									{c.title}
								</span>
								<a
									href={`/comic/${c.permalink}`}
									target='_blank'
									rel='noopener'
									className='truncate font-mono text-sm text-gray-600 underline'
								>
									/comic/{c.permalink}
								</a>
								<div className='flex flex-row flex-wrap gap-1'>
									<Chip>{plural(c.slideCount, 'slide')}</Chip>
									<Chip>{plural(c.viewCount, 'view')}</Chip>
									{c.socialLinks.map((l) => (
										<Chip key={l.platform}>
											{plural(l.clicks, `${PLATFORM_NAMES[l.platform]} click`)}
										</Chip>
									))}
									<Chip>{formatDate(c.createdAt)}</Chip>
									{c.externalImages > 0 && (
										<Chip
											tone='warn'
											title='Some images of this comic are still loaded from another website.'
										>
											{plural(c.externalImages, 'external image')}
										</Chip>
									)}
								</div>
							</div>

							<div className='flex flex-none flex-row flex-wrap gap-2 sm:flex-col'>
								<Button
									onClick={() => openEdit(c._id)}
									disabled={loadingEditId === c._id}
									className='justify-center'
								>
									{loadingEditId === c._id ? 'Opening…' : 'Edit'}
								</Button>
								{c.externalImages > 0 && (
									<Button
										onClick={() => importExternalImages([c])}
										disabled={importState?.running}
										title='Copy the images of this comic from the other website to Moggel.'
										className='justify-center whitespace-nowrap'
									>
										Copy images
									</Button>
								)}
								<Button
									variant='danger'
									onClick={() => setPendingDelete(c)}
									disabled={deleteMutation.isPending}
									className='justify-center'
								>
									Delete
								</Button>
							</div>
						</Row>
					))}
				</ul>
			)}

			<Pagination
				currentPage={data.page}
				totalPages={data.totalPages}
				onPageChange={setPage}
				className='flex flex-row items-center justify-center gap-3'
			/>

			{modal && (
				<ComicEditor
					heading={modal.mode === 'create' ? 'New comic' : 'Edit comic'}
					initial={modal.mode === 'edit' ? modal.comic : undefined}
					submitting={submitting}
					error={modalError}
					onClose={() => {
						setModal(null);
						setModalError(undefined);
					}}
					onSubmit={handleSubmit}
				/>
			)}

			{pendingDelete && (
				<ConfirmModal
					heading='Delete comic'
					message={`Delete "${pendingDelete.title}" and its images? This cannot be undone.`}
					confirmLabel='Delete'
					onCancel={() => setPendingDelete(null)}
					onConfirm={() => {
						setActionError(undefined);
						deleteMutation.mutate(pendingDelete._id);
						setPendingDelete(null);
					}}
				/>
			)}
		</div>
	);
}
