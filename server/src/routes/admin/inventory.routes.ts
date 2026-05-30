import { Router } from 'express';
import mongoose from 'mongoose';
import InventoryReceipt from '../../models/InventoryReceipt';
import Book from '../../models/Book';
import { auth } from '../../middlewares/auth';
import { requireAdmin, requireSuperAdmin } from '../../middlewares/role';
import { logAdminAction } from '../../utils/adminLogger';

const router = Router();
router.use(auth); // Requires login

// GET /api/admin/inventory (List receipts)
router.get('/', requireAdmin, async (req, res) => {
  try {
    const { page = '1', limit = '20', status } = req.query;
    const filter: any = {};
    if (status) filter.status = status;

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Number(limit));

    const [receipts, total] = await Promise.all([
      InventoryReceipt.find(filter)
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .populate('creatorId', 'fullName phone')
        .populate('approverId', 'fullName phone'),
      InventoryReceipt.countDocuments(filter)
    ]);

    res.json({
      receipts,
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) }
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// GET /api/admin/inventory/:id (Receipt details)
router.get('/:id', requireAdmin, async (req, res) => {
  try {
    const receipt = await InventoryReceipt.findById(req.params.id)
      .populate('creatorId', 'fullName phone')
      .populate('approverId', 'fullName phone')
      .populate('items.bookId', 'title isbn coverImageUrl author costPrice stockQuantity');
    
    if (!receipt) return res.status(404).json({ message: 'Không tìm thấy phiếu' });
    res.json(receipt);
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// POST /api/admin/inventory (Create receipt)
router.post('/', requireAdmin, async (req, res) => {
  try {
    const { items, note } = req.body;
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Phiếu nhập phải có ít nhất 1 sản phẩm' });
    }

    let totalValue = 0;
    const processedItems = items.map(item => {
      const quantity = Number(item.quantity) || 0;
      const unitPrice = Number(item.unitPrice) || 0;
      if (quantity <= 0 || unitPrice < 0) throw new Error('Số lượng hoặc giá không hợp lệ');
      
      const totalPrice = quantity * unitPrice;
      totalValue += totalPrice;
      
      return {
        bookId: item.bookId,
        quantity,
        unitPrice,
        totalPrice
      };
    });

    const receipt = await InventoryReceipt.create({
      creatorId: (req as any).user._id,
      status: 'pending',
      items: processedItems,
      totalValue,
      note
    });

    await logAdminAction(req, 'CREATE_INVENTORY_RECEIPT', 'InventoryReceipt', receipt._id, null, { totalValue, itemsCount: items.length });

    res.status(201).json({ message: 'Đã tạo phiếu nhập kho chờ duyệt', receipt });
  } catch (error: any) {
    res.status(400).json({ message: error.message || 'Lỗi dữ liệu đầu vào' });
  }
});

// PUT /api/admin/inventory/:id/approve (Approve receipt & update MAC)
router.put('/:id/approve', requireSuperAdmin, async (req, res) => {
  try {
    // =====================================================
    // TRANSACTION: Cập nhật tồn kho + giá vốn + trạng thái phiếu
    // =====================================================
    const session = await mongoose.startSession();
    let approvedReceipt: any = null;

    try {
      await session.withTransaction(async () => {
        // Bước 1: Claim phiếu bằng atomic status transition để chống duyệt trùng.
        approvedReceipt = await InventoryReceipt.findOneAndUpdate(
          { _id: req.params.id, status: 'pending' },
          {
            $set: {
              status: 'approved',
              approverId: (req as any).user._id,
            },
          },
          { session, new: true }
        );

        if (!approvedReceipt) {
          throw new Error('Phiếu này đã được xử lý hoặc không tồn tại');
        }

        // Bước 2: Cập nhật tồn kho và giá vốn (MAC) cho từng sách bằng atomic pipeline update.
        for (const item of approvedReceipt.items) {
          const incomingStock = Number(item.quantity);
          const incomingPrice = Number(item.unitPrice);

          const updateResult = await Book.updateOne(
            { _id: item.bookId },
            [
              {
                $set: {
                  stockQuantity: {
                    $add: [{ $ifNull: ['$stockQuantity', 0] }, incomingStock],
                  },
                  costPrice: {
                    $let: {
                      vars: {
                        oldStock: { $ifNull: ['$stockQuantity', 0] },
                        oldCostPrice: { $ifNull: ['$costPrice', 0] },
                        newStock: { $add: [{ $ifNull: ['$stockQuantity', 0] }, incomingStock] },
                      },
                      in: {
                        $divide: [
                          {
                            $add: [
                              { $multiply: ['$$oldStock', '$$oldCostPrice'] },
                              { $multiply: [incomingStock, incomingPrice] },
                            ],
                          },
                          '$$newStock',
                        ],
                      },
                    },
                  },
                },
              },
            ],
            { session }
          );

          if (updateResult.matchedCount !== 1) {
            throw new Error(`Không tìm thấy sách trong phiếu nhập: ${item.bookId}`);
          }
        }
      });

      await logAdminAction(req, 'APPROVE_INVENTORY_RECEIPT', 'InventoryReceipt', approvedReceipt._id, { status: 'pending' }, { status: 'approved' });
      res.json({ message: 'Đã duyệt phiếu và cập nhật tồn kho', receipt: approvedReceipt });
    } catch (txError: any) {
      console.error('Approve inventory transaction failed (auto-rollback):', txError);
      const existingReceipt = await InventoryReceipt.findById(req.params.id);
      if (!existingReceipt) {
        return res.status(404).json({ message: 'Không tìm thấy phiếu' });
      }

      const isBusinessError = /đã được xử lý|Không tìm thấy sách/.test(txError.message || '');
      res.status(isBusinessError ? 400 : 500).json({ message: 'Duyệt phiếu thất bại. Mọi thay đổi đã được hoàn tác.', error: txError.message });
    } finally {
      await session.endSession();
    }
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi khi duyệt phiếu', error: error.message });
  }
});

// PUT /api/admin/inventory/:id/reject (Reject receipt)
router.put('/:id/reject', requireSuperAdmin, async (req, res) => {
  try {
    const receipt = await InventoryReceipt.findOneAndUpdate(
      { _id: req.params.id, status: 'pending' },
      {
        $set: {
          status: 'rejected',
          approverId: (req as any).user._id,
        },
      },
      { new: true }
    );

    if (!receipt) {
      const existingReceipt = await InventoryReceipt.findById(req.params.id);
      if (!existingReceipt) return res.status(404).json({ message: 'Không tìm thấy phiếu' });
      return res.status(400).json({ message: 'Phiếu này đã được xử lý' });
    }

    await logAdminAction(req, 'REJECT_INVENTORY_RECEIPT', 'InventoryReceipt', receipt._id, { status: 'pending' }, { status: 'rejected' });

    res.json({ message: 'Đã từ chối phiếu', receipt });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

export default router;
