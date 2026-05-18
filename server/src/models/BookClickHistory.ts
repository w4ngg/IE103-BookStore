import mongoose, { Schema, Document } from 'mongoose';

export interface IBookClickHistory extends Document {
  userId?: mongoose.Types.ObjectId;
  sessionToken?: string;
  bookId: mongoose.Types.ObjectId;
  clickedAt: Date;
}

const bookClickHistorySchema = new Schema<IBookClickHistory>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  sessionToken: { type: String, default: null },
  bookId: { type: Schema.Types.ObjectId, ref: 'Book', required: true },
  clickedAt: { type: Date, default: Date.now },
});

bookClickHistorySchema.index({ userId: 1, clickedAt: -1 });
bookClickHistorySchema.index({ sessionToken: 1, clickedAt: -1 });
bookClickHistorySchema.index({ bookId: 1 });

export default mongoose.model<IBookClickHistory>('BookClickHistory', bookClickHistorySchema);
