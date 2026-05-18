import mongoose, { Schema, Document } from 'mongoose';

export interface IDepositPromotion extends Document {
  minDeposit: number;
  bonusPercent: number;
  validFrom: Date;
  validTo: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const depositPromotionSchema = new Schema<IDepositPromotion>({
  minDeposit: { type: Number, required: true },
  bonusPercent: { type: Number, required: true },
  validFrom: { type: Date, required: true },
  validTo: { type: Date, required: true },
  isActive: { type: Boolean, default: true },
}, {
  timestamps: true,
});

depositPromotionSchema.index({ isActive: 1, validFrom: 1, validTo: 1 });

export default mongoose.model<IDepositPromotion>('DepositPromotion', depositPromotionSchema);
