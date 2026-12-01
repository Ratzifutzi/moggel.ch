import { model, models, Schema, type Model } from 'mongoose';

export interface ISlide {
	url: string;
	alt: string;
	/** Pixel size of the image. Missing on slides that are not hosted here. */
	width?: number;
	height?: number;
}

export interface IViewEntry {
	utm: string;
	session: string;
	at: Date;
}

export interface IComic {
	title: string;
	description: string;
	desoLink: string;
	faviconUrl: string;
	permalink: string;
	titleImage: string;
	slides: ISlide[];
	meta: string;
	views: IViewEntry[];
	desoClicks: number;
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
		desoLink: { type: String, required: true },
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
		desoClicks: { type: Number, default: 0 },
	},
	{ timestamps: true },
);

const Comic: Model<IComic> =
	(models.Comic as Model<IComic>) || model<IComic>('Comic', ComicSchema);

export default Comic;
