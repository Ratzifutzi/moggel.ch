import { model, models, Schema, type Model } from 'mongoose';

/** An uploaded image, stored in the database and served from /media. */
export interface IMediaImage {
	data: Buffer;
	/** Small WebP preview used in lists and thumbnails. */
	thumb: Buffer;
	contentType: string;
	ext: string;
	size: number;
	width: number;
	height: number;
	/** SHA-256 of `data`, used as the ETag. */
	hash: string;
	originalName: string;
	uploadedBy: string;
	createdAt: Date;
	updatedAt: Date;
}

const MediaImageSchema = new Schema<IMediaImage>(
	{
		data: { type: Buffer, required: true },
		thumb: { type: Buffer, required: true },
		contentType: { type: String, required: true },
		ext: { type: String, required: true },
		size: { type: Number, required: true },
		width: { type: Number, required: true },
		height: { type: Number, required: true },
		hash: { type: String, required: true },
		originalName: { type: String, default: '' },
		uploadedBy: { type: String, default: '' },
	},
	{ timestamps: true },
);

const MediaImage: Model<IMediaImage> =
	(models.MediaImage as Model<IMediaImage>) ||
	model<IMediaImage>('MediaImage', MediaImageSchema);

export default MediaImage;
