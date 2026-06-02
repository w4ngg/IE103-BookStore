import { Router } from 'express';
import mongoose from 'mongoose';
import User from '../../models/User';
import GuestSession from '../../models/GuestSession';
import Order from '../../models/Order';
import Wallet from '../../models/Wallet';
import Category from '../../models/Category';
import { auth } from '../../middlewares/auth';
import { requireAdmin } from '../../middlewares/role';
import { logAdminAction } from '../../utils/adminLogger';

const router = Router();
router.use(auth, requireAdmin);

router.get('/users', async (req, res) => {
  try {
    const { page = '1', limit = '20', search } = req.query;
    const filter: any = { role: 'user' };
    if (search) filter.$or = [{ fullName: { $regex: search, $options: 'i' } }, { phone: { $regex: search } }];
    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Number(limit));
    const [users, total] = await Promise.all([
      User.find(filter).select('-passwordHash -refreshToken').sort({ createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum),
      User.countDocuments(filter),
    ]);
    res.json({ users, pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) } });
  } catch (e: any) { res.status(500).json({ message: e.message }); }
});

router.get('/guests', async (_req, res) => {
  try { res.json(await GuestSession.find().sort({ createdAt: -1 }).limit(50)); }
  catch (e: any) { res.status(500).json({ message: e.message }); }
});

router.get('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-passwordHash -refreshToken');
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Lấy thông tin thống kê đơn hàng (Số đơn thành công & Tổng tiền đã chi)
    // Chỉ tính các đơn đã hoàn thành (delivered) hoặc ít nhất là đã thanh toán (paid) nếu muốn
    // Tạm tính tổng theo status != 'canceled'
    const orders = await Order.find({ userId: user._id });
    
    const validOrders = orders.filter(o => o.status !== 'canceled' && o.status !== 'returned');
    const totalOrders = validOrders.length;
    const totalSpent = validOrders.reduce((sum, o) => sum + o.totalAmount, 0);

    // Lấy số dư ví
    const wallet = await Wallet.findOne({ userId: user._id });
    const preferenceIds = (user.preferences || []).filter(id => mongoose.isValidObjectId(id));
    const preferenceCategories = await Category.find({
      _id: { $in: preferenceIds },
      isActive: true,
    }).select('name slug').lean();

    res.json({
      ...user.toObject(),
      preferences: preferenceCategories.map(c => c.name),
      preferenceCategories,
      totalOrders,
      totalSpent,
      walletBalance: wallet ? (wallet.principalBalance + wallet.bonusBalance) : 0,
      walletInfo: wallet
    });
  } catch (e: any) { res.status(500).json({ message: e.message }); }
});

router.put('/users/:id/status', async (req, res) => {
  try {
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') return res.status(400).json({ message: 'isActive must be a boolean' });

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.role !== 'user') return res.status(403).json({ message: 'Cannot ban admin accounts here' });

    const oldStatus = user.isActive;
    user.isActive = isActive;
    await user.save();

    const actionType = isActive ? 'UNBAN_USER' : 'BAN_USER';
    await logAdminAction(req, actionType, 'User', user._id, { isActive: oldStatus }, { isActive });

    res.json({ message: isActive ? 'Đã mở khóa tài khoản' : 'Đã khóa tài khoản', user });
  } catch (e: any) { res.status(500).json({ message: e.message }); }
});

export default router;
