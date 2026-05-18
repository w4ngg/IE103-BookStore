import mongoose, { Schema, Document } from 'mongoose';

export interface IReview extends Document {
  bookId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  rating: number;
  title?: string;
  content?: string;
  images: string[];
  helpfulCount: number;
  isVerifiedPurchase: boolean;
  isApproved: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const reviewSchema = new Schema<IReview>({
  bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  title: String,
  content: String,
  images: { type: [String], default: [] },
  helpfulCount: { type: Number, default: 0 },
  isVerifiedPurchase: { type: Boolean, default: false },
  isApproved: { type: Boolean, default: true },
}, {
  timestamps: true,
});

reviewSchema.index({ bookId: 1, createdAt: -1 });
reviewSchema.index({ userId: 1 });
reviewSchema.index({ bookId: 1, userId: 1 }, { unique: true });

export default mongoose.model<IReview>('Review', reviewSchema);
