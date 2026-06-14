import mongoose, { Schema, Document } from 'mongoose';

export interface ICategory extends Document {
  name: string;
  slug: string;
  parentId: mongoose.Types.ObjectId | null;
  level: number;
  imageUrl?: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<ICategory>({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, lowercase: true },
  parentId: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
  level: { type: Number, default: 0 },
  imageUrl: String,
  sortOrder: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
}, {
  timestamps: true,
});
categorySchema.index({ isActive:1 });
categorySchema.index({ slug: 1 }, { unique: true });
categorySchema.index({ parentId: 1 });
categorySchema.index({ level: 1, sortOrder: 1 });

export default mongoose.model<ICategory>('Category', categorySchema);
