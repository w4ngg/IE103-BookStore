import mongoose, { Schema, Document } from 'mongoose';

export interface IAdminLog extends Document {
  adminId: mongoose.Types.ObjectId;
  actionType: string;
  targetType: string;
  targetId?: mongoose.Types.ObjectId;
  oldData?: any;
  newData?: any;
  ipAddress?: string;
  createdAt: Date;
  updatedAt: Date;
}

const adminLogSchema = new Schema<IAdminLog>({
  adminId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  actionType: { type: String, required: true },
  targetType: { type: String, required: true },
  targetId: { type: Schema.Types.ObjectId },
  oldData: { type: Schema.Types.Mixed, default: null },
  newData: { type: Schema.Types.Mixed, default: null },
  ipAddress: String,
}, {
  timestamps: true,
});

adminLogSchema.index({ adminId: 1, createdAt: -1 });
adminLogSchema.index({ actionType: 1 });
adminLogSchema.index({ targetType: 1, targetId: 1 });
adminLogSchema.index({ createdAt: -1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 }); // Auto-delete after 7 days

export default mongoose.model<IAdminLog>('AdminLog', adminLogSchema);
