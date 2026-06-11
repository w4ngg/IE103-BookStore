import mongoose, { Schema, Document } from 'mongoose';

export interface IVoucherUsage extends Document {
  userId: mongoose.Types.ObjectId;
  voucherId: mongoose.Types.ObjectId;
  usedCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const voucherUsageSchema = new Schema<IVoucherUsage>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  voucherId: { type: Schema.Types.ObjectId, ref: 'Voucher', required: true },
  usedCount: { type: Number, default: 0, min: 0 },
}, {
  timestamps: true,
});

voucherUsageSchema.index({ userId: 1, voucherId: 1 }, { unique: true });
voucherUsageSchema.index({ voucherId: 1 });

export default mongoose.model<IVoucherUsage>('VoucherUsage', voucherUsageSchema);
