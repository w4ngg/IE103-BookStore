import { Router } from 'express';
import User from '../../models/User';
import bcrypt from 'bcryptjs';
import { auth } from '../../middlewares/auth';
import { requireSuperAdmin } from '../../middlewares/role';
import { logAdminAction } from '../../utils/adminLogger';

const router = Router();
router.use(auth, requireSuperAdmin);

// GET /api/admin/users — list admins
router.get('/', async (_req, res) => {
  try { res.json(await User.find({ role: { $in: ['admin', 'super_admin'] } }).select('-passwordHash -refreshToken')); }
  catch (e: any) { res.status(500).json({ message: e.message }); }
});

// POST /api/admin/user — create admin
router.post('/', async (req, res) => {
  try {
    const { phone, password, fullName } = req.body;
    if (!phone || !password) return res.status(400).json({ message: 'Số điện thoại và mật khẩu là bắt buộc' });
    const passwordHash = await bcrypt.hash(password, 10);
    const admin = await User.create({ phone, passwordHash, fullName, role: 'admin' });
    
    await logAdminAction(req, 'CREATE_ADMIN', 'User', admin._id, null, { phone: admin.phone, role: admin.role });
    
    res.status(201).json({ _id: admin._id, phone: admin.phone, fullName: admin.fullName, role: admin.role });
  } catch (e: any) { res.status(500).json({ message: e.message }); }
});

// PATCH /api/admin/user/:id — toggle active
router.patch('/:id', async (req, res) => {
  try {
    const { isActive } = req.body;
    const userToUpdate = await User.findById(req.params.id);
    if (!userToUpdate) return res.status(404).json({ message: 'User not found' });
    
    // Ngăn không cho super_admin tự khóa chính mình
    if (userToUpdate._id.toString() === (req as any).user._id.toString()) {
      return res.status(400).json({ message: 'Bạn không thể tự khóa tài khoản của chính mình' });
    }

    const oldStatus = userToUpdate.isActive;
    userToUpdate.isActive = isActive;
    await userToUpdate.save();

    await logAdminAction(req, isActive ? 'UNBAN_ADMIN' : 'BAN_ADMIN', 'User', userToUpdate._id, { isActive: oldStatus }, { isActive });

    res.json(userToUpdate);
  } catch (e: any) { res.status(500).json({ message: e.message }); }
});

// PATCH /api/admin/user/:id/role — upgrade to super_admin
router.patch('/:id/role', async (req, res) => {
  try {
    const userToUpdate = await User.findById(req.params.id);
    if (!userToUpdate) return res.status(404).json({ message: 'User not found' });
    if (userToUpdate.role === 'super_admin') return res.status(400).json({ message: 'Người dùng này đã là Super Admin' });

    userToUpdate.role = 'super_admin';
    await userToUpdate.save();

    await logAdminAction(req, 'UPGRADE_SUPER_ADMIN', 'User', userToUpdate._id, { role: 'admin' }, { role: 'super_admin' });

    res.json(userToUpdate);
  } catch (e: any) { res.status(500).json({ message: e.message }); }
});

export default router;
