'use client';

import Button from '@/components/base/button';
import Pagination from '@/components/base/pagination';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import UserFormModal, { type UserFormValues } from './UserFormModal';
import ConfirmModal from './ConfirmModal';
import { PlusIcon } from './icons';
import { Chip, Notice, parseError, Row } from './ui';

type UserRow = {
	_id: string;
	username: string;
	locked: boolean;
	admin: boolean;
};

type UsersResponse = {
	ok: boolean;
	page: number;
	pageSize: number;
	total: number;
	totalPages: number;
	users: UserRow[];
};

type ModalState = { mode: 'create' } | { mode: 'edit'; user: UserRow } | null;

export default function Users() {
	const [page, setPage] = useState(1);
	const [modal, setModal] = useState<ModalState>(null);
	const [modalError, setModalError] = useState<string | undefined>();
	const [pendingDelete, setPendingDelete] = useState<UserRow | null>(null);

	const queryClient = useQueryClient();

	const { data, isLoading, isError } = useQuery<UsersResponse>({
		queryKey: ['admin', 'users', page],
		queryFn: async () => {
			const res = await fetch(`/api/admin/users?page=${page}`);
			if (!res.ok) throw new Error('Failed to load users');
			return res.json();
		},
		placeholderData: (prev) => prev,
	});

	const invalidate = () =>
		queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });

	const createMutation = useMutation({
		mutationFn: async (values: UserFormValues) => {
			const res = await fetch('/api/admin/users', {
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
			values: Partial<UserFormValues>;
		}) => {
			const res = await fetch(`/api/admin/users/${id}`, {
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
			const res = await fetch(`/api/admin/users/${id}`, { method: 'DELETE' });
			if (!res.ok) throw new Error(await parseError(res));
			return res.json();
		},
		onSuccess: () => invalidate(),
	});

	if (isLoading) return <p>Loading...</p>;
	if (isError || !data) return <p>Failed to load users.</p>;

	const totalPages = data.totalPages;

	const handleSubmit = (values: UserFormValues) => {
		setModalError(undefined);
		if (modal?.mode === 'create') {
			createMutation.mutate(values);
		} else if (modal?.mode === 'edit') {
			const payload: Partial<UserFormValues> = {
				username: values.username,
				admin: values.admin,
				locked: values.locked,
			};
			if (values.password) payload.password = values.password;
			updateMutation.mutate({ id: modal.user._id, values: payload });
		}
	};

	const submitting = createMutation.isPending || updateMutation.isPending;

	return (
		<div className='flex flex-col gap-4'>
			<div className='flex flex-row items-center justify-between gap-3'>
				<span className='text-gray-600'>
					{data.total} {data.total === 1 ? 'user' : 'users'}
				</span>
				<Button
					variant='primary'
					onClick={() => {
						setModalError(undefined);
						setModal({ mode: 'create' });
					}}
				>
					<PlusIcon />
					New user
				</Button>
			</div>

			{deleteMutation.isError && (
				<Notice>{deleteMutation.error.message}</Notice>
			)}

			<ul className='flex flex-col gap-3'>
				{data.users.map((u) => (
					<Row key={u._id}>
						<div className='flex min-w-0 flex-1 flex-row flex-wrap items-center gap-2'>
							<span className='truncate text-lg'>@{u.username}</span>
							{u.admin && <Chip tone='dark'>Admin</Chip>}
							{u.locked && <Chip tone='bad'>Locked</Chip>}
						</div>
						<div className='flex flex-none flex-row gap-2'>
							<Button
								onClick={() => {
									setModalError(undefined);
									setModal({ mode: 'edit', user: u });
								}}
							>
								Edit
							</Button>
							<Button
								variant='danger'
								onClick={() => setPendingDelete(u)}
								disabled={deleteMutation.isPending}
							>
								Delete
							</Button>
						</div>
					</Row>
				))}
			</ul>

			<Pagination
				currentPage={data.page}
				totalPages={totalPages}
				onPageChange={setPage}
				className='flex flex-row items-center justify-center gap-3'
			/>

			{modal && (
				<UserFormModal
					title={modal.mode === 'create' ? 'New user' : 'Edit user'}
					initial={modal.mode === 'edit' ? modal.user : undefined}
					passwordRequired={modal.mode === 'create'}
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
					heading='Delete user'
					message={`Delete user "${pendingDelete.username}"? This cannot be undone.`}
					confirmLabel='Delete'
					onCancel={() => setPendingDelete(null)}
					onConfirm={() => {
						deleteMutation.mutate(pendingDelete._id);
						setPendingDelete(null);
					}}
				/>
			)}
		</div>
	);
}
