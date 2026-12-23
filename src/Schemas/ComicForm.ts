import z from 'zod';
import { SOCIAL_PLATFORMS } from '@/config/SocialPlatforms';

const slideSchema = z.object({
	url: z.string().min(1, 'Required'),
	alt: z.string().trim().min(1, 'Required').max(2000),
});

const socialLinkSchema = z.object({
	platform: z.enum(SOCIAL_PLATFORMS),
	url: z.url({
		protocol: /^https?$/,
		error: 'Must be a valid link starting with https://',
	}),
});

const fields = {
	title: z.string().trim().min(1, 'Required').max(200),
	description: z.string().trim().min(1, 'Required'),
	// Clicks are counted by the site; a form never sets them.
	socialLinks: z
		.array(socialLinkSchema)
		.refine(
			(links) => new Set(links.map((l) => l.platform)).size === links.length,
			'Each platform can only be linked once',
		),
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
	socialLinks: fields.socialLinks.default([]),
	faviconUrl: fields.faviconUrl.default(''),
	titleImage: fields.titleImage.default(''),
	meta: fields.meta.default(''),
});

// No defaults here: a field left out of an update must stay untouched.
export const comicUpdateSchema = z.object(fields).partial();

export type ComicCreateValues = z.infer<typeof comicCreateSchema>;
export type ComicUpdateValues = z.infer<typeof comicUpdateSchema>;
