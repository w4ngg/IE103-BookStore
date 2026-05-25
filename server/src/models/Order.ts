import mongoose, { Schema, Document } from 'mongoose';

// Sub-schema for order items (embedded)
export interface IOrderItem {
  bookId: mongoose.Types.ObjectId;
  bookTitle: string;
  bookCoverUrl?: string;
  listPrice: number;
  discountPercent: number;
  finalPrice: number;
  costPrice: number;
  flashSaleId?: mongoose.Types.ObjectId;
  quantity: number;
  lineTotal: number;
}

// Sub-schema for status history (embedded)
export interface IStatusHistory {
  fromStatus?: string;
  toStatus: string;
  changedBy?: mongoose.Types.ObjectId;
  note?: string;
  changedAt: Date;
}

export interface IOrder extends Document {
  orderCode: string;
  userId?: mongoose.Types.ObjectId;
  sessionToken?: string;
  recipientName: string;
  recipientPhone: string;
  recipientEmail?: string;
  recipientAddress: string;
  subtotal: number;
  productDiscount: number;
  membershipDiscount: number;
  shippingFee: number;
  shippingDiscount: number;
  totalAmount: number;
  productVoucherId?: mongoose.Types.ObjectId;
  shippingVoucherId?: mongoose.Types.ObjectId;
  paymentMethod: 'cod' | 'vnpay' | 'wallet';
  walletBonusUsed: number;
  walletPrincipalUsed: number;
  paymentStatus: 'pending' | 'paid' | 'refunded' | 'failed';
  status: 'pending' | 'prepare_to_deliver' | 'delivering' | 'successful_delivery' | 'unsuccessful_delivery' | 'canceled' | 'returned';
  deliveryAttempt: number;
  customerNote?: string;
  adminNote?: string;
  refundAmount?: number;
  refundedAt?: Date;
  pointsEarned: number;
  items: IOrderItem[];
  statusHistory: IStatusHistory[];
  createdAt: Date;
  updatedAt: Date;
}

const orderItemSchema = new Schema<IOrderItem>({
  bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true },
  bookTitle: { type: String, required: true },
  bookCoverUrl: String,
  listPrice: { type: Number, required: true },
  discountPercent: Number,
  finalPrice: {type: Number, required: true},
  costPrice: Number,
  flashSaleId: { type: Schema.Types.ObjectId, ref: 'FlashSale', default: null },
  quantity: { type: Number, required: true, min: 1 },
  lineTotal: Number,
});

const statusHistorySchema = new Schema<IStatusHistory>({
  fromStatus: String,
  toStatus: { type: String, required: true },
  changedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  note: String,
  changedAt: { type: Date, default: Date.now },
});

const orderSchema = new Schema<IOrder>({
  orderCode: { type: String, required: true},
  userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  sessionToken: { type: String, default: null },
  recipientName: { type: String, required: true },
  recipientPhone: { type: String, required: true },
  recipientEmail: { type: String, default: null },
  recipientAddress: { type: String, required: true },
  subtotal: { type: Number, required: true },
  productDiscount: { type: Number, default: 0 },
  membershipDiscount: { type: Number, default: 0 },
  shippingFee: { type: Number, default: 0 },
  shippingDiscount: { type: Number, default: 0 },
  totalAmount: { type: Number, required: true },
  productVoucherId: { type: Schema.Types.ObjectId, ref: 'Voucher', default: null },
  shippingVoucherId: { type: Schema.Types.ObjectId, ref: 'Voucher', default: null },
  paymentMethod: { type: String, enum: ['cod', 'vnpay', 'wallet'], required: true },
  walletBonusUsed: { type: Number, default: 0 },
  walletPrincipalUsed: { type: Number, default: 0 },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'refunded', 'failed'],
    default: 'pending',
  },
  status: {
    type: String,
    enum: ['pending', 'prepare_to_deliver', 'delivering', 'successful_delivery', 'unsuccessful_delivery', 'canceled', 'returned'],
    default: 'pending',
  },
  deliveryAttempt: { type: Number, default: 0 },
  customerNote: String,
  adminNote: String,
  refundAmount: { type: Number, default: null },
  refundedAt: { type: Date, default: null },
  pointsEarned: { type: Number, default: 0 },
  items: [orderItemSchema],
  statusHistory: [statusHistorySchema],
}, {
  timestamps: true,
});

orderSchema.index({ orderCode: 1 }, { unique: true });
orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ sessionToken: 1 });
orderSchema.index({ orderCode: 1, recipientPhone: 1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ paymentMethod: 1 });
orderSchema.index({ createdAt: -1 });

export default mongoose.model<IOrder>('Order', orderSchema);
