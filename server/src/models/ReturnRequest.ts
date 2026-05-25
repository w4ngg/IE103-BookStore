import mongoose, { Schema, Document } from 'mongoose';

export interface IReturnRequest extends Document {
  orderId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  reasonType: 'defective' | 'wrong_item' | 'damaged_shipping' | 'changed_mind' | 'other';
  reasonDetail?: string;
  evidenceImages: string[];
  status: 'pending' | 'approved' | 'rejected' | 'completed';
  adminResponse?: string;
  refundAmount?: number;
  pickupFee: number;
  processedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const returnRequestSchema = new Schema<IReturnRequest>({
  orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  reasonType: {
    type: String,
    enum: ['defective', 'wrong_item', 'damaged_shipping', 'changed_mind', 'other'],
    required: true,
  },
  reasonDetail: String,
  evidenceImages: { type: [String], default: [] },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'completed'],
    default: 'pending',
  },
  adminResponse: String,
  refundAmount: { type: Number, default: null },
  pickupFee: { type: Number, default: 0 },
  processedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
}, {
  timestamps: true,
});

returnRequestSchema.index({ orderId: 1 }, { unique: true });
returnRequestSchema.index({ status: 1 });
returnRequestSchema.index({ userId: 1 });

export default mongoose.model<IReturnRequest>('ReturnRequest', returnRequestSchema);
