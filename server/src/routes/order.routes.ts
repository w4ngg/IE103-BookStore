import { Router } from 'express';
import mongoose from 'mongoose';
import Order from '../models/Order';
import Book from '../models/Book';
import Cart from '../models/Cart';
import Voucher from '../models/Voucher';
import VoucherUsage from '../models/VoucherUsage';
import Wallet from '../models/Wallet';
import WalletTransaction from '../models/WalletTransaction';
import ReturnRequest from '../models/ReturnRequest';
import User from '../models/User';
import FlashSale from '../models/FlashSale';
import { auth, optionalAuth, AuthRequest } from '../middlewares/auth';
import { generateOrderCode, getMembershipDiscount, isTierEligible, getTierFromPoints, TIER_HIERARCHY } from '../utils/helpers';
import { applyFlashSale } from '../utils/flashSaleHelper';
import rateLimit from 'express-rate-limit';

const router = Router();

// Rate limit for guest order tracking
const trackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { message: 'Quá nhiều lần thử. Vui lòng thử lại sau 15 phút.' },
});

const reserveFlashSaleQuantity = async (item: any, session: mongoose.ClientSession) => {
  const bookId = new mongoose.Types.ObjectId(String(item.bookId));
  const flashSaleId = new mongoose.Types.ObjectId(String(item.flashSaleId));
  const quantity = Number(item.quantity);
  const now = new Date();

  const result = await FlashSale.updateOne(
    {
      _id: flashSaleId,
      isActive: true,
      startTime: { $lte: now },
      endTime: { $gte: now },
    },
    [
      {
        $set: {
          items: {
            $map: {
              input: '$items',
              as: 'saleItem',
              in: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$$saleItem.bookId', bookId] },
                      {
                        $or: [
                          { $eq: [{ $ifNull: ['$$saleItem.quantityLimit', null] }, null] },
                          {
                            $lte: [
                              { $add: [{ $ifNull: ['$$saleItem.soldCount', 0] }, quantity] },
                              '$$saleItem.quantityLimit',
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  {
                    $mergeObjects: [
                      '$$saleItem',
                      {
                        soldCount: {
                          $add: [{ $ifNull: ['$$saleItem.soldCount', 0] }, quantity],
                        },
                      },
                    ],
                  },
                  '$$saleItem',
                ],
              },
            },
          },
        },
      },
    ],
    { session }
  );

  if (result.modifiedCount !== 1) {
    throw new Error(`Flash sale của "${item.bookTitle}" đã hết số lượng hoặc đã kết thúc.`);
  }
};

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

const getEligibleRequiredTiers = (userTier: string) => {
  const userRank = TIER_HIERARCHY[userTier] ?? 0;
  return Object.entries(TIER_HIERARCHY)
    .filter(([, rank]) => rank <= userRank)
    .map(([tier]) => tier);
};

const buildVoucherSnapshot = (voucher: any) => ({
  _id: voucher._id,
  type: voucher.type,
  discountType: voucher.discountType,
  discountValue: voucher.discountValue,
  maxDiscountAmount: voucher.maxDiscountAmount ?? null,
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
    let productVoucherSnapshot: any = null;
    let shippingVoucherSnapshot: any = null;

    const userTier = req.user?.membershipTier || 'than_thiet';
    const eligibleRequiredTiers = getEligibleRequiredTiers(userTier);

    const checkVoucherEligibility = async (voucher: any) => {
      if (!voucher || !voucher.isActive || new Date() < voucher.validFrom || new Date() > voucher.validTo) return false;
      if (!isTierEligible(userTier, voucher.minMembershipTier)) return false;
      if (!req.user && !voucher.isPublic) return false;
      if (voucher.totalQuantity && voucher.usedCount >= voucher.totalQuantity) return false;
      
      if (voucher.maxUsesPerUser && !req.user) return false;
      if (voucher.maxUsesPerUser && req.user) {
        const usage = await VoucherUsage.findOne({
          userId: req.user._id,
          voucherId: voucher._id,
        });
        if ((usage?.usedCount || 0) >= voucher.maxUsesPerUser) {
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
        productVoucherSnapshot = buildVoucherSnapshot(voucher);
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
        shippingVoucherSnapshot = buildVoucherSnapshot(voucher);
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

    // Payment validation
    const orderId = new mongoose.Types.ObjectId();
    let walletBonusUsed = 0;
    let walletPrincipalUsed = 0;
    let paymentStatus: 'pending' | 'paid' = 'pending';

    if (paymentMethod === 'wallet') {
      if (!req.user) return res.status(400).json({ message: 'Chỉ user đăng nhập mới dùng được ví' });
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
          const wallet = await Wallet.findOne({ userId: req.user._id }).session(session);
          if (!wallet || wallet.principalBalance + wallet.bonusBalance < totalAmount) {
            throw new Error('Số dư ví không đủ');
          }

          // Deduct bonus first, then principal, based on the latest wallet state in this transaction.
          walletBonusUsed = Math.min(wallet.bonusBalance, totalAmount);
          walletPrincipalUsed = totalAmount - walletBonusUsed;

          const updatedWallet = await Wallet.findOneAndUpdate(
            {
              _id: wallet._id,
              userId: req.user._id,
              bonusBalance: { $gte: walletBonusUsed },
              principalBalance: { $gte: walletPrincipalUsed },
            },
            { $inc: { bonusBalance: -walletBonusUsed, principalBalance: -walletPrincipalUsed } },
            { session, new: true }
          );

          if (!updatedWallet) {
            throw new Error('Số dư ví vừa thay đổi hoặc không đủ để thanh toán');
          }

          if (walletBonusUsed > 0) {
            await WalletTransaction.create([{ walletId: updatedWallet._id, type: 'spend_bonus', amount: -walletBonusUsed, referenceId: orderId.toString(), description: 'Thanh toán đơn hàng' }], { session });
          }
          if (walletPrincipalUsed > 0) {
            await WalletTransaction.create([{ walletId: updatedWallet._id, type: 'spend_principal', amount: -walletPrincipalUsed, referenceId: orderId.toString(), description: 'Thanh toán đơn hàng' }], { session });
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
            await reserveFlashSaleQuantity(item, session);
          }
        }

        // Bước 4: Tăng lượt sử dụng voucher với kiểm tra Race Condition
        const reserveUserVoucherUsage = async (voucher: any, vName: string) => {
          if (!voucher.maxUsesPerUser || !req.user) return;

          const reserveQuery = {
            userId: req.user._id,
            voucherId: voucher._id,
            usedCount: { $lt: voucher.maxUsesPerUser },
          };

          const reserveUpdate = {
            $inc: { usedCount: 1 },
            $setOnInsert: {
              userId: req.user._id,
              voucherId: voucher._id,
            },
          };

          try {
            const usage = await VoucherUsage.findOneAndUpdate(
              reserveQuery,
              reserveUpdate,
              { session, new: true, upsert: true, setDefaultsOnInsert: true }
            );

            if (!usage || usage.usedCount > voucher.maxUsesPerUser) {
              throw new Error(`Voucher ${vName} đã vượt số lần sử dụng cho tài khoản này.`);
            }
          } catch (error: any) {
            if (error?.code !== 11000) throw error;

            const usage = await VoucherUsage.findOneAndUpdate(
              reserveQuery,
              { $inc: { usedCount: 1 } },
              { session, new: true }
            );

            if (!usage) {
              throw new Error(`Voucher ${vName} đã vượt số lần sử dụng cho tài khoản này.`);
            }
          }
        };

        const checkAndIncVoucher = async (snapshot: any, vName: string, minimumAmount: number) => {
          const now = new Date();
          const maxDiscountAmountFilter = snapshot.maxDiscountAmount == null
            ? { $or: [{ maxDiscountAmount: null }, { maxDiscountAmount: { $exists: false } }] }
            : { maxDiscountAmount: snapshot.maxDiscountAmount };

          const voucher = await Voucher.findOneAndUpdate(
            {
              _id: snapshot._id,
              type: snapshot.type,
              discountType: snapshot.discountType,
              discountValue: snapshot.discountValue,
              isActive: true,
              minOrderValue: { $lte: minimumAmount },
              minMembershipTier: { $in: eligibleRequiredTiers },
              validFrom: { $lte: now },
              validTo: { $gte: now },
              ...(req.user ? {} : { isPublic: true }),
              $and: [
                maxDiscountAmountFilter,
                {
                  $or: [
                    { totalQuantity: null },
                    { totalQuantity: { $exists: false } },
                    { $expr: { $lt: ['$usedCount', '$totalQuantity'] } },
                  ],
                },
              ],
            },
            { $inc: { usedCount: 1 } },
            { session, new: true }
          );

          if (!voucher) {
            throw new Error(`Voucher ${vName} không hợp lệ hoặc đã hết lượt sử dụng.`);
          }

          await reserveUserVoucherUsage(voucher, vName);
        };

        if (productVoucherSnapshot) await checkAndIncVoucher(productVoucherSnapshot, 'sản phẩm', subtotal);
        if (shippingVoucherSnapshot) await checkAndIncVoucher(shippingVoucherSnapshot, 'vận chuyển', A);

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
      const isBusinessError = /Số dư ví|không đủ|hết hàng|hết lượt|hết số lượng|vượt số lần|không hợp lệ|không còn đạt điều kiện/.test(txError.message || '');
      res.status(isBusinessError ? 400 : 500).json({ message: 'Đặt hàng thất bại. Mọi thay đổi đã được hoàn tác.', error: txError.message });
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
    const orderAccessFilter: any = { _id: req.params.id };
    if (req.user) {
      orderAccessFilter.userId = req.user._id;
    } else {
      // Guest cancel via orderCode + phone (passed in body)
      const { orderCode, recipientPhone } = req.body;
      orderAccessFilter.orderCode = orderCode;
      orderAccessFilter.recipientPhone = recipientPhone;
      orderAccessFilter.userId = null;
    }

    const cancelableStatuses = ['pending', 'prepare_to_deliver', 'delivering'];

    // =====================================================
    // TRANSACTION: Hoàn tiền + Khôi phục kho + Cập nhật đơn
    // =====================================================
    const session = await mongoose.startSession();
    let canceledOrder: any = null;
    try {
      await session.withTransaction(async () => {
        const order = await Order.findOneAndUpdate(
          { ...orderAccessFilter, status: { $in: cancelableStatuses } },
          { $set: { status: 'canceled' } },
          { session, new: false }
        );

        if (!order) {
          const existingOrder = await Order.findOne(orderAccessFilter).session(session);
          if (!existingOrder) throw new Error('Đơn hàng không tồn tại');
          throw new Error('Không thể hủy đơn hàng ở trạng thái hiện tại');
        }

        const oldStatus = order.status;
        let refundAmount = 0;
        if (order.paymentStatus === 'paid') {
          if (oldStatus === 'delivering') {
            // Refund = totalAmount - C (shipping after discount)
            const C = order.shippingFee - order.shippingDiscount;
            refundAmount = order.totalAmount - C;
          } else {
            refundAmount = order.totalAmount;
          }
        }

        // Bước 1: Hoàn tiền vào ví (nếu thanh toán không phải COD)
        if (refundAmount > 0 && req.user && order.paymentMethod !== 'cod') {
          const wallet = await Wallet.findOne({ userId: req.user._id }).session(session);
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
          await releaseFlashSaleQuantity(item, session);
        }

        // Bước 3: Hoàn lượt dùng voucher theo user khi đơn bị hủy
        if (req.user) {
          const voucherIds = [order.productVoucherId, order.shippingVoucherId].filter(Boolean);
          for (const voucherId of voucherIds) {
            await VoucherUsage.findOneAndUpdate(
              { userId: req.user._id, voucherId, usedCount: { $gt: 0 } },
              { $inc: { usedCount: -1 } },
              { session }
            );
          }
        }

        // Bước 4: Cập nhật trạng thái đơn hàng
        const orderUpdate: any = {
          $set: {
            refundAmount,
            refundedAt: refundAmount > 0 ? new Date() : null,
          },
          $push: {
            statusHistory: {
              fromStatus: oldStatus,
              toStatus: 'canceled',
              note: refundAmount > 0 ? `Hoàn tiền ${refundAmount.toLocaleString()}đ` : 'Hủy đơn COD',
              changedAt: new Date(),
            },
          },
        };

        if (refundAmount > 0) orderUpdate.$set.paymentStatus = 'refunded';

        canceledOrder = await Order.findOneAndUpdate(
          { _id: order._id, status: 'canceled' },
          orderUpdate,
          { session, new: true }
        );

        if (!canceledOrder) {
          throw new Error('Trạng thái đơn hàng vừa thay đổi, vui lòng tải lại');
        }
      });

      res.json({ message: 'Hủy đơn hàng thành công', order: canceledOrder });
    } catch (txError: any) {
      console.error('Cancel order transaction failed (auto-rollback):', txError);
      const isNotFound = /không tồn tại/i.test(txError.message || '');
      const isBusinessError = /Không thể hủy|vừa thay đổi/i.test(txError.message || '');
      res.status(isNotFound ? 404 : (isBusinessError ? 400 : 500)).json({ message: 'Hủy đơn thất bại. Mọi thay đổi đã được hoàn tác.', error: txError.message });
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
