import { Router } from 'express';
import mongoose from 'mongoose';
import ReturnRequest from '../../models/ReturnRequest';
import Order from '../../models/Order';
import Book from '../../models/Book';
import User from '../../models/User';
import Wallet from '../../models/Wallet';
import WalletTransaction from '../../models/WalletTransaction';
import { auth, AuthRequest } from '../../middlewares/auth';
import { requireAdmin } from '../../middlewares/role';

const router = Router();
router.use(auth, requireAdmin);

const RETURN_REQUEST_STATUSES = new Set(['approved', 'rejected', 'completed']);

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

    if (!RETURN_REQUEST_STATUSES.has(status)) {
      return res.status(400).json({ message: 'Trạng thái yêu cầu trả hàng không hợp lệ' });
    }

    const session = await mongoose.startSession();
    let updatedReturnRequest: any = null;

    try {
      await session.withTransaction(async () => {
        const requestUpdate: any = {
          $set: {
            status,
            adminResponse,
            processedBy: req.user._id,
          },
        };
        if (refundAmount !== undefined) requestUpdate.$set.refundAmount = refundAmount;
        if (pickupFee !== undefined) requestUpdate.$set.pickupFee = pickupFee;

        const expectedStatus = status === 'completed' ? 'approved' : 'pending';
        const rr = await ReturnRequest.findOneAndUpdate(
          { _id: req.params.id, status: expectedStatus },
          requestUpdate,
          { session, new: true }
        );

        if (!rr) {
          const existingRequest = await ReturnRequest.findById(req.params.id).session(session);
          if (!existingRequest) throw new Error('Yêu cầu trả hàng không tồn tại');
          throw new Error(`Không thể chuyển yêu cầu trả hàng từ "${existingRequest.status}" sang "${status}"`);
        }

        updatedReturnRequest = rr;

        // If approved, restore stock and refund exactly once.
        if (status === 'approved') {
          const order = await Order.findOne({ _id: rr.orderId, status: 'successful_delivery' }).session(session);
          if (!order) {
            throw new Error('Đơn hàng không còn ở trạng thái có thể trả hàng');
          }

          // Khôi phục tồn kho
          for (const item of order.items) {
            await Book.findByIdAndUpdate(item.bookId, { $inc: { stockQuantity: item.quantity, soldQuantity: -item.quantity } }, { session });
          }

          // Hoàn tiền
          let totalRefunded = 0;
          if (order.paymentStatus === 'paid' && order.paymentMethod !== 'cod') {
            if (order.walletBonusUsed > 0 || order.walletPrincipalUsed > 0) {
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
          }

          // Rollback điểm thành viên (Membership points)
          if (order.userId && order.pointsEarned > 0) {
            const user = await User.findById(order.userId).session(session);
            if (user) {
              const newPoints = Math.max(0, user.membershipPoints - order.pointsEarned);
              await User.findByIdAndUpdate(order.userId, {
                $set: { membershipPoints: newPoints }
              }, { session });
            }
          }

          const orderUpdate: any = {
            $set: {
              status: 'returned',
              refundAmount: totalRefunded,
              refundedAt: totalRefunded > 0 ? new Date() : order.refundedAt,
            },
            $push: {
              statusHistory: {
                fromStatus: 'successful_delivery',
                toStatus: 'returned',
                changedBy: req.user._id,
                note: adminResponse,
                changedAt: new Date(),
              },
            },
          };

          if (totalRefunded > 0) orderUpdate.$set.paymentStatus = 'refunded';

          const returnedOrder = await Order.findOneAndUpdate(
            { _id: order._id, status: 'successful_delivery' },
            orderUpdate,
            { session, new: true }
          );

          if (!returnedOrder) {
            throw new Error('Trạng thái đơn hàng vừa thay đổi, vui lòng tải lại');
          }

          updatedReturnRequest = await ReturnRequest.findByIdAndUpdate(
            rr._id,
            { $set: { refundAmount: totalRefunded } },
            { session, new: true }
          );
        }
      });

      res.json(updatedReturnRequest);
    } catch (txError: any) {
      console.error('Return approval transaction failed (auto-rollback):', txError);
      const isNotFound = /không tồn tại/i.test(txError.message || '');
      const isBusinessError = /Không thể chuyển|không còn|vừa thay đổi/i.test(txError.message || '');
      res.status(isNotFound ? 404 : (isBusinessError ? 400 : 500)).json({ message: 'Xử lý trả hàng thất bại. Mọi thay đổi đã được hoàn tác.', error: txError.message });
    } finally {
      await session.endSession();
    }
  } catch (e: any) { res.status(500).json({ message: e.message }); }
});

export default router;
