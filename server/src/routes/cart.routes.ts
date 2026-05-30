import { Router, Response } from 'express';
import mongoose from 'mongoose';
import Cart from '../models/Cart';
import Book from '../models/Book';
import { optionalAuth, AuthRequest } from '../middlewares/auth';
import { applyFlashSale } from '../utils/flashSaleHelper';

const router = Router();

type CartOwnerFilter = { userId: mongoose.Types.ObjectId } | { sessionToken: string; userId: null };

const getCartOwnerFilter = (req: AuthRequest): CartOwnerFilter | null => {
  if (req.user) {
    return { userId: req.user._id };
  }
  if (req.sessionToken) {
    return { sessionToken: req.sessionToken, userId: null };
  }
  return null;
};

const findCart = async (req: AuthRequest) => {
  const ownerFilter = getCartOwnerFilter(req);
  if (!ownerFilter) return null;
  return Cart.findOne(ownerFilter);
};

const findOrCreateCart = async (req: AuthRequest) => {
  const ownerFilter = getCartOwnerFilter(req);
  if (!ownerFilter) return null;

  return Cart.findOneAndUpdate(
    ownerFilter,
    {
      $setOnInsert: {
        userId: req.user?._id || null,
        sessionToken: req.user ? null : req.sessionToken,
        items: [],
      },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
};

const sendCart = async (cart: any, res: Response) => {
  await cart.populate('items.bookId');
  await applyFlashSale(cart.items, (item) => item.bookId);
  return res.json(cart);
};

const toObjectId = (id: unknown) => {
  if (typeof id !== 'string') return null;
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  return new mongoose.Types.ObjectId(id);
};

const retryIncrementExistingItem = async (
  ownerFilter: CartOwnerFilter,
  bookObjectId: mongoose.Types.ObjectId,
  quantity: number,
  stockQuantity: number
) => {
  return Cart.findOneAndUpdate(
    {
      ...ownerFilter,
      items: {
        $elemMatch: {
          bookId: bookObjectId,
          quantity: { $lte: stockQuantity - quantity },
        },
      },
    },
    { $inc: { 'items.$.quantity': quantity } },
    { new: true }
  );
};

const pushNewItemOrRetryIncrement = async (
  ownerFilter: CartOwnerFilter,
  bookObjectId: mongoose.Types.ObjectId,
  quantity: number,
  stockQuantity: number
) => {
  const pushedCart = await Cart.findOneAndUpdate(
    {
      ...ownerFilter,
      'items.bookId': { $ne: bookObjectId },
    },
    {
      $push: {
        items: { bookId: bookObjectId, quantity, addedAt: new Date() },
      },
    },
    { new: true }
  );

  if (pushedCart) return pushedCart;

  return retryIncrementExistingItem(ownerFilter, bookObjectId, quantity, stockQuantity);
};

const handleDuplicateCartKey = async (error: any, req: AuthRequest) => {
  if (error?.code !== 11000) throw error;

  const cart = await findOrCreateCart(req);
  if (!cart) throw error;
  return cart;
};

const findOrCreateCartWithDuplicateRetry = async (req: AuthRequest) => {
  try {
    return await findOrCreateCart(req);
  } catch (error: any) {
    if (error?.code === 11000) {
      return handleDuplicateCartKey(error, req);
    }
    throw error;
  }
};

// GET /api/cart
router.get('/', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const cart = await findCart(req);
    if (!cart) return res.json({ items: [] });

    return sendCart(cart, res);
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// POST /api/cart/items
router.post('/items', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const { bookId, quantity = 1 } = req.body;
    const addQuantity = Number(quantity);
    const ownerFilter = getCartOwnerFilter(req);
    const bookObjectId = toObjectId(bookId);

    if (!ownerFilter) {
      return res.status(400).json({ message: 'Thiếu session token hoặc thông tin đăng nhập' });
    }
    if (!bookObjectId || !Number.isInteger(addQuantity) || addQuantity <= 0) {
      return res.status(400).json({ message: 'Dữ liệu giỏ hàng không hợp lệ' });
    }

    const book = await Book.findById(bookObjectId);
    if (!book || !book.isActive) {
      return res.status(404).json({ message: 'Sách không tồn tại' });
    }
    if (book.stockQuantity < addQuantity) {
      return res.status(400).json({ message: 'Không đủ số lượng tồn kho' });
    }

    const cart = await findOrCreateCartWithDuplicateRetry(req);
    if (!cart) {
      return res.status(400).json({ message: 'Không thể tạo giỏ hàng' });
    }

    const updatedCart = await retryIncrementExistingItem(ownerFilter, bookObjectId, addQuantity, book.stockQuantity)
      || await pushNewItemOrRetryIncrement(ownerFilter, bookObjectId, addQuantity, book.stockQuantity);

    if (!updatedCart) {
      return res.status(400).json({ message: 'Số lượng vượt quá tồn kho hoặc giỏ hàng vừa thay đổi' });
    }

    return sendCart(updatedCart, res);
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// PATCH /api/cart/items/:bookId
router.patch('/items/:bookId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const { quantity } = req.body;
    const nextQuantity = Number(quantity);
    const ownerFilter = getCartOwnerFilter(req);
    const bookObjectId = toObjectId(req.params.bookId);

    if (!ownerFilter) {
      return res.status(400).json({ message: 'Thiếu session token hoặc thông tin đăng nhập' });
    }
    if (!bookObjectId || !Number.isInteger(nextQuantity)) {
      return res.status(400).json({ message: 'Dữ liệu giỏ hàng không hợp lệ' });
    }

    if (nextQuantity <= 0) {
      const cart = await Cart.findOneAndUpdate(
        ownerFilter,
        { $pull: { items: { bookId: bookObjectId } } },
        { new: true }
      );
      if (!cart) return res.status(404).json({ message: 'Giỏ hàng trống' });
      return sendCart(cart, res);
    }

    const book = await Book.findById(bookObjectId);
    if (!book || !book.isActive) {
      return res.status(404).json({ message: 'Sách không tồn tại' });
    }
    if (nextQuantity > book.stockQuantity) {
      return res.status(400).json({ message: 'Số lượng vượt quá tồn kho' });
    }

    const cart = await Cart.findOneAndUpdate(
      { ...ownerFilter, 'items.bookId': bookObjectId },
      { $set: { 'items.$.quantity': nextQuantity } },
      { new: true }
    );

    if (!cart) return res.status(404).json({ message: 'Sản phẩm không có trong giỏ' });

    return sendCart(cart, res);
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// DELETE /api/cart/items/:bookId
router.delete('/items/:bookId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const ownerFilter = getCartOwnerFilter(req);
    const bookObjectId = toObjectId(req.params.bookId);

    if (!ownerFilter) {
      return res.status(400).json({ message: 'Thiếu session token hoặc thông tin đăng nhập' });
    }
    if (!bookObjectId) {
      return res.status(400).json({ message: 'Dữ liệu giỏ hàng không hợp lệ' });
    }

    const cart = await Cart.findOneAndUpdate(
      ownerFilter,
      { $pull: { items: { bookId: bookObjectId } } },
      { new: true }
    );
    if (!cart) return res.status(404).json({ message: 'Giỏ hàng trống' });

    return sendCart(cart, res);
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

export default router;
