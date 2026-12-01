'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Notice, parseError, Row } from './ui';

type FlagsResponse = {
	ok: boolean;
	availableFlags: string[];
	enabledFlags: string[];
};

// What each flag does while it is switched on.
const FLAG_INFO: Record<string, { name: string; description: string }> = {
	signup_allowed: {
		name: 'Sign-up',
		description: 'Visitors can create an account.',
	},
	maintenance: {
		name: 'Maintenance mode',
		description:
			'Only admins can use the site. Everyone else sees the maintenance page.',
	},
	page_applesauce: {
		name: 'Applesauce page',
		description: 'The Applesauce page is open to visitors.',
	},
	page_archive: {
		name: 'Archive page',
		description: 'The Archive page is open to visitors.',
	},
	page_about: {
		name: 'About page',
		description: 'The About page is open to visitors.',
	},
	page_deso: {
		name: 'DeSo page',
		description: 'The DeSo page is open to visitors.',
	},
	page_account: {
		name: 'Account page',
		description: 'The Account page is open to visitors.',
	},
};

export default function Flags() {
	const queryClient = useQueryClient();

	const { data, isLoading, isError } = useQuery<FlagsResponse>({
		queryKey: ['admin', 'flags'],
		queryFn: async () => {
			const res = await fetch('/api/admin/flags');
			if (!res.ok) throw new Error('Failed to load flags');
			return res.json();
		},
	});

	const toggleMutation = useMutation({
		mutationFn: async (flag: string) => {
			const res = await fetch('/api/admin/flags', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ flag }),
			});
			if (!res.ok) throw new Error(await parseError(res));
			return res.json() as Promise<FlagsResponse>;
		},
		onSuccess: (data) => {
			queryClient.setQueryData(['admin', 'flags'], data);
		},
	});

	if (isLoading) return <p>Loading...</p>;
	if (isError || !data) return <p>Failed to load flags.</p>;

	return (
		<div className='flex flex-col gap-4'>
			{toggleMutation.isError && (
				<Notice>{toggleMutation.error.message}</Notice>
			)}

			<ul className='flex flex-col gap-3'>
				{data.availableFlags.map((flag) => {
					const enabled = data.enabledFlags.includes(flag);
					const info = FLAG_INFO[flag];
					return (
						<Row key={flag}>
							<div className='flex min-w-0 flex-1 flex-col'>
								<span className='text-lg leading-tight'>
									{info?.name ?? flag}
								</span>
								{info && (
									<span className='text-sm text-gray-600'>
										{info.description}
									</span>
								)}
								<span className='font-mono text-xs text-gray-500'>{flag}</span>
							</div>

							<button
								type='button'
								role='switch'
								aria-checked={enabled}
								aria-label={info?.name ?? flag}
								disabled={toggleMutation.isPending}
								onClick={() => toggleMutation.mutate(flag)}
								className='flex flex-none cursor-pointer flex-row items-center gap-2 disabled:cursor-not-allowed disabled:opacity-50'
							>
								<span className='w-7 text-right text-sm text-gray-600'>
									{enabled ? 'On' : 'Off'}
								</span>
								<span
									className={`flex h-7 w-12 items-center rounded-full border-2 border-black px-0.5 transition-colors ${enabled ? 'bg-black' : 'bg-white'}`}
								>
									<span
										className={`h-5 w-5 rounded-full transition-transform ${enabled ? 'translate-x-5 bg-white' : 'bg-black'}`}
									/>
								</span>
							</button>
						</Row>
					);
				})}
			</ul>
		</div>
	);
}
