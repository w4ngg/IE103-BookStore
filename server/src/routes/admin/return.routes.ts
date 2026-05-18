import { Router } from 'express';
import mongoose from 'mongoose';
import ReturnRequest from '../../models/ReturnRequest';
import Order from '../../models/Order';
import Book from '../../models/Book';
import User from '../../models/User';
import { getTierFromPoints } from '../../utils/helpers';
import { auth, AuthRequest } from '../../middlewares/auth';
import { requireAdmin } from '../../middlewares/role';

const router = Router();
router.use(auth, requireAdmin);

router.get('/', async (req, res) => {
  try {
    const { status } = req.query;
    const filter: any = {};
    if (status) filter.status = status;
    res.json(await ReturnRequest.find(filter).sort({ createdAt: -1 }).populate('orderId', 'orderCode recipientName').populate('userId', 'fullName phone'));
  } catch (e: any) { res.status(500).json({ message: e.message }); }
});

router.patch('/:id', async (req: AuthRequest, res) => {
  try {
    const { status, adminResponse, refundAmount, pickupFee } = req.body;
    const rr = await ReturnRequest.findById(req.params.id);
    if (!rr) return res.status(404).json({ message: 'Not found' });

    const oldStatus = rr.status;
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        rr.status = status;
        rr.adminResponse = adminResponse;
        rr.processedBy = req.user._id;
        if (refundAmount !== undefined) rr.refundAmount = refundAmount;
        if (pickupFee !== undefined) rr.pickupFee = pickupFee;

        // If approved, restore stock and refund (only if it was not already approved)
        if (status === 'approved' && oldStatus !== 'approved') {
          const order = await Order.findById(rr.orderId).session(session);
          if (order) {
            // Khôi phục tồn kho
            for (const item of order.items) {
              await Book.findByIdAndUpdate(item.bookId, { $inc: { stockQuantity: item.quantity, soldQuantity: -item.quantity } }, { session });
            }

            // Hoàn tiền
            let totalRefunded = 0;
            if (order.paymentStatus === 'paid' && order.paymentMethod !== 'cod') {
              if (order.walletBonusUsed > 0 || order.walletPrincipalUsed > 0) {
                const Wallet = (await import('../../models/Wallet')).default;
                const WalletTransaction = (await import('../../models/WalletTransaction')).default;
                const wallet = await Wallet.findOne({ userId: order.userId }).session(session);

                if (wallet) {
                  await Wallet.findOneAndUpdate(
                    { userId: order.userId },
                    { $inc: { bonusBalance: order.walletBonusUsed, principalBalance: order.walletPrincipalUsed } },
                    { session }
                  );

                  totalRefunded = order.walletBonusUsed + order.walletPrincipalUsed;

                  await WalletTransaction.create([{
                    walletId: wallet._id, type: 'refund', amount: totalRefunded,
                    referenceId: order._id.toString(), description: `Hoàn tiền trả hàng cho đơn ${order.orderCode}`
                  }], { session });
                }
              } else {
                totalRefunded = order.totalAmount;
              }

              order.paymentStatus = 'refunded';
              order.refundAmount = totalRefunded;
              order.refundedAt = new Date();
            }

            // Rollback điểm thành viên (Membership points)
            if (order.userId && order.pointsEarned > 0) {
              const user = await User.findById(order.userId).session(session);
              if (user) {
                const newPoints = Math.max(0, user.membershipPoints - order.pointsEarned);
                const newTier = getTierFromPoints(newPoints);
                await User.findByIdAndUpdate(order.userId, {
                  $set: { membershipPoints: newPoints, membershipTier: newTier }
                }, { session });
              }
            }

            order.status = 'returned';
            order.statusHistory.push({ fromStatus: 'successful_delivery', toStatus: 'returned', changedBy: req.user._id, note: adminResponse, changedAt: new Date() });
            await order.save({ session });

            rr.refundAmount = totalRefunded;
          }
        }

        await rr.save({ session });
      });

      res.json(rr);
    } catch (txError: any) {
      console.error('Return approval transaction failed (auto-rollback):', txError);
      res.status(500).json({ message: 'Xử lý trả hàng thất bại. Mọi thay đổi đã được hoàn tác.', error: txError.message });
    } finally {
      await session.endSession();
    }
  } catch (e: any) { res.status(500).json({ message: e.message }); }
});

export default router;
