import mongoose, { Schema, Document } from 'mongoose';

export interface IVoucher extends Document {
  code: string;
  name?: string;
  description?: string;
  type: 'product' | 'shipping' | 'wallet_deposit';
  discountType: 'percent' | 'fixed';
  discountValue: number;
  maxDiscountAmount?: number;
  minOrderValue: number;
  minMembershipTier: 'than_thiet' | 'bac' | 'vang' | 'kim_cuong';
  totalQuantity?: number;
  maxUsesPerUser?: number;
  usedCount: number;
  isPublic: boolean;
  isActive: boolean;
  validFrom: Date;
  validTo: Date;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const voucherSchema = new Schema<IVoucher>({
  code: { type: String, required: true, uppercase: true, trim: true },
  name: String,
  description: String,
  type: { type: String, enum: ['product', 'shipping', 'wallet_deposit'], required: true },
  discountType: { type: String, enum: ['percent', 'fixed'], required: true },
  discountValue: { type: Number, required: true },
  maxDiscountAmount: { type: Number, default: null },
  minOrderValue: { type: Number, default: 0 },
  minMembershipTier: {
    type: String,
    enum: ['than_thiet', 'bac', 'vang', 'kim_cuong'],
    default: 'than_thiet',
  },
  totalQuantity: { type: Number, default: null, min: 1 },
  maxUsesPerUser: { type: Number, default: null, min: 1 },
  usedCount: { type: Number, default: 0 },
  isPublic: { type: Boolean, default: true },
  isActive: { type: Boolean, default: true },
  validFrom: { type: Date, required: true },
  validTo: { type: Date, required: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, {
  timestamps: true,
});

voucherSchema.index({ code: 1 }, { unique: true });
voucherSchema.index({ isActive: 1, isPublic: 1 });
voucherSchema.index({ validFrom: 1, validTo: 1 });
voucherSchema.index({ type: 1 });

export default mongoose.model<IVoucher>('Voucher', voucherSchema);
