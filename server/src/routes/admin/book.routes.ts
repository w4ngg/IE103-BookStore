import { Router } from 'express';
import Book from '../../models/Book';
import { auth } from '../../middlewares/auth';
import { requireAdmin } from '../../middlewares/role';
import slugify from 'slugify';
import { logAdminAction } from '../../utils/adminLogger';

const router = Router();
router.use(auth, requireAdmin);

// GET /api/admin/books
router.get('/', async (req, res) => {
  try {
    const { page = '1', limit = '20', search, category, isActive } = req.query;
    const filter: any = {};
    if (search) {
      filter.$or = [
        { title: { $regex: String(search), $options: 'i' } },
        { isbn: { $regex: String(search), $options: 'i' } },
        { author: { $regex: String(search), $options: 'i' } }
      ];
    }
    if (category) filter.categoryId = category;
    if (isActive !== undefined) filter.isActive = isActive === 'true';

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Number(limit));
    const [books, total] = await Promise.all([
      Book.find(filter).sort({ slug: 1 }).skip((pageNum - 1) * limitNum).limit(limitNum).populate('categoryId', 'name slug'),
      Book.countDocuments(filter),
    ]);
    res.json({ books, pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) } });
  } catch (error: any) { res.status(500).json({ message: 'Lỗi server', error: error.message }); }
});

// POST /api/admin/books
router.post('/', async (req, res) => {
  try {
    const data = req.body;
    if (!data.isbn) return res.status(400).json({ message: 'Mã ISBN là bắt buộc' });
    if (!data.slug) data.slug = slugify(data.title, { lower: true, strict: true });

    // Kiểm tra trùng ISBN
    const existingISBN = await Book.findOne({ isbn: data.isbn.trim() });
    if (existingISBN) {
      return res.status(400).json({ message: `Mã ISBN "${data.isbn}" đã tồn tại (sách: "${existingISBN.title}")` });
    }

    // Force stock and cost to 0 for new books as per requirements
    data.stockQuantity = 0;
    data.costPrice = 0;

    const book = await Book.create(data);
    
    await logAdminAction(req, 'CREATE_BOOK', 'Book', book._id, null, { title: book.title, isbn: book.isbn });
    
    res.status(201).json(book);
  } catch (error: any) { res.status(500).json({ message: 'Lỗi server', error: error.message }); }
});

// POST /api/admin/books/bulk
router.post('/bulk', async (req, res) => {
  try {
    const data = req.body;
    if (!Array.isArray(data)) return res.status(400).json({ message: 'Dữ liệu phải là một mảng' });

    // Kiểm tra tất cả sách đều có ISBN
    const missingISBN = data.filter((item: any) => !item.isbn);
    if (missingISBN.length > 0) {
      return res.status(400).json({
        message: `${missingISBN.length} sách thiếu mã ISBN: ${missingISBN.slice(0, 3).map((b: any) => `"${b.title}"`).join(', ')}${missingISBN.length > 3 ? '...' : ''}`
      });
    }

    // Kiểm tra trùng ISBN trong chính file Excel
    const isbnList = data.map((item: any) => String(item.isbn).trim());
    const duplicateInFile = isbnList.filter((isbn: string, i: number) => isbnList.indexOf(isbn) !== i);
    if (duplicateInFile.length > 0) {
      return res.status(400).json({
        message: `Mã ISBN bị trùng trong file: ${[...new Set(duplicateInFile)].slice(0, 5).join(', ')}`
      });
    }

    // Kiểm tra trùng ISBN với database
    const existingBooks = await Book.find({ isbn: { $in: isbnList } }).select('isbn title');
    if (existingBooks.length > 0) {
      return res.status(400).json({
        message: `${existingBooks.length} mã ISBN đã tồn tại: ${existingBooks.slice(0, 3).map(b => `"${b.isbn}" (${b.title})`).join(', ')}${existingBooks.length > 3 ? '...' : ''}`
      });
    }

    const formattedData = data.map((item: any) => {
      const baseSlug = item.slug || slugify(item.title, { lower: true, strict: true });
      const uniqueSuffix = Math.random().toString(36).substring(2, 8);
      
      return {
        ...item,
        isbn: String(item.isbn).trim(),
        slug: `${baseSlug}-${uniqueSuffix}`, // Prevent slug collisions
        stockQuantity: 0, // Force 0
        costPrice: 0, // Force 0
      };
    });

    const books = await Book.insertMany(formattedData);
    
    await logAdminAction(req, 'BULK_CREATE_BOOK', 'Book', null, null, { count: books.length });
    
    res.status(201).json({ message: `Đã thêm ${books.length} cuốn sách`, count: books.length });
  } catch (error: any) {
    console.error('❌ Bulk import error:', error.message);
    // Hiển thị chi tiết lỗi validation
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: `Lỗi validation: ${error.message}` });
    }
    // Lỗi duplicate key (slug hoặc isbn trùng)
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0] || 'unknown';
      const value = error.keyValue?.[field] || '';
      return res.status(400).json({ message: `Trùng ${field}: "${value}". Sách này có thể đã tồn tại.` });
    }
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// GET /api/admin/books/:id
router.get('/:id', async (req, res) => {
  try {
    const book = await Book.findById(req.params.id).populate('categoryId', 'name');
    if (!book) return res.status(404).json({ message: 'Sách không tồn tại' });
    res.json(book);
  } catch (error: any) { res.status(500).json({ message: 'Lỗi server', error: error.message }); }
});

// PUT /api/admin/books/:id
router.put('/:id', async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ message: 'Sách không tồn tại' });

    // Xử lý giá trị rỗng từ form gửi lên (tránh lỗi enum)
    if (req.body.coverType === '') req.body.coverType = undefined;

    // Chỉ cho phép update các trường an toàn (whitelist)
    const allowedUpdates = [
      'title', 'author', 'publisher', 'publishedYear', 'translator',
      'language', 'weight', 'dimensions', 'pageCount', 'coverType',
      'categoryId', 'description', 'listPrice', 'discountPercent',
      'isbn', 'slug', 'isActive', 'coverImageUrl', 'images'
    ];
    
    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        (book as any)[field] = req.body[field];
      }
    });
    
    // Gọi .save() để lưu (finalPrice sẽ do Atlas Trigger tính)
    await book.save();
    
    await logAdminAction(req, 'UPDATE_BOOK', 'Book', book._id, null, { title: book.title, updates: req.body });
    
    res.json(book);
  } catch (error: any) { 
    console.error('Lỗi update sách:', error);
    res.status(500).json({ message: 'Lỗi server', error: error.message }); 
  }
});

// DELETE /api/admin/books/:id (soft delete)
router.delete('/:id', async (req, res) => {
  try {
    await Book.findByIdAndUpdate(req.params.id, { isActive: false });
    
    await logAdminAction(req, 'DELETE_BOOK', 'Book', req.params.id, null, { isActive: false });
    
    res.json({ message: 'Đã ẩn sách' });
  } catch (error: any) { res.status(500).json({ message: 'Lỗi server', error: error.message }); }
});

export default router;
