type IconProps = { className?: string };

function Icon({
	className = 'h-4 w-4',
	children,
}: React.PropsWithChildren<IconProps>) {
	return (
		<svg
			viewBox='0 0 24 24'
			className={`flex-none ${className}`}
			fill='none'
			stroke='currentColor'
			strokeWidth='2.2'
			strokeLinecap='round'
			strokeLinejoin='round'
			aria-hidden
		>
			{children}
		</svg>
	);
}

export const ArrowLeftIcon = (p: IconProps) => (
	<Icon {...p}>
		<path d='M19 12H5M11 6l-6 6 6 6' />
	</Icon>
);

export const ArrowRightIcon = (p: IconProps) => (
	<Icon {...p}>
		<path d='M5 12h14M13 6l6 6-6 6' />
	</Icon>
);

export const CloseIcon = (p: IconProps) => (
	<Icon {...p}>
		<path d='M6 6l12 12M18 6L6 18' />
	</Icon>
);

export const UploadIcon = (p: IconProps) => (
	<Icon {...p}>
		<path d='M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3' />
	</Icon>
);

export const PlusIcon = (p: IconProps) => (
	<Icon {...p}>
		<path d='M12 5v14M5 12h14' />
	</Icon>
);

export const StarIcon = ({
	filled,
	...p
}: IconProps & { filled?: boolean }) => (
	<Icon {...p}>
		<path
			d='M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z'
			fill={filled ? 'currentColor' : 'none'}
		/>
	</Icon>
);
