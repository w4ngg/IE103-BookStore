import mongoose, { Schema, Document } from 'mongoose';

export interface IDealHotItem extends Document {
  bookId: mongoose.Types.ObjectId;
  displayOrder: number;
  isActive: boolean;
  addedBy?: mongoose.Types.ObjectId;
  addedAt: Date;
}

const dealHotItemSchema = new Schema<IDealHotItem>({
  bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true },
  displayOrder: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
  addedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  addedAt: { type: Date, default: Date.now },
});

dealHotItemSchema.index({ isActive: 1, displayOrder: 1 });

export default mongoose.model<IDealHotItem>('DealHotItem', dealHotItemSchema);
