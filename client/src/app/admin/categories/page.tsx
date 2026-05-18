'use client';
import { useEffect, useState } from 'react';
import { adminCategoryApi } from '@/lib/api';
import toast from 'react-hot-toast';
import { Plus, Edit2, Trash2, Folder, FolderTree, AlertCircle, ChevronDown, ChevronRight, Eye, EyeOff } from 'lucide-react';

interface Category {
  _id: string;
  name: string;
  slug: string;
  parentId: string | null;
  level: number;
  isActive: boolean;
  sortOrder: number;
  children?: Category[];
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({ name: '', slug: '', parentId: '', isActive: true, sortOrder: 0 });

  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});

  const toggleNode = (id: string) => {
    setExpandedNodes(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const { data } = await adminCategoryApi.getAll();
      setCategories(buildTree(data));
    } catch (err) {
      toast.error('Lỗi tải danh mục');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const buildTree = (flatList: Category[]) => {
    const map = new Map<string, Category>();
    const roots: Category[] = [];

    flatList.forEach(item => {
      map.set(item._id, { ...item, children: [] });
    });

    flatList.forEach(item => {
      if (item.parentId && map.has(item.parentId)) {
        map.get(item.parentId)!.children!.push(map.get(item._id)!);
      } else {
        roots.push(map.get(item._id)!);
      }
      // Default expand all nodes initially
      setExpandedNodes(prev => ({ ...prev, [item._id]: true }));
    });

    return roots;
  };

  const handleOpenModal = (parentId: string | null = null, editCat: Category | null = null) => {
    if (editCat) {
      setEditingId(editCat._id);
      setFormData({
        name: editCat.name,
        slug: editCat.slug,
        parentId: editCat.parentId || '',
        isActive: editCat.isActive,
        sortOrder: editCat.sortOrder || 0
      });
    } else {
      setEditingId(null);
      setFormData({ name: '', slug: '', parentId: parentId || '', isActive: true, sortOrder: 0 });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) return toast.error('Vui lòng nhập tên danh mục');

    try {
      const payload: any = { ...formData };
      if (!payload.parentId) payload.parentId = null;

      if (editingId) {
        // Remove parentId from payload during edit to prevent tree breaking
        delete payload.parentId;
        await adminCategoryApi.update(editingId, payload);
        toast.success('Đã cập nhật danh mục');
      } else {
        await adminCategoryApi.create(payload);
        toast.success('Đã tạo danh mục mới');
      }
      setIsModalOpen(false);
      fetchCategories();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Lỗi khi lưu');
    }
  };

  const handleToggleActive = async (id: string, currentStatus: boolean) => {
    try {
      await adminCategoryApi.update(id, { isActive: !currentStatus });
      toast.success(currentStatus ? 'Đã ẩn danh mục' : 'Đã hiện danh mục');
      fetchCategories();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Lỗi khi cập nhật trạng thái');
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`NGUY HIỂM: Bạn có chắc muốn XÓA VĨNH VIỄN danh mục "${name}"?\nHành động này không thể hoàn tác.`)) return;
    try {
      await adminCategoryApi.delete(id);
      toast.success('Đã xóa vĩnh viễn danh mục');
      fetchCategories();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Lỗi khi xóa');
    }
  };

  const renderTree = (nodes: Category[]) => {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {nodes.map(node => {
          const hasChildren = node.children && node.children.length > 0;
          const isExpanded = expandedNodes[node._id];
          const paddingScale = Math.max(12 - node.level * 2, 8); // Smaller padding for children
          const fontScale = Math.max(14 - node.level, 12); // Smaller font for children

          return (
            <div key={node._id}>
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: `${paddingScale}px 16px`, background: node.level === 0 ? 'var(--bg-secondary)' : 'transparent',
                borderRadius: 8,
                border: node.level === 0 ? '1px solid var(--border)' : '1px dashed var(--border)',
                marginLeft: node.level * 32, // Indentation
                opacity: node.isActive ? 1 : 0.6,
                transition: 'all 0.2s'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {hasChildren ? (
                    <button onClick={() => toggleNode(node._id)} style={{ padding: 4, background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex' }}>
                      {isExpanded ? <ChevronDown size={16} color="var(--text-muted)" /> : <ChevronRight size={16} color="var(--text-muted)" />}
                    </button>
                  ) : (
                    <div style={{ width: 24 }}></div> /* Spacer for alignment */
                  )}
                  {node.level === 0 ? <FolderTree size={18} color="var(--purple)" /> : <Folder size={14} color="var(--text-muted)" />}
                  <div>
                    <div style={{ fontWeight: node.level === 0 ? 600 : 500, fontSize: fontScale, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
                      {node.name}
                      {!node.isActive && <span style={{ fontSize: 10, padding: '2px 6px', background: 'var(--red)', color: 'white', borderRadius: 4 }}>Đã ẩn</span>}
                    </div>
                    {node.level === 0 && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>/{node.slug}</div>}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  {node.level < 3 && ( // Cho phép tạo danh mục con tới 4 cấp (0, 1, 2, 3)
                    <button onClick={() => handleOpenModal(node._id)} className="btn-outline" style={{ padding: '4px 10px', fontSize: 12 }}>
                      <Plus size={14} /> Thêm
                    </button>
                  )}
                  <button onClick={() => handleToggleActive(node._id, node.isActive)} className="btn-outline" style={{ padding: '4px', color: node.isActive ? 'var(--text-muted)' : 'var(--green)' }} title={node.isActive ? "Ẩn danh mục" : "Hiện danh mục"}>
                    {node.isActive ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                  <button onClick={() => handleOpenModal(null, node)} className="btn-outline" style={{ padding: '4px', color: 'var(--blue)' }} title="Sửa danh mục">
                    <Edit2 size={14} />
                  </button>
                  <button onClick={() => handleDelete(node._id, node.name)} className="btn-outline" style={{ padding: '4px', color: 'var(--red)' }} title="Xóa vĩnh viễn">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {/* Recursively render children if expanded */}
              {hasChildren && isExpanded && (
                <div style={{ marginTop: 6 }}>
                  {renderTree(node.children!)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--text-primary)', marginBottom: 4 }}>
            Cây Danh Mục (Category Tree)
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Thiết lập cấu trúc thư mục cho nhà sách của bạn (Tối đa 3 cấp)</p>
        </div>
        <button onClick={() => handleOpenModal(null)} className="btn-primary">
          <Plus size={16} /> Thêm Danh Mục Gốc
        </button>
      </div>

      <div className="card" style={{ padding: 24 }}>
        {loading ? (
          <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Đang tải danh mục...</p>
        ) : categories.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
            Chưa có danh mục nào. Hãy tạo danh mục gốc đầu tiên!
          </div>
        ) : (
          renderTree(categories)
        )}
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
        }}>
          <div className="card" style={{ width: '100%', maxWidth: 500, padding: 24 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>
              {editingId ? 'Sửa Danh Mục' : formData.parentId ? 'Thêm Danh Mục Con' : 'Thêm Danh Mục Gốc'}
            </h2>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

              <div>
                <label className="label">Tên danh mục *</label>
                <input required className="input" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} placeholder="VD: Sách Văn Học" />
              </div>

              <div>
                <label className="label">Đường dẫn (Slug)</label>
                <input className="input" value={formData.slug} onChange={e => setFormData({ ...formData, slug: e.target.value })} placeholder="Để trống để tự động tạo từ tên" />
              </div>

              {editingId && (
                <div style={{ padding: 12, background: 'rgba(255,165,0,0.1)', borderRadius: 8, display: 'flex', gap: 8, alignItems: 'center' }}>
                  <AlertCircle size={16} color="orange" />
                  <span style={{ fontSize: 13, color: 'var(--text-primary)' }}>Không thể đổi Danh mục Cha sau khi tạo để đảm bảo an toàn dữ liệu.</span>
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input type="checkbox" id="isActive" checked={formData.isActive} onChange={e => setFormData({ ...formData, isActive: e.target.checked })} />
                <label htmlFor="isActive" style={{ fontSize: 14 }}>Hiển thị danh mục này</label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 8 }}>
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn-outline">Hủy</button>
                <button type="submit" className="btn-primary">{editingId ? 'Lưu thay đổi' : 'Tạo mới'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
