import mongoose, { Schema, Document } from 'mongoose';

export interface IWalletTransaction extends Document {
  walletId: mongoose.Types.ObjectId;
  type: 'deposit' | 'bonus' | 'spend_bonus' | 'spend_principal' | 'refund' | 'withdraw';
  amount: number;
  referenceId?: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

const walletTransactionSchema = new Schema<IWalletTransaction>({
  walletId: { type: Schema.Types.ObjectId, ref: 'Wallet', required: true },
  type: {
    type: String,
    enum: ['deposit', 'bonus', 'spend_bonus', 'spend_principal', 'refund', 'withdraw'],
    required: true,
  },
  amount: { type: Number, required: true },
  referenceId: { type: String, default: null },
  description: String,
}, {
  timestamps: true,
});

walletTransactionSchema.index({ walletId: 1, createdAt: -1 });
walletTransactionSchema.index({ type: 1 });
walletTransactionSchema.index(
  { walletId: 1, referenceId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      type: 'deposit',
      referenceId: { $type: 'string' },
    },
  }
);

export default mongoose.model<IWalletTransaction>('WalletTransaction', walletTransactionSchema);
