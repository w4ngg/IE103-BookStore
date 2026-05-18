import AdminLog from '../models/AdminLog';
import { Request } from 'express';

export const logAdminAction = async (
  req: Request,
  actionType: string,
  targetType: string,
  targetId?: string | any,
  oldData?: any,
  newData?: any
) => {
  try {
    const user = (req as any).user;
    if (!user) return; // Only log if there is an authenticated user

    // Get IP address if possible
    const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress;

    await AdminLog.create({
      adminId: user._id,
      actionType,
      targetType,
      targetId,
      oldData,
      newData,
      ipAddress: typeof ipAddress === 'string' ? ipAddress : Array.isArray(ipAddress) ? ipAddress[0] : undefined,
    });
  } catch (error) {
    console.error('Failed to log admin action:', error);
    // We intentionally don't throw here to prevent log failures from breaking the main application flow
  }
};
