import { Router } from 'express';
import mongoose from 'mongoose';
import Wallet from '../models/Wallet';
import WalletTransaction from '../models/WalletTransaction';
import Voucher from '../models/Voucher';
import VoucherUsage from '../models/VoucherUsage';
import { auth, AuthRequest } from '../middlewares/auth';
import { isTierEligible, TIER_HIERARCHY } from '../utils/helpers';

const router = Router();

const getEligibleRequiredTiers = (userTier: string) => {
  const userRank = TIER_HIERARCHY[userTier] ?? 0;
  return Object.entries(TIER_HIERARCHY)
    .filter(([, rank]) => rank <= userRank)
    .map(([tier]) => tier);
};

const buildVoucherSnapshot = (voucher: any) => ({
  _id: voucher._id,
  code: voucher.code,
  discountType: voucher.discountType,
  discountValue: voucher.discountValue,
  maxDiscountAmount: voucher.maxDiscountAmount ?? null,
});

const getMaxDiscountAmountFilter = (maxDiscountAmount: number | null) => (
  maxDiscountAmount == null
    ? { $or: [{ maxDiscountAmount: null }, { maxDiscountAmount: { $exists: false } }] }
    : { maxDiscountAmount }
);

// GET /api/wallet
router.get('/', auth, async (req: AuthRequest, res) => {
  try {
    const wallet = await Wallet.findOne({ userId: req.user._id });
    if (!wallet) return res.status(404).json({ message: 'Ví chưa được tạo' });

    const { page = '1', limit = '10' } = req.query;
    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(50, Number(limit));

    const [transactions, total] = await Promise.all([
      WalletTransaction.find({ walletId: wallet._id }).sort({ createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum),
      WalletTransaction.countDocuments({ walletId: wallet._id }),
    ]);

    res.json({ wallet, transactions, pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) } });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// POST /api/wallet/deposit — Mock deposit (simulates VNPAY)
router.post('/deposit', auth, async (req: AuthRequest, res) => {
  try {
    const { promoCode, referenceId } = req.body;
    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount < 50000) return res.status(400).json({ message: 'Số tiền nạp tối thiểu 50.000đ' });
    const normalizedPromoCode = typeof promoCode === 'string' ? promoCode.trim().toUpperCase() : '';

    const wallet = await Wallet.findOne({ userId: req.user._id });
    if (!wallet) return res.status(404).json({ message: 'Ví chưa được tạo' });

    let bonusAmount = 0;
    const now = new Date();
    const userTier = req.user?.membershipTier || 'than_thiet';
    const eligibleRequiredTiers = getEligibleRequiredTiers(userTier);
    let appliedPromoDesc = '';
    const depositRefId = typeof referenceId === 'string' && referenceId.trim()
      ? referenceId.trim()
      : `VNP_${Date.now()}_${new mongoose.Types.ObjectId().toString()}`;
    const existingDeposit = await WalletTransaction.findOne({
      walletId: wallet._id,
      type: 'deposit',
      referenceId: depositRefId,
    });

    if (existingDeposit) {
      const existingBonus = await WalletTransaction.findOne({
        walletId: wallet._id,
        type: 'bonus',
        referenceId: `${depositRefId}:bonus`,
      });
      const updatedWallet = await Wallet.findOne({ userId: req.user._id });
      return res.json({
        message: 'Giao dịch nạp tiền đã được xử lý trước đó',
        wallet: updatedWallet,
        bonusAmount: existingBonus?.amount || 0,
        idempotent: true,
      });
    }

    let voucherSnapshot: any = null;

    if (normalizedPromoCode) {
      const voucher = await Voucher.findOne({ code: normalizedPromoCode, type: 'wallet_deposit', isActive: true });
      
      if (!voucher) return res.status(400).json({ message: 'Mã khuyến mãi không hợp lệ' });
      if (now < voucher.validFrom || now > voucher.validTo) return res.status(400).json({ message: 'Mã khuyến mãi đã hết hạn hoặc chưa có hiệu lực' });
      if (amount < voucher.minOrderValue) return res.status(400).json({ message: `Mức nạp tối thiểu để dùng mã này là ${voucher.minOrderValue.toLocaleString('vi-VN')}đ` });
      if (voucher.totalQuantity != null && voucher.usedCount >= voucher.totalQuantity) return res.status(400).json({ message: 'Mã khuyến mãi đã hết lượt sử dụng' });
      if (!isTierEligible(userTier, voucher.minMembershipTier)) return res.status(400).json({ message: 'Hạng thành viên chưa đủ điều kiện dùng mã này' });
      if (voucher.maxUsesPerUser) {
        const usage = await VoucherUsage.findOne({ userId: req.user._id, voucherId: voucher._id });
        if ((usage?.usedCount || 0) >= voucher.maxUsesPerUser) {
          return res.status(400).json({ message: 'Bạn đã dùng hết số lần cho mã này' });
        }
      }

      if (voucher.discountType === 'percent') {
        let calcBonus = Math.round(amount * voucher.discountValue / 100);
        if (voucher.maxDiscountAmount) calcBonus = Math.min(calcBonus, voucher.maxDiscountAmount);
        bonusAmount = calcBonus;
      } else {
        bonusAmount = voucher.discountValue;
      }

      appliedPromoDesc = `Thưởng mã ${voucher.code}`;
      voucherSnapshot = buildVoucherSnapshot(voucher);

    } else {
      // Check auto deposit promotions if no code provided
      const DepositPromotion = (await import('../models/DepositPromotion')).default;
      const promo = await DepositPromotion.findOne({ isActive: true, validFrom: { $lte: now }, validTo: { $gte: now }, minDeposit: { $lte: amount } }).sort({ bonusPercent: -1 });

      if (promo) {
        bonusAmount = Math.round(amount * promo.bonusPercent / 100);
        appliedPromoDesc = `Thưởng nạp ${promo.bonusPercent}%`;
      }
    }

    // =====================================================
    // TRANSACTION: Tăng usedCount voucher + Cập nhật số dư + Ghi log
    // =====================================================
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        // Bước 1: Tăng usedCount voucher (kèm check Race Condition)
        if (voucherSnapshot) {
          const updatedVoucher = await Voucher.findOneAndUpdate(
            {
              _id: voucherSnapshot._id,
              code: voucherSnapshot.code,
              type: 'wallet_deposit',
              discountType: voucherSnapshot.discountType,
              discountValue: voucherSnapshot.discountValue,
              isActive: true,
              minOrderValue: { $lte: amount },
              minMembershipTier: { $in: eligibleRequiredTiers },
              validFrom: { $lte: now },
              validTo: { $gte: now },
              $and: [
                getMaxDiscountAmountFilter(voucherSnapshot.maxDiscountAmount),
                {
                  $or: [
                    { totalQuantity: null },
                    { totalQuantity: { $exists: false } },
                    { $expr: { $lt: ['$usedCount', '$totalQuantity'] } },
                  ],
                },
              ],
            },
            { $inc: { usedCount: 1 } },
            { session, new: true }
          );

          if (!updatedVoucher) {
            throw new Error('Mã khuyến mãi không hợp lệ hoặc vừa hết lượt sử dụng. Vui lòng thử lại!');
          }

          if (updatedVoucher.maxUsesPerUser) {
            const reserveQuery = {
              userId: req.user._id,
              voucherId: updatedVoucher._id,
              usedCount: { $lt: updatedVoucher.maxUsesPerUser },
            };

            try {
              const usage = await VoucherUsage.findOneAndUpdate(
                reserveQuery,
                {
                  $inc: { usedCount: 1 },
                  $setOnInsert: {
                    userId: req.user._id,
                    voucherId: updatedVoucher._id,
                  },
                },
                { session, new: true, upsert: true, setDefaultsOnInsert: true }
              );

              if (!usage || usage.usedCount > updatedVoucher.maxUsesPerUser) {
                throw new Error('Bạn đã dùng hết số lần cho mã khuyến mãi này');
              }
            } catch (error: any) {
              if (error?.code !== 11000) throw error;

              const usage = await VoucherUsage.findOneAndUpdate(
                reserveQuery,
                { $inc: { usedCount: 1 } },
                { session, new: true }
              );

              if (!usage) {
                throw new Error('Bạn đã dùng hết số lần cho mã khuyến mãi này');
              }
            }
          }
        }

        // Bước 2: Cập nhật số dư ví
        const updatedWallet = await Wallet.findOneAndUpdate(
          { _id: wallet._id, userId: req.user._id },
          { $inc: { principalBalance: amount, bonusBalance: bonusAmount } },
          { session, new: true }
        );
        if (!updatedWallet) {
          throw new Error('Ví không tồn tại hoặc vừa bị thay đổi');
        }

        // Bước 3: Ghi lịch sử giao dịch
        await WalletTransaction.create([{ walletId: wallet._id, type: 'deposit', amount, referenceId: depositRefId, description: `Nạp tiền qua VNPAY` }], { session });
        if (bonusAmount > 0) {
          await WalletTransaction.create([{ walletId: wallet._id, type: 'bonus', amount: bonusAmount, referenceId: `${depositRefId}:bonus`, description: appliedPromoDesc }], { session });
        }
      });

      // Lấy lại wallet mới nhất sau transaction
      const updatedWallet = await Wallet.findOne({ userId: req.user._id });
      res.json({ message: 'Nạp tiền thành công', wallet: updatedWallet, bonusAmount });
    } catch (txError: any) {
      console.error('Wallet deposit transaction failed (auto-rollback):', txError);
      if (txError?.code === 11000) {
        const updatedWallet = await Wallet.findOne({ userId: req.user._id });
        const existingBonus = await WalletTransaction.findOne({
          walletId: wallet._id,
          type: 'bonus',
          referenceId: `${depositRefId}:bonus`,
        });
        return res.json({
          message: 'Giao dịch nạp tiền đã được xử lý trước đó',
          wallet: updatedWallet,
          bonusAmount: existingBonus?.amount || 0,
          idempotent: true,
        });
      }

      const isBusinessError = /khuyến mãi|hết lượt|hết số lần|Ví không tồn tại/.test(txError.message || '');
      res.status(isBusinessError ? 400 : 500).json({ message: 'Nạp tiền thất bại. Mọi thay đổi đã được hoàn tác.', error: txError.message });
    } finally {
      await session.endSession();
    }
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

export default router;
