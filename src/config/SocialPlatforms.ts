/**
 * Platforms a comic can be posted on. Each comic links to any of them, at most
 * once each; a button under the comic leads to every linked one.
 *
 * Adding a platform: add it here, give it a name below and a logo in
 * components/pages/comic-view.tsx.
 */
export const SOCIAL_PLATFORMS = ['deso', 'riftn'] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export const PLATFORM_NAMES: Record<SocialPlatform, string> = {
	deso: 'DeSo',
	riftn: 'RiftN',
};
