'use client';

import { useSyncExternalStore, type ReactNode } from 'react';

export type Tab = {
	hash: string;
	title: string;
	component: ReactNode;
};

function subscribeToHash(onChange: () => void) {
	window.addEventListener('hashchange', onChange);
	window.addEventListener('popstate', onChange);
	return () => {
		window.removeEventListener('hashchange', onChange);
		window.removeEventListener('popstate', onChange);
	};
}

export default function TabContent({ tabs }: { tabs: Tab[] }) {
	// The open tab lives in the URL (#comics, #users, ...) so it survives a
	// reload and can be linked to.
	const hash = useSyncExternalStore(
		subscribeToHash,
		() => window.location.hash.replace('#', ''),
		() => '',
	);

	const activeTab = tabs.find((tab) => tab.hash === hash) ?? tabs[0];

	return (
		<>
			<nav
				aria-label='Admin sections'
				className='mb-5 flex flex-row flex-wrap gap-2 border-b-2 border-dotted pb-3'
			>
				{tabs.map((tab) => {
					const active = tab === activeTab;
					return (
						<a
							key={tab.hash}
							href={`#${tab.hash}`}
							aria-current={active ? 'page' : undefined}
							className={`rounded-lg border-2 px-4 py-1.5 ${
								active
									? 'border-black bg-black text-white'
									: 'border-dotted bg-white text-black md:hover:bg-gray-100'
							}`}
						>
							{tab.title}
						</a>
					);
				})}
			</nav>

			{activeTab?.component}
		</>
	);
}
