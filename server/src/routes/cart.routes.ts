import { Router } from 'express';
import Cart from '../models/Cart';
import Book from '../models/Book';
import { optionalAuth, AuthRequest } from '../middlewares/auth';
import { applyFlashSale } from '../utils/flashSaleHelper';

const router = Router();

// Helper to find cart for user or guest
const findCart = async (req: AuthRequest) => {
  if (req.user) {
    return Cart.findOne({ userId: req.user._id });
  }
  if (req.sessionToken) {
    return Cart.findOne({ sessionToken: req.sessionToken });
  }
  return null;
};

const findOrCreateCart = async (req: AuthRequest) => {
  let cart = await findCart(req);
  if (!cart) {
    cart = await Cart.create({
      userId: req.user?._id || null,
      sessionToken: req.user ? null : (req.sessionToken || null),
      items: [],
    });
  }
  return cart;
};

// GET /api/cart
router.get('/', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const cart = await findCart(req);
    if (!cart) return res.json({ items: [] });

    await cart.populate('items.bookId');
    await applyFlashSale(cart.items, (item) => item.bookId);
    res.json(cart);
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// POST /api/cart/items
router.post('/items', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const { bookId, quantity = 1 } = req.body;

    const book = await Book.findById(bookId);
    if (!book || !book.isActive) {
      return res.status(404).json({ message: 'Sách không tồn tại' });
    }
    if (book.stockQuantity < quantity) {
      return res.status(400).json({ message: 'Không đủ số lượng tồn kho' });
    }

    const cart = await findOrCreateCart(req);
    const existingItem = cart.items.find(item => item.bookId.toString() === bookId);

    if (existingItem) {
      existingItem.quantity += quantity;
      if (existingItem.quantity > book.stockQuantity) {
        return res.status(400).json({ message: 'Số lượng vượt quá tồn kho' });
      }
    } else {
      cart.items.push({ bookId, quantity, addedAt: new Date() });
    }

    await cart.save();
    await cart.populate('items.bookId');
    await applyFlashSale(cart.items, (item) => item.bookId);
    res.json(cart);
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// PATCH /api/cart/items/:bookId
router.patch('/items/:bookId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const { quantity } = req.body;
    const cart = await findCart(req);
    if (!cart) return res.status(404).json({ message: 'Giỏ hàng trống' });

    const item = cart.items.find(i => i.bookId.toString() === req.params.bookId);
    if (!item) return res.status(404).json({ message: 'Sản phẩm không có trong giỏ' });

    if (quantity <= 0) {
      cart.items = cart.items.filter(i => i.bookId.toString() !== req.params.bookId);
    } else {
      const book = await Book.findById(req.params.bookId);
      if (book && quantity > book.stockQuantity) {
        return res.status(400).json({ message: 'Số lượng vượt quá tồn kho' });
      }
      item.quantity = quantity;
    }

    await cart.save();
    await cart.populate('items.bookId');
    await applyFlashSale(cart.items, (item) => item.bookId);
    res.json(cart);
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// DELETE /api/cart/items/:bookId
router.delete('/items/:bookId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const cart = await findCart(req);
    if (!cart) return res.status(404).json({ message: 'Giỏ hàng trống' });

    cart.items = cart.items.filter(i => i.bookId.toString() !== req.params.bookId);
    await cart.save();
    await cart.populate('items.bookId');
    await applyFlashSale(cart.items, (item) => item.bookId);
    res.json(cart);
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

export default router;
