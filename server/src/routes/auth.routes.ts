import { Router } from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User';
import Wallet from '../models/Wallet';
import Cart from '../models/Cart';
import BookClickHistory from '../models/BookClickHistory';
import { auth, AuthRequest } from '../middlewares/auth';
import rateLimit from 'express-rate-limit';
import { normalizeCategoryPreferenceIds } from '../utils/categoryPreferences';

const router = Router();

// Rate limiter for auth routes to prevent brute-force attacks
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per `window` (here, per 15 minutes)
  message: { message: 'Bạn đã thử quá nhiều lần. Vui lòng thử lại sau 15 phút.' },
});

const mergeGuestCartIntoUserCart = async (
  sessionToken: string | undefined,
  userId: mongoose.Types.ObjectId,
  session: mongoose.ClientSession
) => {
  if (!sessionToken) return;

  const guestCart = await Cart.findOneAndUpdate(
    { sessionToken, userId: null, 'items.0': { $exists: true } },
    { $set: { sessionToken: null } },
    { session, new: true }
  );

  if (!guestCart) return;

  const userCart = await Cart.findOneAndUpdate(
    { userId },
    {
      $setOnInsert: {
        userId,
        sessionToken: null,
        items: [],
      },
    },
    { session, new: true, upsert: true, setDefaultsOnInsert: true }
  );

  const mergedItems = new Map<string, { bookId: mongoose.Types.ObjectId; quantity: number; addedAt: Date }>();
  for (const item of guestCart.items) {
    const key = item.bookId.toString();
    const existing = mergedItems.get(key);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      mergedItems.set(key, {
        bookId: item.bookId,
        quantity: item.quantity,
        addedAt: item.addedAt || new Date(),
      });
    }
  }

  for (const item of mergedItems.values()) {
    const incResult = await Cart.updateOne(
      { _id: userCart._id, 'items.bookId': item.bookId },
      { $inc: { 'items.$.quantity': item.quantity } },
      { session }
    );

    if (incResult.matchedCount > 0) continue;

    const pushResult = await Cart.updateOne(
      { _id: userCart._id, 'items.bookId': { $ne: item.bookId } },
      { $push: { items: item } },
      { session }
    );

    if (pushResult.modifiedCount === 0) {
      await Cart.updateOne(
        { _id: userCart._id, 'items.bookId': item.bookId },
        { $inc: { 'items.$.quantity': item.quantity } },
        { session }
      );
    }
  }

  await Cart.deleteOne({ _id: guestCart._id }).session(session);
};

const mergeGuestClickHistoryIntoUser = async (
  sessionToken: string | undefined,
  userId: mongoose.Types.ObjectId,
  session: mongoose.ClientSession
) => {
  if (!sessionToken) return;

  await BookClickHistory.updateMany(
    { sessionToken, userId: null },
    {
      $set: {
        userId,
        sessionToken: null,
      },
    },
    { session }
  );
};

// POST /api/auth/register
router.post('/register', authLimiter, async (req, res) => {
  try {
    const { phone, password, fullName, preferences } = req.body;

    if (!phone || !password || !fullName) {
      return res.status(400).json({ message: 'Vui lòng nhập đầy đủ SĐT, mật khẩu và họ tên' });
    }

    const existing = await User.findOne({ phone });
    if (existing) {
      return res.status(409).json({ message: 'Số điện thoại đã được đăng ký' });
    }

    const normalizedPreferences = await normalizeCategoryPreferenceIds(preferences, true);
    const passwordHash = await bcrypt.hash(password, 10);
    let userDoc: any;
    
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const [user] = await User.create([{
          phone,
          passwordHash,
          fullName,
          preferences: normalizedPreferences,
        }], { session });

        // Auto-create wallet for new user
        await Wallet.create([{ userId: user._id }], { session });

        // Generate refresh token
        const refreshToken = jwt.sign(
          { userId: user._id },
          process.env.JWT_REFRESH_SECRET!,
          { expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as any }
        );

        user.refreshToken = refreshToken;
        await user.save({ session });
        userDoc = user;

        // -------------------------------------------------------------
        // Merge guest-owned data into the new account.
        // -------------------------------------------------------------
        const sessionToken = req.headers['x-session-token'] as string | undefined;
        await mergeGuestCartIntoUserCart(sessionToken, user._id as mongoose.Types.ObjectId, session);
        await mergeGuestClickHistoryIntoUser(sessionToken, user._id as mongoose.Types.ObjectId, session);
      });
    } finally {
      await session.endSession();
    }

    // Generate access token outside transaction
    const accessToken = jwt.sign(
      { userId: userDoc._id, role: userDoc.role },
      process.env.JWT_SECRET!,
      { expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as any }
    );

    res.status(201).json({
      message: 'Đăng ký thành công',
      user: {
        _id: userDoc._id,
        phone: userDoc.phone,
        fullName: userDoc.fullName,
        role: userDoc.role,
        membershipTier: userDoc.membershipTier,
      },
      accessToken,
      refreshToken: userDoc.refreshToken,
    });
  } catch (error: any) {
    const isPreferenceError = /sở thích|danh mục/i.test(error.message || '');
    res.status(isPreferenceError ? 400 : 500).json({ message: isPreferenceError ? error.message : 'Lỗi server', error: error.message });
  }
});

// POST /api/auth/login
router.post('/login', authLimiter, async (req, res) => {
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

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        user.refreshToken = refreshToken;
        await user.save({ session });

        // -------------------------------------------------------------
        // Merge guest-owned data into the authenticated account.
        // -------------------------------------------------------------
        const sessionToken = req.headers['x-session-token'] as string | undefined;
        await mergeGuestCartIntoUserCart(sessionToken, user._id as mongoose.Types.ObjectId, session);
        await mergeGuestClickHistoryIntoUser(sessionToken, user._id as mongoose.Types.ObjectId, session);
      });
    } finally {
      await session.endSession();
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
