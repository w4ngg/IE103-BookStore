import { Router } from 'express';
import Voucher from '../models/Voucher';
import { optionalAuth, AuthRequest } from '../middlewares/auth';
import { isTierEligible } from '../utils/helpers';

const router = Router();

// GET /api/vouchers/available — Get available vouchers
router.get('/available', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const now = new Date();
    const userTier = req.user?.membershipTier || 'than_thiet';
    const isGuest = !req.user;

    const filter: any = {
      isActive: true,
      validFrom: { $lte: now },
      validTo: { $gte: now },
      $or: [
        { totalQuantity: null },
        { $expr: { $lt: ['$usedCount', '$totalQuantity'] } },
      ],
    };

    // Guest: only public vouchers with than_thiet tier
    if (isGuest) {
      filter.isPublic = true;
      filter.minMembershipTier = 'than_thiet';
    }

    const vouchers = await Voucher.find(filter).sort({ type: 1, discountValue: -1 });

    // Filter by tier eligibility for logged-in users
    const eligible = vouchers.filter(v => isTierEligible(userTier, v.minMembershipTier));

    res.json(eligible);
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// POST /api/vouchers/validate — Validate a voucher code
router.post('/validate', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const { code, subtotal = 0 } = req.body;
    if (!code) return res.status(400).json({ message: 'Vui lòng nhập mã voucher' });

    const now = new Date();
    const voucher = await Voucher.findOne({ code: code.toUpperCase(), isActive: true });

    if (!voucher) return res.status(404).json({ message: 'Mã voucher không tồn tại' });
    if (now < voucher.validFrom || now > voucher.validTo) return res.status(400).json({ message: 'Voucher đã hết hạn' });
    if (voucher.totalQuantity && voucher.usedCount >= voucher.totalQuantity) return res.status(400).json({ message: 'Voucher đã hết lượt sử dụng' });

    const userTier = req.user?.membershipTier || 'than_thiet';
    if (!isTierEligible(userTier, voucher.minMembershipTier)) {
      return res.status(400).json({ message: 'Đăng nhập để sử dụng voucher này' });
    }
    if (!req.user && !voucher.isPublic) {
      return res.status(400).json({ message: 'Đăng nhập để sử dụng voucher này' });
    }
    if (subtotal < voucher.minOrderValue) {
      return res.status(400).json({ message: `Đơn hàng tối thiểu ${voucher.minOrderValue.toLocaleString()}đ` });
    }

    // Calculate discount
    let discount = 0;
    if (voucher.discountType === 'percent') {
      discount = Math.round(subtotal * voucher.discountValue / 100);
      if (voucher.maxDiscountAmount) discount = Math.min(discount, voucher.maxDiscountAmount);
    } else {
      discount = voucher.discountValue;
    }

    res.json({ voucher, discount });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

export default router;
