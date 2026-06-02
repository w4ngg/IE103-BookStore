import { Router } from 'express';
import Book from '../models/Book';
import BookClickHistory from '../models/BookClickHistory';
import FlashSale from '../models/FlashSale';
import Category from '../models/Category';
import { optionalAuth, AuthRequest } from '../middlewares/auth';

const router = Router();

import { applyFlashSale } from '../utils/flashSaleHelper';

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

// GET /api/books/recommendations — recommended books for user based on 5 recent clicks (at least 2 categories, 10 books each)
router.get('/recommendations', optionalAuth, async (req: AuthRequest, res) => {
  try {
    let categoryIds: string[] = [];
    let source = 'history';
    const allCategories = await Category.find({ isActive: true }).sort({ level: 1, sortOrder: 1 }).lean();
    const activeCategoryIds = new Set(allCategories.map(cat => cat._id.toString()));

    const getAllDescendantIds = (parentId: string): string[] => {
      const children = allCategories.filter(c => c.parentId?.toString() === parentId);
      let ids = children.map(c => c._id.toString());
      for (const child of children) {
        ids = ids.concat(getAllDescendantIds(child._id.toString()));
      }
      return ids;
    };

    // 1. Lấy 5 lượt click gần nhất của user hoặc guest session
    const historyQuery = req.user ? { userId: req.user._id } : (req.sessionToken ? { sessionToken: req.sessionToken } : null);
    if (historyQuery) {
      const history = await BookClickHistory.find(historyQuery)
        .sort({ clickedAt: -1 })
        .limit(5)
        .populate('bookId')
        .lean();

      // Trích xuất ID danh mục từ các sách đã click (lọc bỏ các bản ghi không hợp lệ hoặc sách bị xóa)
      const historyCats = history
        .map((h: any) => h.bookId?.categoryId?.toString())
        .filter((id: string | undefined): id is string => !!id && activeCategoryIds.has(id));
      
      // Loại bỏ ID danh mục trùng lặp nhưng vẫn giữ nguyên thứ tự thời gian click gần nhất
      categoryIds = [...new Set(historyCats)];
    }

    // 2. Nếu user mới chưa có nhiều lịch sử click, bổ sung từ sở thích danh mục đã chọn khi đăng ký.
    if (req.user && categoryIds.length < 2 && Array.isArray(req.user.preferences)) {
      const preferenceIds = req.user.preferences
        .map((id: any) => id?.toString())
        .filter((id: string | undefined): id is string => !!id && activeCategoryIds.has(id));

      if (preferenceIds.length > 0) {
        source = categoryIds.length > 0 ? 'history_preferences' : 'preferences';
        categoryIds = [...new Set([...categoryIds, ...preferenceIds])].slice(0, 5);
      }
    }

    // 3. Nếu là khách vãng lai hoặc số danh mục vẫn < 2
    // Chúng ta cần lấy thêm các danh mục hoạt động khác trong hệ thống để đảm bảo luôn có ÍT NHẤT 2 danh mục khác nhau
    if (categoryIds.length < 2) {
      source = req.user ? `${source}_supplemented` : 'default';
      
      const extraCats = allCategories
        .filter((cat: any) => !categoryIds.includes(cat._id.toString()))
        .slice(0, 2 - categoryIds.length);

      categoryIds = [...categoryIds, ...extraCats.map((c: any) => c._id.toString())];
    }

    // 4. Với mỗi danh mục, gợi ý tối đa 10 cuốn sách bán chạy/đánh giá cao nhất
    const recommendations = await Promise.all(
      categoryIds.map(async (catId) => {
        const categoryInfo = allCategories.find((cat: any) => cat._id.toString() === catId);
        if (!categoryInfo) return null;
        const queryCategoryIds = [catId, ...getAllDescendantIds(catId)];

        const books = await Book.find({
          categoryId: { $in: queryCategoryIds },
          isActive: true
        })
          .sort({ soldQuantity: -1, avgRating: -1 })
          .limit(10)
          .populate('categoryId', 'name slug')
          .lean();

        // Áp dụng giá Flash Sale đang chạy nếu có
        const finalBooks = await applyFlashSale(books);

        return {
          category: categoryInfo,
          books: finalBooks
        };
      })
    );

    res.json({
      source,
      recommendations: recommendations.filter(Boolean)
    });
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

// POST /api/books/:id/click — track click
router.post('/:id/click', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await BookClickHistory.create({
      bookId: req.params.id,
      userId: req.user?._id || null,
      sessionToken: req.sessionToken || null,
    });
    res.json({ message: 'ok' });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

export default router;
