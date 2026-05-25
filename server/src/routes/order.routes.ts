import { Router } from 'express';
import mongoose from 'mongoose';
import Order from '../models/Order';
import Book from '../models/Book';
import Cart from '../models/Cart';
import Voucher from '../models/Voucher';
import Wallet from '../models/Wallet';
import WalletTransaction from '../models/WalletTransaction';
import ReturnRequest from '../models/ReturnRequest';
import User from '../models/User';
import FlashSale from '../models/FlashSale';
import { auth, optionalAuth, AuthRequest } from '../middlewares/auth';
import { generateOrderCode, getMembershipDiscount, isTierEligible, getTierFromPoints } from '../utils/helpers';
import { applyFlashSale } from '../utils/flashSaleHelper';
import rateLimit from 'express-rate-limit';

const router = Router();

// Rate limit for guest order tracking
const trackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { message: 'Quá nhiều lần thử. Vui lòng thử lại sau 15 phút.' },
});

// POST /api/orders/checkout — Place order
router.post('/checkout', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const {
      recipientName, recipientPhone, recipientEmail, recipientAddress,
      paymentMethod, customerNote,
      productVoucherCode, shippingVoucherCode,
    } = req.body;

    if (!recipientName || !recipientPhone || !recipientAddress || !paymentMethod) {
      return res.status(400).json({ message: 'Thiếu thông tin giao hàng' });
    }

    // Find cart
    let cart;
    if (req.user) {
      cart = await Cart.findOne({ userId: req.user._id }).populate('items.bookId');
    } else if (req.sessionToken) {
      cart = await Cart.findOne({ sessionToken: req.sessionToken }).populate('items.bookId');
    }

    if (!cart || cart.items.length === 0) {
      return res.status(400).json({ message: 'Giỏ hàng trống' });
    }

    // Apply flash sale prices before validation
    await applyFlashSale(cart.items, (item) => item.bookId);

    // Validate stock and build order items
    const orderItems: any[] = [];
    let subtotal = 0; // A'

    for (const item of cart.items) {
      const book = item.bookId as any;
      if (!book || !book.isActive) {
        return res.status(400).json({ message: `Sách "${book?.title || 'unknown'}" không còn khả dụng` });
      }
      if (book.stockQuantity < item.quantity) {
        return res.status(400).json({ message: `"${book.title}" không đủ tồn kho (còn ${book.stockQuantity})` });
      }

      const lineTotal = book.finalPrice * item.quantity;
      subtotal += lineTotal;

      orderItems.push({
        bookId: book._id,
        bookTitle: book.title,
        bookCoverUrl: book.coverImageUrl,
        listPrice: book.listPrice,
        discountPercent: book.discountPercent,
        finalPrice: book.finalPrice,
        costPrice: book.costPrice,
        flashSaleId: book.flashSaleId || null,
        quantity: item.quantity,
        lineTotal,
      });
    }

    // Apply vouchers
    let productDiscount = 0;  // A''
    let shippingDiscount = 0;  // C''
    let productVoucherId = null;
    let shippingVoucherId = null;

    const userTier = req.user?.membershipTier || 'than_thiet';

    const checkVoucherEligibility = async (voucher: any) => {
      if (!voucher || !voucher.isActive || new Date() < voucher.validFrom || new Date() > voucher.validTo) return false;
      if (!isTierEligible(userTier, voucher.minMembershipTier)) return false;
      if (voucher.totalQuantity && voucher.usedCount >= voucher.totalQuantity) return false;
      
      if (voucher.maxUsesPerUser && req.user) {
        const usageCount = await Order.countDocuments({
          userId: req.user._id,
          status: { $ne: 'canceled' },
          $or: [{ productVoucherId: voucher._id }, { shippingVoucherId: voucher._id }]
        });
        if (usageCount >= voucher.maxUsesPerUser) {
           return false; // User has exceeded limit
        }
      }
      return true;
    };

    if (productVoucherCode) {
      const voucher = await Voucher.findOne({ code: productVoucherCode.toUpperCase(), type: 'product', isActive: true });
      if (await checkVoucherEligibility(voucher) && subtotal >= voucher!.minOrderValue) {
        if (voucher!.discountType === 'percent') {
          productDiscount = Math.round(subtotal * voucher!.discountValue / 100);
          if (voucher!.maxDiscountAmount) productDiscount = Math.min(productDiscount, voucher!.maxDiscountAmount);
        } else {
          productDiscount = voucher!.discountValue;
        }
        productVoucherId = voucher!._id;
      } else if (voucher) {
        return res.status(400).json({ message: 'Voucher sản phẩm không hợp lệ, chưa đạt điều kiện hoặc đã hết lượt dùng' });
      }
    }

    const A = subtotal - productDiscount;
    const shippingFee = 30000; // Fixed demo shipping fee

    if (shippingVoucherCode) {
      const voucher = await Voucher.findOne({ code: shippingVoucherCode.toUpperCase(), type: 'shipping', isActive: true });
      if (await checkVoucherEligibility(voucher) && A >= voucher!.minOrderValue) {
        if (voucher!.discountType === 'percent') {
          shippingDiscount = Math.round(shippingFee * voucher!.discountValue / 100);
          if (voucher!.maxDiscountAmount) shippingDiscount = Math.min(shippingDiscount, voucher!.maxDiscountAmount);
        } else {
          shippingDiscount = Math.min(voucher!.discountValue, shippingFee);
        }
        shippingVoucherId = voucher!._id;
      } else if (voucher) {
        return res.status(400).json({ message: 'Voucher vận chuyển không hợp lệ, chưa đạt điều kiện hoặc đã hết lượt dùng' });
      }
    }

    // Membership discount B = X% * A
    let membershipDiscount = 0;
    if (req.user) {
      const discountPercent = getMembershipDiscount(req.user.membershipTier);
      membershipDiscount = Math.round(A * discountPercent / 100);
    }

    const C = shippingFee - shippingDiscount;
    const totalAmount = A - membershipDiscount + C;

    // Payment validation (Pre-check BEFORE transaction)
    const orderId = new mongoose.Types.ObjectId();
    let walletBonusUsed = 0;
    let walletPrincipalUsed = 0;
    let paymentStatus: 'pending' | 'paid' = 'pending';

    if (paymentMethod === 'wallet') {
      if (!req.user) return res.status(400).json({ message: 'Chỉ user đăng nhập mới dùng được ví' });
      const wallet = await Wallet.findOne({ userId: req.user._id });
      if (!wallet || wallet.principalBalance + wallet.bonusBalance < totalAmount) {
        return res.status(400).json({ message: 'Số dư ví không đủ' });
      }
      // Calculate amounts to deduct (bonus first, then principal)
      walletBonusUsed = Math.min(wallet.bonusBalance, totalAmount);
      walletPrincipalUsed = totalAmount - walletBonusUsed;
      paymentStatus = 'paid';
    }

    if (paymentMethod === 'vnpay' && !req.user && !recipientEmail) {
      return res.status(400).json({ message: 'Guest thanh toán VNPAY cần nhập email để hoàn tiền khi cần' });
    }

    // =====================================================
    // BẮT ĐẦU TRANSACTION: Tất cả thao tác ghi dữ liệu
    // được bọc trong Transaction. Nếu bất kỳ bước nào lỗi,
    // toàn bộ sẽ tự động ROLLBACK (hoàn tác).
    // =====================================================
    const session = await mongoose.startSession();
    let createdOrder: any;

    try {
      await session.withTransaction(async () => {
        // Bước 1: Trừ tiền ví (nếu thanh toán bằng ví)
        if (paymentMethod === 'wallet') {
          await Wallet.findOneAndUpdate(
            { userId: req.user._id },
            { $inc: { bonusBalance: -walletBonusUsed, principalBalance: -walletPrincipalUsed } },
            { session }
          );

          const userWallet = await Wallet.findOne({ userId: req.user._id }).session(session);
          if (walletBonusUsed > 0) {
            await WalletTransaction.create([{ walletId: userWallet!._id, type: 'spend_bonus', amount: -walletBonusUsed, referenceId: orderId.toString(), description: 'Thanh toán đơn hàng' }], { session });
          }
          if (walletPrincipalUsed > 0) {
            await WalletTransaction.create([{ walletId: userWallet!._id, type: 'spend_principal', amount: -walletPrincipalUsed, referenceId: orderId.toString(), description: 'Thanh toán đơn hàng' }], { session });
          }
        }

        // Bước 2: Tạo đơn hàng
        const [order] = await Order.create([{
          _id: orderId,
          orderCode: generateOrderCode(),
          userId: req.user?._id || null,
          sessionToken: !req.user ? req.sessionToken : null,
          recipientName,
          recipientPhone,
          recipientEmail: recipientEmail || req.user?.email || null,
          recipientAddress,
          subtotal,
          productDiscount,
          membershipDiscount,
          shippingFee,
          shippingDiscount,
          totalAmount,
          productVoucherId,
          shippingVoucherId,
          paymentMethod,
          walletBonusUsed,
          walletPrincipalUsed,
          paymentStatus,
          status: paymentMethod === 'vnpay' ? 'pending' : (paymentMethod === 'wallet' ? 'prepare_to_deliver' : 'pending'),
          customerNote,
          items: orderItems,
          statusHistory: [{ toStatus: 'pending', note: 'Đặt hàng thành công' }],
        }], { session });

        createdOrder = order;

        // Bước 3: Trừ tồn kho và tăng lượt bán Flash Sale (nếu có) với kiểm tra Race Condition
        for (const item of orderItems) {
          const updatedBook = await Book.findOneAndUpdate(
            { _id: item.bookId, stockQuantity: { $gte: item.quantity } },
            { $inc: { stockQuantity: -item.quantity, soldQuantity: item.quantity } },
            { session, new: true }
          );

          if (!updatedBook) {
            throw new Error(`Sản phẩm "${item.bookTitle}" đã hết hàng hoặc không đủ số lượng trong kho.`);
          }

          if (item.flashSaleId) {
            await FlashSale.findOneAndUpdate(
              { _id: item.flashSaleId, "items.bookId": item.bookId },
              { $inc: { "items.$.soldCount": item.quantity } },
              { session }
            );
          }
        }

        // Bước 4: Tăng lượt sử dụng voucher với kiểm tra Race Condition
        const checkAndIncVoucher = async (vId: mongoose.Types.ObjectId, vName: string) => {
          const v = await Voucher.findById(vId).session(session);
          if (v && v.totalQuantity) {
            const updated = await Voucher.findOneAndUpdate(
              { _id: vId, usedCount: { $lt: v.totalQuantity } },
              { $inc: { usedCount: 1 } },
              { session }
            );
            if (!updated) throw new Error(`Voucher ${vName} đã hết lượt sử dụng.`);
          } else if (v) {
            await Voucher.findByIdAndUpdate(vId, { $inc: { usedCount: 1 } }, { session });
          }
        };

        if (productVoucherId) await checkAndIncVoucher(productVoucherId, 'sản phẩm');
        if (shippingVoucherId) await checkAndIncVoucher(shippingVoucherId, 'vận chuyển');

        // Bước 5: Xóa giỏ hàng
        cart.items = [];
        await cart.save({ session });
      });
      // =====================================================
      // KẾT THÚC TRANSACTION: Nếu chạy đến đây = TẤT CẢ THÀNH CÔNG
      // =====================================================

      res.status(201).json({
        message: 'Đặt hàng thành công',
        order: {
          _id: createdOrder._id,
          orderCode: createdOrder.orderCode,
          totalAmount: createdOrder.totalAmount,
          status: createdOrder.status,
          paymentMethod: createdOrder.paymentMethod,
          paymentStatus: createdOrder.paymentStatus,
        },
      });
    } catch (txError: any) {
      // Transaction tự động ROLLBACK: Ví được hoàn tiền, tồn kho phục hồi, đơn hàng bị xóa
      console.error('Checkout transaction failed (auto-rollback):', txError);
      res.status(500).json({ message: 'Đặt hàng thất bại. Mọi thay đổi đã được hoàn tác.', error: txError.message });
    } finally {
      await session.endSession();
    }
  } catch (error: any) {
    console.error('Checkout error:', error);
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// GET /api/orders — User's orders (auth required)
router.get('/', auth, async (req: AuthRequest, res) => {
  try {
    const { status, page = '1', limit = '10' } = req.query;
    const filter: any = { userId: req.user._id };
    if (status) filter.status = status;

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(50, Number(limit));

    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum),
      Order.countDocuments(filter),
    ]);

    res.json({ orders, pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) } });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// POST /api/orders/track — Guest order tracking
