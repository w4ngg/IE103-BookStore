import { Router } from 'express';
import mongoose from 'mongoose';
import User from '../models/User';
import Address from '../models/Address';
import { auth, AuthRequest } from '../middlewares/auth';
import { normalizeCategoryPreferenceIds } from '../utils/categoryPreferences';

const router = Router();

// PUT /api/user/profile
router.put('/profile', auth, async (req: AuthRequest, res) => {
  try {
    const { fullName, email, preferences } = req.body;
    const update: any = {};
    if (fullName) update.fullName = fullName;
    if (email !== undefined) update.email = email;
    if (preferences !== undefined) {
      update.preferences = await normalizeCategoryPreferenceIds(preferences);
    }

    const user = await User.findByIdAndUpdate(req.user._id, update, { new: true }).select('-passwordHash -refreshToken');
    res.json(user);
  } catch (error: any) {
    const isPreferenceError = /sở thích|danh mục/i.test(error.message || '');
    res.status(isPreferenceError ? 400 : 500).json({ message: isPreferenceError ? error.message : 'Lỗi server', error: error.message });
  }
});

// GET /api/user/addresses
router.get('/addresses', auth, async (req: AuthRequest, res) => {
  try {
    const addresses = await Address.find({ userId: req.user._id }).sort({ isDefault: -1 });
    res.json(addresses);
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// POST /api/user/addresses
router.post('/addresses', auth, async (req: AuthRequest, res) => {
  try {
    const { label, recipientName, phone, province, district, ward, streetAddress, isDefault } = req.body;
    let addressDoc: any;
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        if (isDefault) await Address.updateMany({ userId: req.user._id }, { isDefault: false }, { session });
        const [address] = await Address.create([{ userId: req.user._id, label, recipientName, phone, province, district, ward, streetAddress, isDefault: isDefault || false }], { session });
        addressDoc = address;
      });
    } finally {
      await session.endSession();
    }
    res.status(201).json(addressDoc);
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// PUT /api/user/addresses/:id
router.put('/addresses/:id', auth, async (req: AuthRequest, res) => {
  try {
    let addressDoc: any;
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        if (req.body.isDefault) await Address.updateMany({ userId: req.user._id }, { isDefault: false }, { session });
        addressDoc = await Address.findOneAndUpdate({ _id: req.params.id, userId: req.user._id }, req.body, { new: true, session });
      });
    } finally {
      await session.endSession();
    }
    
    if (!addressDoc) return res.status(404).json({ message: 'Địa chỉ không tồn tại' });
    res.json(addressDoc);
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// DELETE /api/user/addresses/:id
router.delete('/addresses/:id', auth, async (req: AuthRequest, res) => {
  try {
    await Address.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    res.json({ message: 'Xóa địa chỉ thành công' });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// GET /api/user/membership
router.get('/membership', auth, async (req: AuthRequest, res) => {
  try {
    const user = req.user;
    const tiers = [
      { name: 'than_thiet', label: 'Thân thiết', min: 0, max: 99, discount: 0 },
      { name: 'bac', label: 'Bạc', min: 100, max: 499, discount: 2 },
      { name: 'vang', label: 'Vàng', min: 500, max: 1999, discount: 5 },
      { name: 'kim_cuong', label: 'Kim Cương', min: 2000, max: Infinity, discount: 10 },
    ];
    const currentTier = tiers.find(t => t.name === user.membershipTier);
    const nextTier = tiers.find(t => t.min > (currentTier?.max || 0));
    const pointsToNext = nextTier ? nextTier.min - user.membershipPoints : 0;

    res.json({ points: user.membershipPoints, tier: user.membershipTier, currentTier, nextTier, pointsToNext });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

export default router;
