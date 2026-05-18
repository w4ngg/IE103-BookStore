import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  phone: string;
  passwordHash: string;
  fullName?: string;
  email?: string;
  avatarUrl?: string;
  role: 'user' | 'admin' | 'super_admin';
  isActive: boolean;
  membershipPoints: number;
  membershipTier: 'than_thiet' | 'bac' | 'vang' | 'kim_cuong';
  preferences: string[];
  refreshToken?: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>({
  phone: {
    type: String,
    required: true,
    trim: true,
    match: /^(0[3|5|7|8|9])\d{8}$/,
  },
  passwordHash: {
    type: String,
    required: true,
  },
  fullName: {
    type: String,
    trim: true,
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    sparse: true,
  },
  avatarUrl: String,
  role: {
    type: String,
    enum: ['user', 'admin', 'super_admin'],
    default: 'user',
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  membershipPoints: {
    type: Number,
    default: 0,
  },
  membershipTier: {
    type: String,
    enum: ['than_thiet', 'bac', 'vang', 'kim_cuong'],
    default: 'than_thiet',
  },
  preferences: {
    type: [String],
    default: [],
  },
  refreshToken: String,
}, {
  timestamps: true,
});

userSchema.index({ phone: 1 }, { unique: true });
userSchema.index({ role: 1 });
userSchema.index({ membershipTier: 1 });

export default mongoose.model<IUser>('User', userSchema);