router.post('/track', trackLimiter, async (req, res) => {
  try {
    const { orderCode, recipientPhone } = req.body;
    if (!orderCode || !recipientPhone) {
      return res.status(400).json({ message: 'Vui lòng nhập mã đơn hàng và số điện thoại' });
    }

    const order = await Order.findOne({ orderCode, recipientPhone, userId: null });
    if (!order) {
      return res.status(404).json({ message: 'Không tìm thấy đơn hàng. Vui lòng kiểm tra lại mã đơn và số điện thoại.' });
    }

    res.json(order);
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// GET /api/orders/:id — Order detail
router.get('/:id', auth, async (req: AuthRequest, res) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, userId: req.user._id });
    if (!order) return res.status(404).json({ message: 'Đơn hàng không tồn tại' });

    // Check return request
    const returnRequest = await ReturnRequest.findOne({ orderId: order._id });

    res.json({ order, returnRequest });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// POST /api/orders/:id/cancel — Cancel order
router.post('/:id/cancel', optionalAuth, async (req: AuthRequest, res) => {
  try {
    let order;
    if (req.user) {
      order = await Order.findOne({ _id: req.params.id, userId: req.user._id });
    } else {
      // Guest cancel via orderCode + phone (passed in body)
      const { orderCode, recipientPhone } = req.body;
      order = await Order.findOne({ _id: req.params.id, orderCode, recipientPhone, userId: null });
    }

    if (!order) return res.status(404).json({ message: 'Đơn hàng không tồn tại' });

    const cancelableStatuses = ['pending', 'prepare_to_deliver', 'delivering'];
    if (!cancelableStatuses.includes(order.status)) {
      return res.status(400).json({ message: 'Không thể hủy đơn hàng ở trạng thái hiện tại' });
    }

    // Calculate refund
    let refundAmount = 0;
    if (order.paymentStatus === 'paid') {
      if (order.status === 'delivering') {
        // Refund = totalAmount - C (shipping after discount)
        const C = order.shippingFee - order.shippingDiscount;
        refundAmount = order.totalAmount - C;
      } else {
        refundAmount = order.totalAmount;
      }
    }

    // =====================================================
    // TRANSACTION: Hoàn tiền + Khôi phục kho + Cập nhật đơn
    // =====================================================
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        // Bước 1: Hoàn tiền vào ví (nếu thanh toán không phải COD)
        if (refundAmount > 0 && req.user && order.paymentMethod !== 'cod') {
          const wallet = await Wallet.findOne({ userId: req.user._id });
          if (wallet) {
            const bonusRefund = Math.min(order.walletBonusUsed, refundAmount);
            const principalRefund = refundAmount - bonusRefund;
            await Wallet.findOneAndUpdate(
              { userId: req.user._id },
              { $inc: { bonusBalance: bonusRefund, principalBalance: principalRefund } },
              { session }
            );

            await WalletTransaction.create([{
              walletId: wallet._id, type: 'refund', amount: refundAmount,
              referenceId: order._id.toString(), description: `Hoàn tiền đơn hàng ${order.orderCode}`,
            }], { session });
          }
        }

        // Bước 2: Khôi phục tồn kho
        for (const item of order.items) {
          await Book.findByIdAndUpdate(item.bookId, {
            $inc: { stockQuantity: item.quantity, soldQuantity: -item.quantity },
          }, { session });
        }

        // Bước 3: Cập nhật trạng thái đơn hàng
        const oldStatus = order.status;
        order.status = 'canceled';
        order.refundAmount = refundAmount;
        order.refundedAt = refundAmount > 0 ? new Date() : undefined;
        if (refundAmount > 0) order.paymentStatus = 'refunded';
        order.statusHistory.push({
          fromStatus: oldStatus,
          toStatus: 'canceled',
          note: refundAmount > 0 ? `Hoàn tiền ${refundAmount.toLocaleString()}đ` : 'Hủy đơn COD',
          changedAt: new Date(),
        });
        await order.save({ session });
      });

      res.json({ message: 'Hủy đơn hàng thành công', order });
    } catch (txError: any) {
      console.error('Cancel order transaction failed (auto-rollback):', txError);
      res.status(500).json({ message: 'Hủy đơn thất bại. Mọi thay đổi đã được hoàn tác.', error: txError.message });
    } finally {
      await session.endSession();
    }
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// POST /api/orders/:id/return — Create return request
router.post('/:id/return', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const { reasonType, reasonDetail, evidenceImages } = req.body;

    let order;
    if (req.user) {
      order = await Order.findOne({ _id: req.params.id, userId: req.user._id });
    } else {
      const { orderCode, recipientPhone } = req.body;
      order = await Order.findOne({ _id: req.params.id, orderCode, recipientPhone, userId: null });
    }

    if (!order) return res.status(404).json({ message: 'Đơn hàng không tồn tại' });
    if (order.status !== 'successful_delivery') {
      return res.status(400).json({ message: 'Chỉ có thể trả hàng khi đơn đã giao thành công' });
    }

    // Check 7-day window
    const daysSinceDelivery = (Date.now() - order.updatedAt.getTime()) / (1000 * 60 * 60 * 24);
    if (daysSinceDelivery > 7) {
      return res.status(400).json({ message: 'Đã quá thời hạn 7 ngày để yêu cầu trả hàng' });
    }

    const existing = await ReturnRequest.findOne({ orderId: order._id });
    if (existing) {
      return res.status(400).json({ message: 'Đã có yêu cầu trả hàng cho đơn này' });
    }

    const returnReq = await ReturnRequest.create({
      orderId: order._id,
      userId: req.user?._id || null,
      reasonType,
      reasonDetail,
      evidenceImages: evidenceImages || [],
    });

    res.status(201).json({ message: 'Gửi yêu cầu trả hàng thành công', returnRequest: returnReq });
  } catch (error: any) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Đã có yêu cầu trả hàng cho đơn này' });
    }
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

export default router;
