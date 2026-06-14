import { Router } from 'express';
import Book from '../models/Book';
import BookClickHistory from '../models/BookClickHistory';
import FlashSale from '../models/FlashSale';
import Category from '../models/Category';
import { optionalAuth, AuthRequest } from '../middlewares/auth';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';

const router = Router();

import { applyFlashSale } from '../utils/flashSaleHelper';
import { getBookRecommendations } from '../services/recommendation.service';

const clickLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Bạn thao tác quá nhanh, vui lòng thử lại sau.' },
});

// GET /api/books — paginated list with filters
router.get('/', async (req, res) => {
  try {
    const {
      page = '1', limit = '24', sort = 'createdAt',
      order = 'desc', category, minPrice, maxPrice,
      publisher, coverType, minRating, author,
    } = req.query;

    const filter: any = { isActive: true };

    if (category) {
      if (typeof category === 'string' && category.includes(',')) {
        filter.categoryId = { $in: category.split(',') };
      } else {
        filter.categoryId = category;
      }
    }
    if (publisher) filter.publisher = publisher;
    if (coverType) filter.coverType = coverType;
    if (author) filter.author = { $regex: author, $options: 'i' };
    if (minPrice || maxPrice) {
      filter.finalPrice = {};
      if (minPrice) filter.finalPrice.$gte = Number(minPrice);
      if (maxPrice) filter.finalPrice.$lte = Number(maxPrice);
    }
    if (minRating) filter.avgRating = { $gte: Number(minRating) };

    const sortObj: any = {};
    const sortField = sort === 'price' ? 'finalPrice' : sort === 'bestseller' ? 'soldQuantity' : sort === 'rating' ? 'avgRating' : String(sort);
    sortObj[sortField] = order === 'asc' ? 1 : -1;

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(50, Math.max(1, Number(limit)));
    const skip = (pageNum - 1) * limitNum;

    const [books, total] = await Promise.all([
      Book.find(filter).sort(sortObj).skip(skip).limit(limitNum).populate('categoryId', 'name slug').lean(),
      Book.countDocuments(filter),
    ]);

    const finalBooks = await applyFlashSale(books);

    res.json({
      books: finalBooks,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// GET /api/books/search?q=...
router.get('/search', async (req, res) => {
  try {
    const { q, page = '1', limit = '24' } = req.query;
    if (!q) return res.status(400).json({ message: 'Từ khóa tìm kiếm không được trống' });

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(50, Number(limit));

    const filter = {
      isActive: true,
      $text: { $search: String(q) },
    };

    const [books, total] = await Promise.all([
      Book.find(filter, { score: { $meta: 'textScore' } })
        .sort({ score: { $meta: 'textScore' } })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .populate('categoryId', 'name slug')
        .lean(),
      Book.countDocuments(filter),
    ]);

    const finalBooks = await applyFlashSale(books);

    res.json({
      books: finalBooks,
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// GET /api/books/bestsellers
router.get('/bestsellers', async (_req, res) => {
  try {
    const books = await Book.find({ isActive: true })
      .sort({ soldQuantity: -1 })
      .limit(10)
      .populate('categoryId', 'name slug')
      .lean();
    
    const finalBooks = await applyFlashSale(books);
    res.json(finalBooks);
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// GET /api/books/new-arrivals
router.get('/new-arrivals', async (_req, res) => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const books = await Book.find({
      isActive: true,
      releaseDate: { $gte: thirtyDaysAgo },
    })
      .sort({ releaseDate: -1 })
      .limit(10)
      .populate('categoryId', 'name slug')
      .lean();
      
    const finalBooks = await applyFlashSale(books);
    res.json(finalBooks);
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// GET /api/books/flash-sale
router.get('/flash-sale', async (req, res) => {
  try {
    const { page = '1', limit = '20' } = req.query;
    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(50, Number(limit));

    const now = new Date();
    const activeSale = await FlashSale.findOne({
      isActive: true,
      startTime: { $lte: now },
      endTime: { $gte: now },
    }).populate('items.bookId');

    let totalItems = 0;
    if (activeSale && activeSale.items) {
      totalItems = activeSale.items.length;
      activeSale.items = activeSale.items.slice((pageNum - 1) * limitNum, pageNum * limitNum);
    }

    const upcomingSale = await FlashSale.findOne({
      isActive: true,
      startTime: { $gt: now },
    }).sort({ startTime: 1 }).populate('items.bookId');

    res.json({
      activeSale,
      upcomingSale,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: totalItems,
        totalPages: Math.ceil(totalItems / limitNum)
      }
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// GET /api/books/deal-hot
router.get('/deal-hot', async (req, res) => {
  try {
    const { page = '1', limit = '20' } = req.query;
    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(50, Number(limit));

    const DealHotItem = (await import('../models/DealHotItem')).default;
    const [dealItems, total] = await Promise.all([
      DealHotItem.find({ isActive: true })
        .sort({ displayOrder: 1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .populate('bookId')
        .lean(),
      DealHotItem.countDocuments({ isActive: true })
    ]);

    // Lấy các cuốn sách từ dealItems ra để xử lý giá Flash Sale
    const booksInDeals = dealItems.map((item: any) => item.bookId).filter(Boolean);
    await applyFlashSale(booksInDeals);

    res.json({
      data: dealItems,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum)
      }
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// GET /api/books/recommendations — flat, paginated recommendations for home and view-all page
router.get('/recommendations', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const recommendations = await getBookRecommendations({
      userId: req.user?._id,
      sessionToken: req.sessionToken,
      preferences: req.user?.preferences,
      page,
      limit,
    });

    res.json(recommendations);
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// GET /api/books/:slug — book detail
router.get('/:slug', async (req, res) => {
  try {
    const book = await Book.findOne({ slug: req.params.slug, isActive: true })
      .populate('categoryId', 'name slug parentId');

    if (!book) {
      return res.status(404).json({ message: 'Sách không tồn tại' });
    }

    // Build breadcrumb từ danh mục sách in-memory để tránh N+1 Query
    const breadcrumb: { _id: string; name: string; slug: string }[] = [];
    if (book.categoryId) {
      const Category = (await import('../models/Category')).default;
      const allCategories = await Category.find({ isActive: true }).lean();
      const catMap = new Map(allCategories.map(c => [c._id.toString(), c]));
      
      let catId = typeof book.categoryId === 'object' ? (book.categoryId as any)._id : book.categoryId;
      while (catId) {
        const cat = catMap.get(catId.toString());
        if (!cat) break;
        breadcrumb.unshift({ _id: cat._id.toString(), name: cat.name, slug: cat.slug });
        catId = cat.parentId || null;
      }
    }

    // Check if in active flash sale
    const now = new Date();
    const flashSale = await FlashSale.findOne({
      isActive: true,
      startTime: { $lte: now },
      endTime: { $gte: now },
      'items.bookId': book._id,
    });

    let flashSaleInfo = null;
    if (flashSale) {
      const item = flashSale.items.find(i => i.bookId.toString() === book._id.toString());
      if (item) {
        flashSaleInfo = {
          flashSaleId: flashSale._id,
          salePrice: item.salePrice,
          discountPercent: item.discountPercent,
          quantityLimit: item.quantityLimit,
          soldCount: item.soldCount,
          endTime: flashSale.endTime,
        };
      }
    }

    // Similar books
    const similar = await Book.find({
      isActive: true,
      categoryId: book.categoryId,
      _id: { $ne: book._id },
    })
      .sort({ soldQuantity: -1 })
      .limit(10);

    res.json({ book, breadcrumb, flashSaleInfo, similar });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// POST /api/books/:id/click — track a meaningful detail-page view
router.post('/:id/click', clickLimiter, optionalAuth, async (req: AuthRequest, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Mã sách không hợp lệ' });
    }

    if (!req.user && !req.sessionToken) {
      return res.status(400).json({ message: 'Thiếu thông tin nhận diện phiên xem sách' });
    }

    const bookExists = await Book.exists({
      _id: req.params.id,
      isActive: true,
    });
    if (!bookExists) {
      return res.status(404).json({ message: 'Sách không tồn tại hoặc đã bị ẩn' });
    }

    const identity = req.user
      ? { userId: req.user._id }
      : { sessionToken: req.sessionToken, userId: null };
    const duplicateWindowStart = new Date(Date.now() - 10 * 60 * 1000);
    const recentClick = await BookClickHistory.exists({
      ...identity,
      bookId: req.params.id,
      clickedAt: { $gte: duplicateWindowStart },
    });

    if (recentClick) {
      return res.json({ message: 'ok', deduplicated: true });
    }

    await BookClickHistory.create({
      bookId: req.params.id,
      userId: req.user?._id || null,
      sessionToken: req.user ? null : req.sessionToken,
    });
    res.json({ message: 'ok', deduplicated: false });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

export default router;
