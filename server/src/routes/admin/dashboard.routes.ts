import { Router } from 'express';
import { auth } from '../../middlewares/auth';
import { requireAdmin } from '../../middlewares/role';
import Order from '../../models/Order';
import User from '../../models/User';
import Book from '../../models/Book';

const router = Router();
router.use(auth, requireAdmin);

router.get('/', async (_req, res) => {
  try {
    // 1. Lấy dữ liệu KPIs Tổng quan (Thực thi song song để tăng tốc)
    const [totalOrders, totalRevenueObj, totalCustomers, totalActiveBooks, orderStatusRaw] = await Promise.all([
      // Số lượng đơn hàng (Không tính đơn hủy)
      Order.countDocuments({ status: { $nin: ['cancelled', 'returned'] } }),
      
      // Tổng doanh thu (Không tính đơn hủy)
      Order.aggregate([
        { $match: { status: { $nin: ['cancelled', 'returned'] } } },
        { $group: { _id: null, total: { $sum: '$totalAmount' } } }
      ]),
      
      // Tổng khách hàng
      User.countDocuments({ role: 'user' }),
      
      // Tổng sách đang bán
      Book.countDocuments({ isActive: true }),

      // Thống kê trạng thái đơn hàng (Pie Chart)
      Order.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } }
      ])
    ]);

    const kpis = {
      totalOrders,
      totalRevenue: totalRevenueObj[0]?.total || 0,
      totalCustomers,
      totalActiveBooks
    };

    // Format dữ liệu trạng thái đơn hàng
    const orderStatusChart = orderStatusRaw.map((item: any) => ({
      status: item._id,
      count: item.count
    }));

    // 2. Xử lý Biểu đồ doanh thu 7 ngày qua
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const dailyRevenueRaw = await Order.aggregate([
      // B1: Lọc đơn hàng trong 7 ngày qua & Không bị hủy
      { 
        $match: { 
          createdAt: { $gte: sevenDaysAgo, $lte: today },
          status: { $nin: ['cancelled', 'returned'] }
        } 
      },
      // B2: Ép kiểu ngày giờ (timezone Việt Nam) và gom nhóm tính tổng tiền
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Ho_Chi_Minh" } },
          revenue: { $sum: "$totalAmount" },
          ordersCount: { $sum: 1 }
        }
      },
      // B3: Sắp xếp theo ngày tăng dần
      { $sort: { "_id": 1 } }
    ]);

    // 3. Giải quyết bài toán "Ngày Trắng" (Fill Missing Dates)
    const revenueChart = [];
    const rawDataMap = new Map(dailyRevenueRaw.map(item => [item._id, item]));

    // Vòng lặp từ ngày (today - 6) đến today
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      
      // Format ngày giống hệt với output của MongoDB Aggregate: YYYY-MM-DD
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dateString = `${year}-${month}-${day}`;
      
      // Ngày tháng hiện trên UI (VD: 14/05)
      const displayLabel = `${day}/${month}`;

      if (rawDataMap.has(dateString)) {
        const item = rawDataMap.get(dateString);
        revenueChart.push({
          date: displayLabel,
          revenue: item.revenue,
          orders: item.ordersCount
        });
      } else {
        // Ngày bị khuyết -> Bơm số 0 vào
        revenueChart.push({
          date: displayLabel,
          revenue: 0,
          orders: 0
        });
      }
    }

    res.json({
      kpis,
      revenueChart,
      orderStatusChart
    });

  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
