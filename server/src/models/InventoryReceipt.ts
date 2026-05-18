import mongoose, { Schema, Document } from 'mongoose';

export interface IInventoryReceiptItem {
  bookId: mongoose.Types.ObjectId;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface IInventoryReceipt extends Document {
  code: string;
  creatorId: mongoose.Types.ObjectId;
  approverId?: mongoose.Types.ObjectId;
  status: 'pending' | 'approved' | 'rejected';
  items: IInventoryReceiptItem[];
  totalValue: number;
  note?: string;
  createdAt: Date;
  updatedAt: Date;
}

const inventoryReceiptSchema = new Schema<IInventoryReceipt>({
  code: { type: String, required: true, unique: true },
  creatorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  approverId: { type: Schema.Types.ObjectId, ref: 'User' },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  items: [{
    bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    totalPrice: { type: Number, required: true, min: 0 }
  }],
  totalValue: { type: Number, required: true, min: 0 },
  note: String
}, {
  timestamps: true
});

inventoryReceiptSchema.index({ status: 1 });
inventoryReceiptSchema.index({ createdAt: -1 });

inventoryReceiptSchema.pre('validate', function(next) {
  if (!this.code) {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomStr = Math.random().toString(36).substring(2, 6).toUpperCase();
    this.code = `PNK${dateStr}${randomStr}`;
  }
  next();
});

export default mongoose.model<IInventoryReceipt>('InventoryReceipt', inventoryReceiptSchema);
