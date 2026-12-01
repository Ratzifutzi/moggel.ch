type Variant = 'default' | 'primary' | 'danger';

const VARIANTS: Record<Variant, string> = {
	default: 'border-dotted bg-white text-black md:hover:bg-gray-100',
	primary: 'border-solid border-black bg-black text-white md:hover:bg-gray-800',
	danger:
		'border-dotted border-red-600 bg-white text-red-600 md:hover:bg-red-50',
};

export default function Button({
	children,
	onClick,
	disabled,
	type,
	variant = 'default',
	className = '',
	...rest
}: React.PropsWithChildren<{
	onClick?: () => void;
	disabled?: boolean;
	type?: 'submit' | 'reset' | 'button' | undefined;
	variant?: Variant;
	className?: string;
	title?: string;
	/** Id of the form this button submits, when it sits outside of it. */
	form?: string;
	'aria-label'?: string;
	'aria-pressed'?: boolean;
}>) {
	return (
		<button
			type={type}
			disabled={disabled}
			className={`flex cursor-pointer flex-row items-center gap-2 rounded-lg border-2 px-4 py-2 pt-1.5 pb-1.5 transition-all disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
			onClick={onClick}
			{...rest}
		>
			{children}
		</button>
	);
}
