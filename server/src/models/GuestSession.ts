import mongoose, { Schema, Document } from 'mongoose';

export interface IGuestSession extends Document {
  sessionToken: string;
  phone?: string;
  email?: string;
  fullName?: string;
  address?: string;
  clickHistory: { bookId: mongoose.Types.ObjectId; clickedAt: Date }[];
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const guestSessionSchema = new Schema<IGuestSession>({
  sessionToken: {
    type: String,
    required: true,
  },
  phone: String,
  email: { type: String, default: null },
  fullName: String,
  address: String,
  clickHistory: [{
    bookId: { type: Schema.Types.ObjectId, ref: 'Book' },
    clickedAt: { type: Date, default: Date.now },
  }],
  expiresAt: {
    type: Date,
    required: true,
    index: { expireAfterSeconds: 0 },
  },
}, {
  timestamps: true,
});

guestSessionSchema.index({ sessionToken: 1 }, { unique: true });

export default mongoose.model<IGuestSession>('GuestSession', guestSessionSchema);
