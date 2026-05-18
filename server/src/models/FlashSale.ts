import mongoose, { Schema, Document } from 'mongoose';

export interface IFlashSaleItem {
  bookId: mongoose.Types.ObjectId;
  salePrice: number;
  discountPercent?: number;
  quantityLimit?: number;
  soldCount: number;
  sortOrder: number;
}

export interface IFlashSale extends Document {
  title: string;
  startTime: Date;
  endTime: Date;
  isActive: boolean;
  items: IFlashSaleItem[];
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const flashSaleItemSchema = new Schema<IFlashSaleItem>({
  bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true },
  salePrice: { type: Number, required: true },
  discountPercent: Number,
  quantityLimit: Number,
  soldCount: { type: Number, default: 0 },
  sortOrder: { type: Number, default: 0 },
});

const flashSaleSchema = new Schema<IFlashSale>({
  title: { type: String, required: true },
  startTime: { type: Date, required: true },
  endTime: { type: Date, required: true },
  isActive: { type: Boolean, default: true },
  items: [flashSaleItemSchema],
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, {
  timestamps: true,
});

flashSaleSchema.index({ startTime: 1, endTime: 1 });
flashSaleSchema.index({ isActive: 1 });
flashSaleSchema.index({ 'items.bookId': 1 });

export default mongoose.model<IFlashSale>('FlashSale', flashSaleSchema);
