'use client';

import Button from '@/components/base/button';
import { Modal } from './ui';

type Props = {
	heading: string;
	message: string;
	confirmLabel: string;
	cancelLabel?: string;
	onConfirm: () => void;
	onCancel: () => void;
};

export default function ConfirmModal({
	heading,
	message,
	confirmLabel,
	cancelLabel = 'Cancel',
	onConfirm,
	onCancel,
}: Props) {
	return (
		<Modal
			heading={heading}
			role='alertdialog'
			onClose={onCancel}
			footer={
				<>
					<Button type='button' onClick={onCancel}>
						{cancelLabel}
					</Button>
					<Button type='button' variant='danger' onClick={onConfirm}>
						{confirmLabel}
					</Button>
				</>
			}
		>
			<p>{message}</p>
		</Modal>
	);
}
