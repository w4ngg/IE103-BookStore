import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User';
import Wallet from '../models/Wallet';
import { auth, AuthRequest } from '../middlewares/auth';

const router = Router();

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { phone, password, fullName, preferences } = req.body;

    if (!phone || !password || !fullName) {
      return res.status(400).json({ message: 'Vui lòng nhập đầy đủ SĐT, mật khẩu và họ tên' });
    }

    const existing = await User.findOne({ phone });
    if (existing) {
      return res.status(409).json({ message: 'Số điện thoại đã được đăng ký' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      phone,
      passwordHash,
      fullName,
      preferences: preferences || [],
    });

    // Auto-create wallet for new user
    await Wallet.create({ userId: user._id });

    // Generate tokens
    const accessToken = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET!,
      { expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as any }
    );
    const refreshToken = jwt.sign(
      { userId: user._id },
      process.env.JWT_REFRESH_SECRET!,
      { expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as any }
    );

    user.refreshToken = refreshToken;
    await user.save();
    // -------------------------------------------------------------
    // CART MERGE LOGIC: Merge guest cart into user cart
    // -------------------------------------------------------------
    const sessionToken = req.headers['x-session-token'] as string | undefined;
    if (sessionToken) {
      const Cart = (await import('../models/Cart')).default;
      const guestCart = await Cart.findOne({ sessionToken, userId: null });
      if (guestCart && guestCart.items.length > 0) {
        guestCart.userId = user._id as any;
        guestCart.sessionToken = undefined;
        await guestCart.save();
      }
    }

    res.status(201).json({
      message: 'Đăng ký thành công',
      user: {
        _id: user._id,
        phone: user.phone,
        fullName: user.fullName,
        role: user.role,
        membershipTier: user.membershipTier,
      },
      accessToken,
      refreshToken,
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { phone, password } = req.body;

    const user = await User.findOne({ phone });
    if (!user) {
      return res.status(401).json({ message: 'Số điện thoại hoặc mật khẩu không đúng' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Tài khoản đã bị khóa' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Số điện thoại hoặc mật khẩu không đúng' });
    }

    const accessToken = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET!,
      { expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as any }
    );
    const refreshToken = jwt.sign(
      { userId: user._id },
      process.env.JWT_REFRESH_SECRET!,
      { expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as any }
    );

    user.refreshToken = refreshToken;
    await user.save();

    // -------------------------------------------------------------
    // CART MERGE LOGIC: Merge guest cart into user cart
    // -------------------------------------------------------------
    const sessionToken = req.headers['x-session-token'] as string | undefined;
    if (sessionToken) {
      const Cart = (await import('../models/Cart')).default;
      const guestCart = await Cart.findOne({ sessionToken, userId: null });
      if (guestCart && guestCart.items.length > 0) {
        let userCart = await Cart.findOne({ userId: user._id });
        if (!userCart) {
          guestCart.userId = user._id as any;
          guestCart.sessionToken = undefined;
          await guestCart.save();
        } else {
          for (const guestItem of guestCart.items) {
            const existingItem = userCart.items.find(i => i.bookId.toString() === guestItem.bookId.toString());
            if (existingItem) {
              existingItem.quantity += guestItem.quantity;
            } else {
              userCart.items.push(guestItem);
            }
          }
          await userCart.save();
          await Cart.deleteOne({ _id: guestCart._id });
        }
      }
    }

    res.json({
      user: {
        _id: user._id,
        phone: user.phone,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        membershipTier: user.membershipTier,
        membershipPoints: user.membershipPoints,
        avatarUrl: user.avatarUrl,
      },
      accessToken,
      refreshToken,
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// POST /api/auth/refresh
router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ message: 'Refresh token required' });
    }

    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET!) as any;
    const user = await User.findById(decoded.userId);

    if (!user || user.refreshToken !== refreshToken) {
      return res.status(401).json({ message: 'Invalid refresh token' });
    }

    const newAccessToken = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET!,
      { expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as any }
    );
    const newRefreshToken = jwt.sign(
      { userId: user._id },
      process.env.JWT_REFRESH_SECRET!,
      { expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as any }
    );

    user.refreshToken = newRefreshToken;
    await user.save();

    res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken });
  } catch (error: any) {
    res.status(401).json({ message: 'Invalid or expired refresh token' });
  }
});

// POST /api/auth/logout
router.post('/logout', auth, async (req: AuthRequest, res) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { refreshToken: null });
    res.json({ message: 'Đăng xuất thành công' });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// GET /api/auth/me
router.get('/me', auth, async (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

export default router;
