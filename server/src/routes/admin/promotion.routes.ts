import { Router } from 'express';
import FlashSale from '../../models/FlashSale';
import DealHotItem from '../../models/DealHotItem';
import Voucher from '../../models/Voucher';
import Book from '../../models/Book';
import { auth } from '../../middlewares/auth';
import { requireAdmin } from '../../middlewares/role';
import { logAdminAction } from '../../utils/adminLogger';

const router = Router();
router.use(auth, requireAdmin);

// Helper validation for flash sale items
async function validateFlashSaleItems(items: any[]) {
  if (!items || !Array.isArray(items)) return;
  for (const item of items) {
    const book = await Book.findById(item.bookId);
    if (!book) {
      throw new Error(`Không tìm thấy sách với ID: ${item.bookId}`);
    }
    if (item.quantityLimit !== undefined && item.quantityLimit >= book.stockQuantity) {
      throw new Error(`Số lượng Flash Sale cho sách "${book.title}" phải nhỏ hơn số lượng tồn kho (${book.stockQuantity})`);
    }
  }
}

// Flash Sales
router.get('/flash-sales', async (_req, res) => { try { res.json(await FlashSale.find().sort({ startTime: -1 }).populate('items.bookId', 'title coverImageUrl')); } catch (e: any) { res.status(500).json({ message: e.message }); } });
router.post('/flash-sales', async (req, res) => {
  try {
    await validateFlashSaleItems(req.body.items);
    const fs = await FlashSale.create(req.body);
    await logAdminAction(req, 'CREATE_FLASHSALE', 'FlashSale', fs._id, null, fs);
    res.status(201).json(fs);
  } catch (e: any) {
    res.status(400).json({ message: e.message });
  }
});
router.put('/flash-sales/:id', async (req, res) => {
  try {
    await validateFlashSaleItems(req.body.items);
    const fs = await FlashSale.findByIdAndUpdate(req.params.id, req.body, { new: true });
    await logAdminAction(req, 'UPDATE_FLASHSALE', 'FlashSale', req.params.id, null, req.body);
    res.json(fs);
  } catch (e: any) {
    res.status(400).json({ message: e.message });
  }
});
router.delete('/flash-sales/:id', async (req, res) => { try { await FlashSale.findByIdAndDelete(req.params.id); await logAdminAction(req, 'DELETE_FLASHSALE', 'FlashSale', req.params.id); res.json({ message: 'Deleted' }); } catch (e: any) { res.status(500).json({ message: e.message }); } });

// Deal Hot
router.get('/deal-hot', async (_req, res) => { try { res.json(await DealHotItem.find().sort({ displayOrder: 1 }).populate('bookId')); } catch (e: any) { res.status(500).json({ message: e.message }); } });
router.post('/deal-hot', async (req, res) => { try { const item = await DealHotItem.create(req.body); await logAdminAction(req, 'ADD_DEALHOT', 'DealHotItem', item._id, null, item); res.status(201).json(item); } catch (e: any) { res.status(500).json({ message: e.message }); } });
router.delete('/deal-hot/:id', async (req, res) => { try { await DealHotItem.findByIdAndDelete(req.params.id); await logAdminAction(req, 'DELETE_DEALHOT', 'DealHotItem', req.params.id); res.json({ message: 'Removed' }); } catch (e: any) { res.status(500).json({ message: e.message }); } });

// Vouchers
router.get('/vouchers', async (_req, res) => { try { res.json(await Voucher.find().sort({ createdAt: -1 })); } catch (e: any) { res.status(500).json({ message: e.message }); } });
router.post('/vouchers', async (req, res) => { try { const v = await Voucher.create(req.body); await logAdminAction(req, 'CREATE_VOUCHER', 'Voucher', v._id, null, req.body); res.status(201).json(v); } catch (e: any) { res.status(500).json({ message: e.message }); } });
router.put('/vouchers/:id', async (req, res) => { try { const v = await Voucher.findByIdAndUpdate(req.params.id, req.body, { new: true }); await logAdminAction(req, 'UPDATE_VOUCHER', 'Voucher', req.params.id, null, req.body); res.json(v); } catch (e: any) { res.status(500).json({ message: e.message }); } });
router.delete('/vouchers/:id', async (req, res) => { try { await Voucher.findByIdAndUpdate(req.params.id, { isActive: false }); await logAdminAction(req, 'DEACTIVATE_VOUCHER', 'Voucher', req.params.id); res.json({ message: 'Deactivated' }); } catch (e: any) { res.status(500).json({ message: e.message }); } });

export default router;
