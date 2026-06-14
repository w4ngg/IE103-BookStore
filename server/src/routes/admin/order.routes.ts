import { Router } from 'express';
import mongoose from 'mongoose';
import Order from '../../models/Order';
import Book from '../../models/Book';
import User from '../../models/User';
import Wallet from '../../models/Wallet';
import WalletTransaction from '../../models/WalletTransaction';
import VoucherUsage from '../../models/VoucherUsage';
import FlashSale from '../../models/FlashSale';
import { auth, AuthRequest } from '../../middlewares/auth';
import { requireAdmin } from '../../middlewares/role';
import { logAdminAction } from '../../utils/adminLogger';

const router = Router();
router.use(auth, requireAdmin);

const ORDER_TRANSITIONS: Record<string, string[]> = {
  pending: ['prepare_to_deliver', 'canceled'],
  prepare_to_deliver: ['delivering', 'canceled'],
  delivering: ['successful_delivery', 'unsuccessful_delivery', 'canceled'],
  unsuccessful_delivery: ['delivering', 'canceled'],
  successful_delivery: [],
  canceled: [],
  returned: [],
};

const ORDER_STATUSES = new Set([
  'pending',
  'prepare_to_deliver',
  'delivering',
  'successful_delivery',
  'unsuccessful_delivery',
  'canceled',
  'returned',
]);

const releaseFlashSaleQuantity = async (item: any, session: mongoose.ClientSession) => {
  if (!item.flashSaleId) return;

  await FlashSale.updateOne(
    {
      _id: item.flashSaleId,
      items: {
        $elemMatch: {
          bookId: item.bookId,
          soldCount: { $gte: item.quantity },
        },
      },
    },
    { $inc: { 'items.$.soldCount': -item.quantity } },
    { session }
  );
};

const releaseVoucherUsage = async (order: any, session: mongoose.ClientSession) => {
  if (!order.userId) return;

  const voucherIds = [order.productVoucherId, order.shippingVoucherId].filter(Boolean);
  for (const voucherId of voucherIds) {
    await VoucherUsage.findOneAndUpdate(
      { userId: order.userId, voucherId, usedCount: { $gt: 0 } },
      { $inc: { usedCount: -1 } },
      { session }
    );
  }
};

const restoreOrderStock = async (order: any, session: mongoose.ClientSession) => {
  for (const item of order.items) {
    await Book.findByIdAndUpdate(item.bookId, {
      $inc: { stockQuantity: item.quantity, soldQuantity: -item.quantity },
    }, { session });
    await releaseFlashSaleQuantity(item, session);
  }
};

const refundOrderToWallet = async (order: any, refundAmount: number, session: mongoose.ClientSession) => {
  if (refundAmount <= 0 || !order.userId || order.paymentMethod === 'cod') return;

  const wallet = await Wallet.findOne({ userId: order.userId }).session(session);
  if (!wallet) return;

  const bonusRefund = Math.min(order.walletBonusUsed || 0, refundAmount);
  const principalRefund = refundAmount - bonusRefund;
  await Wallet.findOneAndUpdate(
    { _id: wallet._id, userId: order.userId },
    { $inc: { bonusBalance: bonusRefund, principalBalance: principalRefund } },
    { session }
  );

  await WalletTransaction.create([{
    walletId: wallet._id,
    type: 'refund',
    amount: refundAmount,
    referenceId: order._id.toString(),
    description: `Hoàn tiền đơn hàng ${order.orderCode}`,
  }], { session });
};

const calculateCancelRefund = (order: any) => {
  if (order.paymentStatus !== 'paid') return 0;
  if (order.status === 'delivering') {
    return order.totalAmount - (order.shippingFee - order.shippingDiscount);
  }
  return order.totalAmount;
};

// GET /api/admin/orders
router.get('/', async (req, res) => {
  try {
    const { status, paymentMethod, type, page = '1', limit = '20', search } = req.query;
    const filter: any = {};
    if (status) filter.status = status;
    if (paymentMethod) filter.paymentMethod = paymentMethod;
    if (type === 'guest') filter.userId = null;
    if (type === 'user') filter.userId = { $ne: null };
    if (search) filter.$or = [{ orderCode: { $regex: search, $options: 'i' } }, { recipientPhone: { $regex: search } }];

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Number(limit));
    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum).populate('userId', 'fullName phone'),
      Order.countDocuments(filter),
    ]);
    res.json({ orders, pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) } });
  } catch (e: any) { res.status(500).json({ message: e.message }); }
});

