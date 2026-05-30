import mongoose, { Schema, Document } from 'mongoose';

export interface ICartItem {
  bookId: mongoose.Types.ObjectId;
  quantity: number;
  addedAt: Date;
}

export interface ICart extends Document {
  userId?: mongoose.Types.ObjectId;
  sessionToken?: string;
  items: ICartItem[];
  createdAt: Date;
  updatedAt: Date;
}

const cartItemSchema = new Schema<ICartItem>({
  bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true },
  quantity: { type: Number, default: 1, min: 1 },
  addedAt: { type: Date, default: Date.now },
});

const cartSchema = new Schema<ICart>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  sessionToken: { type: String, default: null },
  items: [cartItemSchema],
}, {
  timestamps: true,
});

cartSchema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { userId: { $type: 'objectId' } } }
);
cartSchema.index(
  { sessionToken: 1 },
  { unique: true, partialFilterExpression: { sessionToken: { $type: 'string' } } }
);

export default mongoose.model<ICart>('Cart', cartSchema);
