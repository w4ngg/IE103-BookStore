import { Router } from 'express';
import Review from '../models/Review';
import Order from '../models/Order';
import Book from '../models/Book';
import { auth, optionalAuth, AuthRequest } from '../middlewares/auth';
import mongoose from 'mongoose';

const router = Router();

// GET /api/reviews/:bookId — List reviews for a book
router.get('/:bookId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const { page = '1', limit = '10', sort = 'newest' } = req.query;
    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(50, Number(limit));

    const sortConfig: any = sort === 'helpful' ? { helpfulCount: -1, createdAt: -1 } : { createdAt: -1 };

    const filter = { bookId: req.params.bookId, isApproved: true };

    const [reviews, total] = await Promise.all([
      Review.find(filter)
        .sort(sortConfig)
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .populate('userId', 'fullName avatarUrl'),
      Review.countDocuments(filter)
    ]);

    // Check if current user has bought this book to allow review form
    let canReview = false;
    let hasReviewed = false;
    if (req.user) {
      // Check if already reviewed
      const existing = await Review.findOne({ bookId: req.params.bookId, userId: req.user._id });
      if (existing) {
        hasReviewed = true;
      } else {
        // Check if bought
        const order = await Order.findOne({
          userId: req.user._id,
          status: 'successful_delivery',
          'items.bookId': req.params.bookId
        });
        if (order) canReview = true;
      }
    }

    res.json({
      reviews,
      canReview,
      hasReviewed,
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

// POST /api/reviews/:bookId — Create a review
router.post('/:bookId', auth, async (req: AuthRequest, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { rating, content, images } = req.body;
    const bookId = req.params.bookId;
    const userId = req.user._id;

    if (!rating || rating < 1 || rating > 5) {
      await session.abortTransaction();
      return res.status(400).json({ message: 'Rating không hợp lệ (1-5)' });
    }

    // Check if already reviewed
    const existing = await Review.findOne({ bookId, userId }).session(session);
    if (existing) {
      await session.abortTransaction();
      return res.status(400).json({ message: 'Bạn đã đánh giá cuốn sách này rồi' });
    }

    // Check if verified purchase
    const order = await Order.findOne({
      userId,
      status: 'successful_delivery',
      'items.bookId': bookId
    }).session(session);

    if (!order) {
      await session.abortTransaction();
      return res.status(403).json({ message: 'Bạn chỉ có thể đánh giá những sách đã mua và giao thành công' });
    }

    // Create review
    const review = await Review.create([{
      bookId,
      userId,
      rating,
      content,
      images: images || [],
      isVerifiedPurchase: true,
      isApproved: true // Auto approve for demo
    }], { session });

    // Calculate new average rating using aggregation
    const stats = await Review.aggregate([
      { $match: { bookId: new mongoose.Types.ObjectId(bookId), isApproved: true } },
      { $group: { _id: '$bookId', avgRating: { $avg: '$rating' }, reviewCount: { $sum: 1 } } }
    ]).session(session);

    if (stats.length > 0) {
      await Book.findByIdAndUpdate(bookId, {
        avgRating: Math.round(stats[0].avgRating * 10) / 10,
        reviewCount: stats[0].reviewCount
      }, { session });
    }

    await session.commitTransaction();
    res.status(201).json({ message: 'Đánh giá thành công', review: review[0] });
  } catch (error: any) {
    await session.abortTransaction();
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Bạn đã đánh giá cuốn sách này rồi' });
    }
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  } finally {
    session.endSession();
  }
});

export default router;
