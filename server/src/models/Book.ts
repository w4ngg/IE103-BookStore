import mongoose, { Schema, Document } from 'mongoose';

export interface IBook extends Document {
  title: string;
  slug: string;
  author?: string;
  translator?: string;
  publisher?: string;
  publishingHouse?: string;
  categoryId: mongoose.Types.ObjectId;
  coverType?: 'bi_mem' | 'bi_cung' | 'bi_gap';
  pages?: number;
  dimensions?: string;
  weightGrams?: number;
  isbn: string;
  releaseDate?: Date;
  description?: string;
  coverImageUrl?: string;
  images: string[];
  costPrice: number;
  listPrice: number;
  discountPercent: number;
  finalPrice: number;
  stockQuantity: number;
  soldQuantity: number;
  isActive: boolean;
  isFeatured: boolean;
  avgRating: number;
  reviewCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const bookSchema = new Schema<IBook>({
  title: { type: String, required: true, trim: true },
  slug: { type: String, required: true, lowercase: true },
  author: String,
  translator: String,
  publisher: String,
  publishingHouse: String,
  categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
  coverType: { type: String, enum: ['Bìa Mềm', 'Bìa Cứng', 'Bìa Gập','','Bộ Hộp','Bìa Da'] },
  pages: Number,
  dimensions: String,
  weightGrams: Number,
  isbn: { type: String, required: true, trim: true },
  releaseDate: Date,
  description: String,
  coverImageUrl: String,
  images: { type: [String], default: [] },
  costPrice: { type: Number, default: 0 },
  listPrice: { type: Number, required: true },
  discountPercent: { type: Number, default: 0, min: 0, max: 100 },
  finalPrice: { type: Number },
  stockQuantity: { type: Number, default: 0, min: 0 },
  soldQuantity: { type: Number, default: 0, min: 0 },
  isActive: { type: Boolean, default: true },
  isFeatured: { type: Boolean, default: false },
  avgRating: { type: Number, default: 0 },
  reviewCount: { type: Number, default: 0 },
}, {
  timestamps: true,
});

// Auto-calculate finalPrice before save
bookSchema.pre('save', function (next) {
  this.finalPrice = Math.round(this.listPrice * (1 - this.discountPercent / 100));
  next();
});

bookSchema.index({ slug: 1 }, { unique: true });
bookSchema.index({ isbn: 1 }, { unique: true });
bookSchema.index({ categoryId: 1, isActive: 1 });
bookSchema.index({ isActive: 1, isFeatured: 1 });
bookSchema.index({ soldQuantity: -1 });
bookSchema.index({ releaseDate: -1 });
bookSchema.index({ finalPrice: 1 });
bookSchema.index({ title: 'text', author: 'text' });

export default mongoose.model<IBook>('Book', bookSchema);
