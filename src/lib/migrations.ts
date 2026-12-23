import mongoose from 'mongoose';
import type { Logger } from 'winston';

/**
 * Comics used to have exactly two slides, stored as `slide1` and `slide2`.
 * They now have a `slides` list of any length. This gives the comics that are
 * still in the old shape their list; it is safe to run on every start.
 *
 * The old fields are left in place so the previous release can still show
 * these comics if it ever has to run against the same database again.
 */
export async function migrateLegacySlides(logger: Logger) {
	const comics = mongoose.connection.collection('comics');

	const result = await comics.updateMany({ slides: { $exists: false } }, [
		{
			$set: {
				slides: {
					$filter: {
						input: ['$slide1', '$slide2'],
						cond: { $ne: [{ $ifNull: ['$$this.url', ''] }, ''] },
					},
				},
			},
		},
	]);

	if (result.modifiedCount > 0) {
		logger.info(
			`Comics: converted ${result.modifiedCount} comic(s) to the new slide list.`,
		);
	}
}

/**
 * Comics used to link to DeSo only, stored as `desoLink` and `desoClicks`.
 * They now have a `socialLinks` list with one entry per platform. This gives
 * the comics that are still in the old shape their list; it is safe to run on
 * every start.
 *
 * The old fields are left in place so the previous release can still show
 * these comics if it ever has to run against the same database again.
 */
export async function migrateDesoLinks(logger: Logger) {
	const comics = mongoose.connection.collection('comics');

	const result = await comics.updateMany({ socialLinks: { $exists: false } }, [
		{
			$set: {
				socialLinks: {
					$cond: {
						if: {
							$and: [
								{ $eq: [{ $type: '$desoLink' }, 'string'] },
								{ $ne: ['$desoLink', ''] },
							],
						},
						then: [
							{
								platform: 'deso',
								url: '$desoLink',
								clicks: { $ifNull: ['$desoClicks', 0] },
							},
						],
						else: [],
					},
				},
			},
		},
	]);

	if (result.modifiedCount > 0) {
		logger.info(
			`Comics: converted ${result.modifiedCount} comic(s) to the new social link list.`,
		);
	}
}
