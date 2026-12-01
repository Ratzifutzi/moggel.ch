'use client';

import Button from '@/components/base/button';
import { useState } from 'react';
import { Field, inputClass, Modal, Notice } from './ui';

export type UserFormValues = {
	username: string;
	password: string;
	admin: boolean;
	locked: boolean;
};

type Props = {
	title: string;
	initial?: Partial<UserFormValues>;
	passwordRequired: boolean;
	submitting: boolean;
	error?: string;
	onClose: () => void;
	onSubmit: (values: UserFormValues) => void;
};

const FORM_ID = 'user-form';

export default function UserFormModal({
	title,
	initial,
	passwordRequired,
	submitting,
	error,
	onClose,
	onSubmit,
}: Props) {
	const [values, setValues] = useState<UserFormValues>({
		username: initial?.username ?? '',
		password: '',
		admin: initial?.admin ?? false,
		locked: initial?.locked ?? false,
	});

	return (
		<Modal
			heading={title}
			onClose={onClose}
			footer={
				<>
					<Button type='button' onClick={onClose} disabled={submitting}>
						Cancel
					</Button>
					<Button
						type='submit'
						form={FORM_ID}
						variant='primary'
						disabled={submitting}
					>
						{submitting ? 'Saving…' : 'Save'}
					</Button>
				</>
			}
		>
			<form
				id={FORM_ID}
				onSubmit={(e) => {
					e.preventDefault();
					onSubmit(values);
				}}
				className='flex flex-col gap-3'
			>
				{error && <Notice>{error}</Notice>}

				<Field label='Username' htmlFor='username' required>
					<input
						id='username'
						type='text'
						value={values.username}
						onChange={(e) =>
							setValues((v) => ({ ...v, username: e.target.value }))
						}
						className={inputClass}
						disabled={submitting}
						required
					/>
				</Field>

				<Field
					label='Password'
					htmlFor='password'
					required={passwordRequired}
					hint={
						passwordRequired
							? 'At least 8 characters.'
							: 'Leave empty to keep the current password.'
					}
				>
					<input
						id='password'
						type='password'
						value={values.password}
						onChange={(e) =>
							setValues((v) => ({ ...v, password: e.target.value }))
						}
						className={`${inputClass} font-mono`}
						disabled={submitting}
						required={passwordRequired}
						minLength={passwordRequired ? 8 : undefined}
					/>
				</Field>

				<label className='flex flex-row items-center gap-2'>
					<input
						type='checkbox'
						checked={values.admin}
						onChange={(e) =>
							setValues((v) => ({ ...v, admin: e.target.checked }))
						}
						disabled={submitting}
						className='h-4 w-4 accent-black'
					/>
					Admin
				</label>

				<label className='flex flex-row items-center gap-2'>
					<input
						type='checkbox'
						checked={values.locked}
						onChange={(e) =>
							setValues((v) => ({ ...v, locked: e.target.checked }))
						}
						disabled={submitting}
						className='h-4 w-4 accent-black'
					/>
					Locked
				</label>
			</form>
		</Modal>
	);
}
