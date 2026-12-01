import NotFound from '@/components/pages/errors/not-found';
import GetUser from '@/helper/GetUser';
import Users from './Users';
import TabContent, { Tab } from './TabContent';
import Comics from './Comics';
import Flags from './Flags';

const TABS: Tab[] = [
	{
		hash: 'comics',
		title: 'Comics',
		component: <Comics />,
	},
	{
		hash: 'users',
		title: 'Users',
		component: <Users />,
	},
	{
		hash: 'flags',
		title: 'Flags',
		component: <Flags />,
	},
];

export default async function Admin() {
	const user = await GetUser();

	if (!user || !user.admin) {
		return <NotFound />;
	}

	return (
		<div className='pb-6'>
			<h1 className='mb-3 text-3xl'>Admin</h1>
			<TabContent tabs={TABS} />
		</div>
	);
}
