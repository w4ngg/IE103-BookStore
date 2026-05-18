import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User';

export interface AuthRequest extends Request {
  user?: any;
  sessionToken?: string;
}

// Require authentication
export const auth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ message: 'Yêu cầu đăng nhập' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
    const user = await User.findById(decoded.userId).select('-passwordHash -refreshToken');

    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Tài khoản không hợp lệ hoặc đã bị khóa' });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Token không hợp lệ hoặc đã hết hạn' });
  }
};

// Optional authentication — attaches user if token exists, but doesn't block
export const optionalAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.replace('Bearer ', '');
      if (token && token !== 'null' && token !== 'undefined') {
        const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
        const user = await User.findById(decoded.userId).select('-passwordHash -refreshToken');
        if (user && user.isActive) {
          req.user = user;
        }
      }
    }
    // Also capture session token from header for guest
    req.sessionToken = req.headers['x-session-token'] as string || undefined;
    next();
  } catch (error: any) {
    // Nếu gửi token nhưng token hết hạn hoặc sai định dạng → trả về 401
    // để frontend interceptor tự động refresh token và thử lại request
    if (error.name === 'TokenExpiredError' || error.name === 'JsonWebTokenError') {
      return res.status(401).json({ message: 'Token không hợp lệ hoặc đã hết hạn', error: error.name });
    }
    req.sessionToken = req.headers['x-session-token'] as string || undefined;
    next();
  }
};
