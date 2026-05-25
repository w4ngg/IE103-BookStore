import { Router } from 'express';
import mongoose from 'mongoose';
import Order from '../../models/Order';
import Book from '../../models/Book';
import User from '../../models/User';
import { auth, AuthRequest } from '../../middlewares/auth';
import { requireAdmin } from '../../middlewares/role';
import { getTierFromPoints } from '../../utils/helpers';
import { logAdminAction } from '../../utils/adminLogger';

const router = Router();
router.use(auth, requireAdmin);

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
      Order.aggregate([{ $match: { createdAt: { $gte: today }, status: { $ne: 'canceled' } } }, { $group: { _id: null, total: { $sum: '$totalAmount' } } }]),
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
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Đơn hàng không tồn tại' });

    if (order.status === 'canceled' || order.status === 'returned') {
      return res.status(400).json({ message: 'Không thể thay đổi trạng thái của đơn hàng đã hủy hoặc đã trả' });
    }

    if (status === 'returned') {
      return res.status(400).json({ message: 'Không thể chuyển trạng thái đơn hàng sang trả hàng trực tiếp. Trạng thái này chỉ được cập nhật tự động khi phê duyệt yêu cầu trả hàng.' });
    }

    // =====================================================
    // TRANSACTION: Cập nhật điểm thành viên / khôi phục kho + Cập nhật đơn
    // =====================================================
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const oldStatus = order.status;
        order.status = status;
        order.statusHistory.push({ fromStatus: oldStatus, toStatus: status, changedBy: req.user._id, note, changedAt: new Date() });

        // Nếu thanh toán COD và giao thành công -> Đánh dấu là đã thu tiền
        if (status === 'successful_delivery' && order.paymentMethod === 'cod' && order.paymentStatus !== 'paid') {
          order.paymentStatus = 'paid';
        }

        // Nếu giao thành công → cộng điểm thành viên
        if (status === 'successful_delivery' && order.userId) {
          const pointsEarned = Math.floor(order.totalAmount / 10000);
          order.pointsEarned = pointsEarned;
          const user = await User.findById(order.userId).session(session);
          if (user) {
            const newPoints = user.membershipPoints + pointsEarned;
            const newTier = getTierFromPoints(newPoints);
            await User.findByIdAndUpdate(order.userId, {
              $inc: { membershipPoints: pointsEarned },
              $set: { membershipTier: newTier }
            }, { session });
          }
        }

        // Rollback điểm thành viên nếu hủy hoặc trả hàng đơn đã giao thành công
        if ((status === 'canceled' || status === 'returned') && oldStatus === 'successful_delivery' && order.userId && order.pointsEarned > 0) {
          const user = await User.findById(order.userId).session(session);
          if (user) {
            const newPoints = Math.max(0, user.membershipPoints - order.pointsEarned);
            const newTier = getTierFromPoints(newPoints);
            await User.findByIdAndUpdate(order.userId, {
              $set: { membershipPoints: newPoints, membershipTier: newTier }
            }, { session });
          }
        }

        // Nếu giao lại, tăng số lần giao
        if (status === 'delivering' && oldStatus === 'unsuccessful_delivery') {
          order.deliveryAttempt += 1;
        }

        // Nếu hủy hoặc trả hàng, khôi phục tồn kho (chỉ chạy khi trạng thái thay đổi)
        if ((status === 'canceled' && oldStatus !== 'canceled') || (status === 'returned' && oldStatus !== 'returned')) {
          for (const item of order.items) {
            await Book.findByIdAndUpdate(item.bookId, { $inc: { stockQuantity: item.quantity, soldQuantity: -item.quantity } }, { session });
          }
        }

        await order.save({ session });
      });

      await logAdminAction(req, 'UPDATE_ORDER_STATUS', 'Order', order._id, { status: order.statusHistory[order.statusHistory.length - 1]?.fromStatus }, { status, note });
      res.json(order);
    } catch (txError: any) {
      console.error('Update order status transaction failed (auto-rollback):', txError);
      res.status(500).json({ message: 'Cập nhật trạng thái thất bại. Mọi thay đổi đã được hoàn tác.', error: txError.message });
    } finally {
      await session.endSession();
    }
  } catch (e: any) { res.status(500).json({ message: e.message }); }
});

export default router;
