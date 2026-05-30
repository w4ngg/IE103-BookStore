import { Router } from 'express';
import { auth } from '../../middlewares/auth';
import { requireAdmin } from '../../middlewares/role';
import Order from '../../models/Order';
import User from '../../models/User';
import Book from '../../models/Book';
import ReturnRequest from '../../models/ReturnRequest';
import Wallet from '../../models/Wallet';

const router = Router();
router.use(auth, requireAdmin);

const parseVietnamDateBoundary = (value: string, boundary: 'start' | 'end') => {
  const time = boundary === 'start' ? '00:00:00.000' : '23:59:59.999';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T${time}+07:00`)
    : new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    if (boundary === 'start') date.setHours(0, 0, 0, 0);
    else date.setHours(23, 59, 59, 999);
  }

  return date;
};

const buildDateFilter = (startDate?: string, endDate?: string) => {
  const createdAt: any = {};

  if (startDate) {
    const start = parseVietnamDateBoundary(startDate, 'start');
    if (!start) throw new Error('Ngày bắt đầu không hợp lệ');
    createdAt.$gte = start;
  }

  if (endDate) {
    const end = parseVietnamDateBoundary(endDate, 'end');
    if (!end) throw new Error('Ngày kết thúc không hợp lệ');
    createdAt.$lte = end;
  }

  if (createdAt.$gte && createdAt.$lte && createdAt.$gte > createdAt.$lte) {
    throw new Error('Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc');
  }

  return Object.keys(createdAt).length > 0 ? { createdAt } : {};
};

router.get('/', async (req, res) => {
  try {
    const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
    const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;
    const dateFilter = buildDateFilter(startDate, endDate);
    const hasDateFilter = Boolean(dateFilter.createdAt);
    const validOrderFilter = { status: { $nin: ['canceled', 'returned'] }, ...dateFilter };

    // 1. Lấy dữ liệu KPIs Tổng quan (Thực thi song song để tăng tốc)
    const [
      totalOrders,
      totalRevenueObj,
      grossProfitObj,
      totalCustomers,
      totalActiveBooks,
      orderStatusRaw,
      pendingOrders,
      deliveringOrders,
      failedDeliveries,
      pendingReturns,
      walletBalanceRaw,
    ] = await Promise.all([
      // Số lượng đơn hàng (Không tính đơn hủy)
      Order.countDocuments(validOrderFilter),
      
      // Tổng doanh thu (Không tính đơn hủy)
      Order.aggregate([
        { $match: validOrderFilter },
        { $group: { _id: null, total: { $sum: '$totalAmount' } } }
      ]),

      // Lãi gộp sau ưu đãi, không tính phí ship.
      Order.aggregate([
        { $match: validOrderFilter },
        {
          $project: {
            netMerchandiseRevenue: {
              $subtract: [
                { $subtract: [{ $ifNull: ['$subtotal', 0] }, { $ifNull: ['$productDiscount', 0] }] },
                { $ifNull: ['$membershipDiscount', 0] },
              ],
            },
            costOfGoods: {
              $sum: {
                $map: {
                  input: { $ifNull: ['$items', []] },
                  as: 'item',
                  in: {
                    $multiply: [
                      { $ifNull: ['$$item.costPrice', 0] },
                      { $ifNull: ['$$item.quantity', 0] },
                    ],
                  },
                },
              },
            },
          },
        },
        {
          $group: {
            _id: null,
            grossProfitAfterDiscount: {
              $sum: { $subtract: ['$netMerchandiseRevenue', '$costOfGoods'] },
            },
          },
        },
      ]),
      
      // Tổng khách hàng
      User.countDocuments({ role: 'user', ...dateFilter }),
      
      // Tổng sách đang bán
      Book.countDocuments({ isActive: true, ...dateFilter }),

      // Thống kê trạng thái đơn hàng (Pie Chart)
      Order.aggregate([
        ...(hasDateFilter ? [{ $match: dateFilter }] : []),
        { $group: { _id: "$status", count: { $sum: 1 } } }
      ]),

      // Các KPI vận hành cần admin xử lý nhanh
      Order.countDocuments({ status: 'pending', ...dateFilter }),
      Order.countDocuments({ status: 'delivering', ...dateFilter }),
      Order.countDocuments({ status: 'unsuccessful_delivery', ...dateFilter }),
      ReturnRequest.countDocuments({ status: 'pending', ...dateFilter }),

      // Tổng số dư ví hiện tại của khách hàng, không phụ thuộc filter thời gian.
      Wallet.aggregate([
        {
          $group: {
            _id: null,
            totalPrincipal: { $sum: '$principalBalance' },
            totalBonus: { $sum: '$bonusBalance' },
          },
        },
      ]),
    ]);

    const walletBalance = walletBalanceRaw[0] || { totalPrincipal: 0, totalBonus: 0 };

    const kpis = {
      totalOrders,
      totalRevenue: totalRevenueObj[0]?.total || 0,
      grossProfitAfterDiscount: grossProfitObj[0]?.grossProfitAfterDiscount || 0,
      totalCustomers,
      totalActiveBooks,
      pendingOrders,
      deliveringOrders,
      failedDeliveries,
      pendingReturns,
      walletPrincipalBalance: walletBalance.totalPrincipal || 0,
      walletBonusBalance: walletBalance.totalBonus || 0,
      totalWalletBalance: (walletBalance.totalPrincipal || 0) + (walletBalance.totalBonus || 0),
    };

    // Format dữ liệu trạng thái đơn hàng
    const orderStatusChart = orderStatusRaw.map((item: any) => ({
      status: item._id,
      count: item.count
    }));

    // 2. Xử lý Biểu đồ doanh thu 7 ngày qua
    const hasChartEndFromFilter = Boolean(dateFilter.createdAt?.$lte);
    const hasChartStartFromFilter = Boolean(dateFilter.createdAt?.$gte);
    const chartEnd = dateFilter.createdAt?.$lte ? new Date(dateFilter.createdAt.$lte) : new Date();
    if (!hasChartEndFromFilter) chartEnd.setHours(23, 59, 59, 999);
    
    const chartStart = dateFilter.createdAt?.$gte ? new Date(dateFilter.createdAt.$gte) : new Date(chartEnd);
    if (!hasChartStartFromFilter) {
      chartStart.setDate(chartStart.getDate() - 6);
      chartStart.setHours(0, 0, 0, 0);
    }

    const dailyRevenueRaw = await Order.aggregate([
      // B1: Lọc đơn hàng trong 7 ngày qua & Không bị hủy
      { 
        $match: { 
          createdAt: { $gte: chartStart, $lte: chartEnd },
          status: { $nin: ['canceled', 'returned'] }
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

    // Vòng lặp theo khoảng chart, mặc định 7 ngày gần nhất.
    for (let cursor = new Date(chartStart); cursor <= chartEnd; cursor.setDate(cursor.getDate() + 1)) {
      const d = new Date(cursor);
      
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
      orderStatusChart,
      filters: {
        startDate: startDate || null,
        endDate: endDate || null,
        hasDateFilter,
      },
    });

  } catch (error: any) {
    const isDateError = /Ngày/.test(error.message || '');
    res.status(isDateError ? 400 : 500).json({ message: error.message });
  }
});

export default router;
