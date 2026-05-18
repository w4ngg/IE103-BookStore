import { Router } from 'express';
import AdminLog from '../../models/AdminLog';
import { auth } from '../../middlewares/auth';
import { requireSuperAdmin } from '../../middlewares/role';

const router = Router();
router.use(auth, requireSuperAdmin);

router.get('/', async (req, res) => {
  try {
    const { page = '1', limit = '20', actionType, targetType, adminId } = req.query;
    const filter: any = {};
    if (actionType) filter.actionType = actionType;
    if (targetType) filter.targetType = targetType;
    if (adminId) filter.adminId = adminId;

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Number(limit));
    const [logs, total] = await Promise.all([
      AdminLog.find(filter).sort({ createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum).populate('adminId', 'fullName phone'),
      AdminLog.countDocuments(filter),
    ]);
    res.json({ logs, pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) } });
  } catch (e: any) { res.status(500).json({ message: e.message }); }
});

export default router;
