import { Router } from 'express';
import Category from '../models/Category';

const router = Router();

// GET /api/categories — full tree (hỗ trợ đa cấp)
router.get('/', async (_req, res) => {
  try {
    const categories = await Category.find({ isActive: true }).sort({ level: 1, sortOrder: 1 });

    // Build tree đệ quy — hỗ trợ không giới hạn cấp
    const buildTree = (parentId: string | null): any[] => {
      return categories
        .filter(c => {
          if (parentId === null) return !c.parentId;
          return c.parentId?.toString() === parentId;
        })
        .map(c => ({
          ...c.toObject(),
          children: buildTree(c._id.toString()),
        }));
    };

    res.json(buildTree(null));
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

// GET /api/categories/:slug
router.get('/:slug', async (req, res) => {
  try {
    const category = await Category.findOne({ slug: req.params.slug, isActive: true });
    if (!category) {
      return res.status(404).json({ message: 'Danh mục không tồn tại' });
    }

    // Build breadcrumb — đi ngược từ con lên cha
    const breadcrumb: { _id: string; name: string; slug: string }[] = [];
    let current = category;
    while (current) {
      breadcrumb.unshift({ _id: current._id.toString(), name: current.name, slug: current.slug });
      if (current.parentId) {
        current = await Category.findById(current.parentId);
      } else {
        break;
      }
    }

    // Get direct children
    const children = await Category.find({ parentId: category._id, isActive: true }).sort({ sortOrder: 1 });

    // Get ALL descendant IDs (đệ quy) for book querying
    const getAllDescendantIds = async (parentId: any): Promise<any[]> => {
      const kids = await Category.find({ parentId, isActive: true }).select('_id');
      let ids = kids.map(k => k._id);
      for (const kid of kids) {
        const grandKids = await getAllDescendantIds(kid._id);
        ids = ids.concat(grandKids);
      }
      return ids;
    };
    const descendantIds = await getAllDescendantIds(category._id);
    const allIds = [category._id, ...descendantIds];

    res.json({
      category: { ...category.toObject(), children },
      categoryIds: allIds,
      breadcrumb,
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Lỗi server', error: error.message });
  }
});

export default router;
