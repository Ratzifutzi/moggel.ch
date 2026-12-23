import { model, models, Schema, type Model } from 'mongoose';
import {
	SOCIAL_PLATFORMS,
	type SocialPlatform,
} from '@/config/SocialPlatforms';

export interface ISlide {
	url: string;
	alt: string;
	/** Pixel size of the image. Missing on slides that are not hosted here. */
	width?: number;
	height?: number;
}

export interface ISocialLink {
	platform: SocialPlatform;
	url: string;
	/** How often the button to this link was used. */
	clicks: number;
}

export interface IViewEntry {
	utm: string;
	session: string;
	at: Date;
}

export interface IComic {
	title: string;
	description: string;
	socialLinks: ISocialLink[];
	faviconUrl: string;
	permalink: string;
	titleImage: string;
	slides: ISlide[];
	meta: string;
	views: IViewEntry[];
	createdAt: Date;
	updatedAt: Date;
}

const SlideSchema = new Schema<ISlide>(
	{
		url: { type: String, required: true },
		alt: { type: String, required: true },
		width: { type: Number },
		height: { type: Number },
	},
	{ _id: false },
);

const SocialLinkSchema = new Schema<ISocialLink>(
	{
		platform: { type: String, required: true, enum: SOCIAL_PLATFORMS },
		url: { type: String, required: true },
		clicks: { type: Number, default: 0 },
	},
	{ _id: false },
);

const ViewEntrySchema = new Schema<IViewEntry>(
	{
		utm: { type: String, default: '' },
		session: { type: String, required: true, index: true },
		at: { type: Date, default: Date.now },
	},
	{ _id: false },
);

const ComicSchema = new Schema<IComic>(
	{
		title: { type: String, required: true },
		description: { type: String, required: true },
		// Comics from before this list stored a single `desoLink` and
		// `desoClicks`; those get their list at startup (see lib/migrations.ts).
		socialLinks: {
			type: [SocialLinkSchema],
			default: [],
			validate: {
				validator: (links: ISocialLink[]) =>
					new Set(links.map((l) => l.platform)).size === links.length,
				message: 'A comic can link to each platform only once.',
			},
		},
		faviconUrl: { type: String, default: '' },
		permalink: {
			type: String,
			required: true,
			unique: true,
			index: true,
		},
		titleImage: { type: String, default: '' },
		// Comics created before slides became a list stored `slide1`/`slide2`;
		// those get their list at startup (see lib/migrations.ts).
		slides: {
			type: [SlideSchema],
			default: [],
			validate: {
				validator: (slides: ISlide[]) => slides.length > 0,
				message: 'A comic needs at least one slide.',
			},
		},
		meta: { type: String, default: '' },
		views: { type: [ViewEntrySchema], default: [] },
	},
	{ timestamps: true },
);

const Comic: Model<IComic> =
	(models.Comic as Model<IComic>) || model<IComic>('Comic', ComicSchema);

export default Comic;
