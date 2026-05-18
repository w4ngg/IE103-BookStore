import { Router } from 'express';
import Category from '../../models/Category';
import Book from '../../models/Book';
import { auth } from '../../middlewares/auth';
import { requireAdmin } from '../../middlewares/role';
import { logAdminAction } from '../../utils/adminLogger';
import slugify from 'slugify';

const router = Router();
router.use(auth, requireAdmin);

router.get('/', async (_req, res) => {
  try { res.json(await Category.find().sort({ level: 1, sortOrder: 1 })); }
  catch (e: any) { res.status(500).json({ message: e.message }); }
});

router.post('/', async (req, res) => {
  try {
    const data = req.body;
    if (!data.slug) {
      data.slug = slugify(data.name, { lower: true, strict: true });
    }

    if (data.parentId) {
      const parent = await Category.findById(data.parentId);
      if (!parent) return res.status(404).json({ message: 'Danh mục cha không tồn tại' });
      data.level = parent.level + 1;
    } else {
      data.level = 0;
    }

    const cat = await Category.create(data);
    await logAdminAction(req, 'CREATE_CATEGORY', 'Category', cat._id, null, data);
    res.status(201).json(cat);
  } catch (e: any) { res.status(500).json({ message: e.message }); }
});

router.put('/:id', async (req, res) => {
  try {
    // We intentionally don't allow changing parentId to avoid complex level recalculations and circular dependencies.
    const { name, slug, isActive, sortOrder, imageUrl } = req.body;
    
    const cat = await Category.findById(req.params.id);
    if (!cat) return res.status(404).json({ message: 'Danh mục không tồn tại' });

    const updates: any = {};
    if (name !== undefined) updates.name = name;
    if (slug !== undefined) updates.slug = slug;
    if (isActive !== undefined) updates.isActive = isActive;
    if (sortOrder !== undefined) updates.sortOrder = sortOrder;
    if (imageUrl !== undefined) updates.imageUrl = imageUrl;

    const oldData = { ...cat.toObject() };
    Object.assign(cat, updates);
    await cat.save();

    await logAdminAction(req, 'UPDATE_CATEGORY', 'Category', cat._id, oldData, updates);
    res.json(cat);
  } catch (e: any) { res.status(500).json({ message: e.message }); }
});

router.delete('/:id', async (req, res) => {
  try {
    const categoryId = req.params.id;

    // Safety checks
    const hasChildren = await Category.exists({ parentId: categoryId, isActive: true });
    if (hasChildren) {
      return res.status(400).json({ message: 'Không thể xóa vì danh mục này đang có danh mục con.' });
    }

    const hasBooks = await Book.exists({ categoryId: categoryId, isActive: true });
    if (hasBooks) {
      return res.status(400).json({ message: 'Không thể xóa vì danh mục này đang chứa sách. Vui lòng chuyển sách sang danh mục khác.' });
    }

    await Category.findByIdAndDelete(categoryId);
    await logAdminAction(req, 'DELETE_CATEGORY', 'Category', categoryId, { isActive: true }, { deleted: true });
    res.json({ message: 'Đã xóa vĩnh viễn danh mục' });
  } catch (e: any) { res.status(500).json({ message: e.message }); }
});

export default router;