// GET /api/admin/orders/stats
router.get('/stats', async (_req, res) => {
  try {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const [todayOrders, todayRevenue, pending, delivering] = await Promise.all([
      Order.countDocuments({ createdAt: { $gte: today } }),
      Order.aggregate(
        [{ $match: { createdAt: { $gte: today }, 
          status: { $ne: 'canceled' } } }, 
          { $group: { _id: null, total: { $sum: '$totalAmount' } } }]),
      Order.countDocuments({ status: 'pending' }),
      Order.countDocuments({ status: 'delivering' }),
    ]);
    res.json({ todayOrders, todayRevenue: todayRevenue[0]?.total || 0, pending, delivering });
  } catch (e: any) { res.status(500).json({ message: e.message }); }
});

// GET /api/admin/orders/:id
router.get('/:id', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate('userId', 'fullName phone membershipTier');
    if (!order) return res.status(404).json({ message: 'Đơn hàng không tồn tại' });
    res.json(order);
  } catch (e: any) { res.status(500).json({ message: e.message }); }
});

// PATCH /api/admin/orders/:id/status
router.patch('/:id/status', async (req: AuthRequest, res) => {
  try {
    const { status, note } = req.body;

    if (!ORDER_STATUSES.has(status)) {
      return res.status(400).json({ message: 'Trạng thái đơn hàng không hợp lệ' });
    }
    if (status === 'returned') {
      return res.status(400).json({ message: 'Không thể chuyển trạng thái đơn hàng sang trả hàng trực tiếp. Trạng thái này chỉ được cập nhật tự động khi phê duyệt yêu cầu trả hàng.' });
    }

    // =====================================================
    // TRANSACTION: Cập nhật điểm thành viên / khôi phục kho + Cập nhật đơn
    // =====================================================
    const session = await mongoose.startSession();
    let updatedOrder: any = null;
    let previousStatus: string | null = null;

    try {
      await session.withTransaction(async () => {
        const order = await Order.findById(req.params.id).session(session);
        if (!order) throw new Error('Đơn hàng không tồn tại');

        const oldStatus = order.status;
        previousStatus = oldStatus;
        const allowedNextStatuses = ORDER_TRANSITIONS[oldStatus] || [];
        if (!allowedNextStatuses.includes(status)) {
          throw new Error(`Không thể chuyển trạng thái từ "${oldStatus}" sang "${status}"`);
        }

        const orderUpdate: any = {
          $set: { status },
          $push: {
            statusHistory: {
              fromStatus: oldStatus,
              toStatus: status,
              changedBy: req.user._id,
              note,
              changedAt: new Date(),
            },
          },
        };

        if (status === 'successful_delivery' && order.paymentMethod === 'cod' && order.paymentStatus !== 'paid') {
          orderUpdate.$set.paymentStatus = 'paid';
        }

        if (status === 'successful_delivery' && order.userId && (order.pointsEarned || 0) === 0) {
          const pointsEarned = Math.floor(order.totalAmount / 10000);
          const user = await User.findById(order.userId).session(session);
          if (user) {
            await User.findByIdAndUpdate(order.userId, {
              $inc: { membershipPoints: pointsEarned }
            }, { session });
          }
          orderUpdate.$set.pointsEarned = pointsEarned;
        }

        if (status === 'delivering' && oldStatus === 'unsuccessful_delivery') {
          orderUpdate.$inc = { deliveryAttempt: 1 };
        }

        if (status === 'canceled') {
          const refundAmount = calculateCancelRefund(order);
          await refundOrderToWallet(order, refundAmount, session);
          await restoreOrderStock(order, session);
          await releaseVoucherUsage(order, session);

          orderUpdate.$set.refundAmount = refundAmount;
          orderUpdate.$set.refundedAt = refundAmount > 0 ? new Date() : null;
          if (refundAmount > 0) orderUpdate.$set.paymentStatus = 'refunded';
        }

        updatedOrder = await Order.findOneAndUpdate(
          { _id: order._id, status: oldStatus },
          orderUpdate,
          { session, new: true }
        );

        if (!updatedOrder) {
          throw new Error('Trạng thái đơn hàng vừa thay đổi, vui lòng tải lại');
        }
      });

      await logAdminAction(req, 'UPDATE_ORDER_STATUS', 'Order', updatedOrder._id, { status: previousStatus }, { status, note });
      res.json(updatedOrder);
    } catch (txError: any) {
      console.error('Update order status transaction failed (auto-rollback):', txError);
      const existingOrder = await Order.findById(req.params.id);
      if (!existingOrder) {
        return res.status(404).json({ message: 'Đơn hàng không tồn tại' });
      }

      const isBusinessError = /Không thể chuyển|vừa thay đổi|không hợp lệ/.test(txError.message || '');
      res.status(isBusinessError ? 400 : 500).json({ message: 'Cập nhật trạng thái thất bại. Mọi thay đổi đã được hoàn tác.', error: txError.message });
    } finally {
      await session.endSession();
    }
  } catch (e: any) { res.status(500).json({ message: e.message }); }
});

export default router;
