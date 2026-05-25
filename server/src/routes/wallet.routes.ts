import { Router } from 'express';
import mongoose from 'mongoose';
import Wallet from '../models/Wallet';
import WalletTransaction from '../models/WalletTransaction';
import { auth, AuthRequest } from '../middlewares/auth';

const router = Router();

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
    const { amount, promoCode } = req.body;
    if (!amount || amount < 50000) return res.status(400).json({ message: 'Số tiền nạp tối thiểu 50.000đ' });

    const wallet = await Wallet.findOne({ userId: req.user._id });
    if (!wallet) return res.status(404).json({ message: 'Ví chưa được tạo' });

    let bonusAmount = 0;
    const now = new Date();
    let appliedPromoDesc = '';
    let promoRefId: string | null = null;
    const mockVnpayTx = `VNP_${Date.now()}`;

    if (promoCode) {
      const Voucher = (await import('../models/Voucher')).default;
      const voucher = await Voucher.findOne({ code: promoCode.toUpperCase().trim(), type: 'wallet_deposit', isActive: true });
      
      if (!voucher) return res.status(400).json({ message: 'Mã khuyến mãi không hợp lệ' });
      if (now < voucher.validFrom || now > voucher.validTo) return res.status(400).json({ message: 'Mã khuyến mãi đã hết hạn hoặc chưa có hiệu lực' });
      if (amount < voucher.minOrderValue) return res.status(400).json({ message: `Mức nạp tối thiểu để dùng mã này là ${voucher.minOrderValue.toLocaleString('vi-VN')}đ` });
      if (voucher.totalQuantity !== null && voucher.usedCount >= voucher.totalQuantity) return res.status(400).json({ message: 'Mã khuyến mãi đã hết lượt sử dụng' });

      if (voucher.discountType === 'percent') {
        let calcBonus = Math.round(amount * voucher.discountValue / 100);
        if (voucher.maxDiscountAmount) calcBonus = Math.min(calcBonus, voucher.maxDiscountAmount);
        bonusAmount = calcBonus;
      } else {
        bonusAmount = voucher.discountValue;
      }

      appliedPromoDesc = `Thưởng mã ${voucher.code}`;
      promoRefId = voucher._id.toString();

    } else {
      // Check auto deposit promotions if no code provided
      const DepositPromotion = (await import('../models/DepositPromotion')).default;
      const promo = await DepositPromotion.findOne({ isActive: true, validFrom: { $lte: now }, validTo: { $gte: now }, minDeposit: { $lte: amount } }).sort({ bonusPercent: -1 });

      if (promo) {
        bonusAmount = Math.round(amount * promo.bonusPercent / 100);
        appliedPromoDesc = `Thưởng nạp ${promo.bonusPercent}%`;
        promoRefId = promo._id.toString();
      }
    }

    // =====================================================
    // TRANSACTION: Tăng usedCount voucher + Cập nhật số dư + Ghi log
    // =====================================================
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        // Bước 1: Tăng usedCount voucher (kèm check Race Condition)
        if (promoCode) {
          const Voucher = (await import('../models/Voucher')).default;
          let query: any = { code: promoCode.toUpperCase().trim(), type: 'wallet_deposit' };
          
          // Chống race condition: chỉ update nếu usedCount < totalQuantity
          if (voucher && voucher.totalQuantity !== null) {
             query.usedCount = { $lt: voucher.totalQuantity };
          }

          const updatedVoucher = await Voucher.findOneAndUpdate(
            query,
            { $inc: { usedCount: 1 } },
            { session }
          );

          if (!updatedVoucher) {
            throw new Error('Mã khuyến mãi vừa hết lượt sử dụng trong tích tắc. Vui lòng thử lại!');
          }
        }

        // Bước 2: Cập nhật số dư ví
        await Wallet.findOneAndUpdate(
          { userId: req.user._id },
          { $inc: { principalBalance: amount, bonusBalance: bonusAmount } },
          { session }
        );

        // Bước 3: Ghi lịch sử giao dịch
        await WalletTransaction.create([{ walletId: wallet._id, type: 'deposit', amount, referenceId: mockVnpayTx, description: `Nạp tiền qua VNPAY` }], { session });
        if (bonusAmount > 0) {
          await WalletTransaction.create([{ walletId: wallet._id, type: 'bonus', amount: bonusAmount, referenceId: promoRefId, description: appliedPromoDesc }], { session });
        }
      });

      // Lấy lại wallet mới nhất sau transaction
      const updatedWallet = await Wallet.findOne({ userId: req.user._id });
      res.json({ message: 'Nạp tiền thành công', wallet: updatedWallet, bonusAmount });
    } catch (txError: any) {
      console.error('Wallet deposit transaction failed (auto-rollback):', txError);
      res.status(500).json({ message: 'Nạp tiền thất bại. Mọi thay đổi đã được hoàn tác.', error: txError.message });
    } finally {
      await session.endSession();
    }
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

export default router;
