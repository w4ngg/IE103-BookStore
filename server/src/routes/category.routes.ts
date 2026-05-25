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

    // Load all categories to RAM to prevent N+1 queries (Category tree is usually small)
    const allCategories = await Category.find({ isActive: true }).lean();
    const catMap = new Map(allCategories.map(c => [c._id.toString(), c]));

    // Build breadcrumb — đi ngược từ con lên cha in-memory
    const breadcrumb: { _id: string; name: string; slug: string }[] = [];
    let current: any = category.toObject();
    while (current) {
      breadcrumb.unshift({ _id: current._id.toString(), name: current.name, slug: current.slug });
      if (current.parentId) {
        current = catMap.get(current.parentId.toString());
      } else {
        break;
      }
    }

    // Get direct children in-memory
    const children = allCategories
      .filter(c => c.parentId?.toString() === category._id.toString())
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

    // Get ALL descendant IDs (đệ quy) for book querying in-memory
    const getAllDescendantIdsMemory = (parentIdStr: string): string[] => {
      const kids = allCategories.filter(c => c.parentId?.toString() === parentIdStr);
      let ids = kids.map(k => k._id.toString());
      for (const kid of kids) {
        ids = ids.concat(getAllDescendantIdsMemory(kid._id.toString()));
      }
      return ids;
    };
    const descendantIds = getAllDescendantIdsMemory(category._id.toString());
    const allIds = [category._id.toString(), ...descendantIds];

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
