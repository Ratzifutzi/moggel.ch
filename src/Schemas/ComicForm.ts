import z from 'zod';

const slideSchema = z.object({
	url: z.string().min(1, 'Required'),
	alt: z.string().trim().min(1, 'Required').max(2000),
});

const fields = {
	title: z.string().trim().min(1, 'Required').max(200),
	description: z.string().trim().min(1, 'Required'),
	desoLink: z.string().url('Must be a valid URL'),
	permalink: z
		.string()
		.min(1, 'Required')
		.max(200)
		.regex(/^[a-z0-9-]+$/, 'Only lowercase letters, numbers and dashes'),
	// Image fields hold URLs of uploaded images. Whether a URL is acceptable
	// (uploaded here, or already on the comic) is checked by the API.
	faviconUrl: z.string(),
	titleImage: z.string(),
	slides: z.array(slideSchema).min(1, 'Add at least one slide'),
	meta: z.string(),
};

export const comicCreateSchema = z.object({
	...fields,
	faviconUrl: fields.faviconUrl.default(''),
	titleImage: fields.titleImage.default(''),
	meta: fields.meta.default(''),
});

// No defaults here: a field left out of an update must stay untouched.
export const comicUpdateSchema = z.object(fields).partial();

export type ComicCreateValues = z.infer<typeof comicCreateSchema>;
export type ComicUpdateValues = z.infer<typeof comicUpdateSchema>;
