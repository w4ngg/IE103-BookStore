'use client';
import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { categoryApi, adminBookApi } from '@/lib/api';
import toast from 'react-hot-toast';
import { Save, Edit3 } from 'lucide-react';

export default function EditBookPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const { id } = use(params);

  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  const [formData, setFormData] = useState({
    title: '', author: '', categoryId: '', listPrice: '', coverImageUrl: '', imagesString: '', publisher: '', description: '',
    translator: '', publishingHouse: '', coverType: '', pages: '', dimensions: '', weightGrams: '', isbn: '', releaseDate: '', discountPercent: '0'
  });

  useEffect(() => {
    // Fetch categories and book data concurrently
    Promise.all([
      categoryApi.tree(),
      adminBookApi.getById(id)
    ]).then(([catRes, bookRes]) => {
      // Flatten categories for dropdown
      const flatten = (cats: any[], prefix = ''): any[] => {
        let result: any[] = [];
        cats.forEach(c => {
          result.push({ _id: c._id, name: prefix + c.name });
          if (c.children?.length) {
            result = result.concat(flatten(c.children, prefix + '-- '));
          }
        });
        return result;
      };
      setCategories(flatten(catRes.data));

      // Set book data
      const book = bookRes.data;
      setFormData({
        title: book.title || '',
        author: book.author || '',
        categoryId: typeof book.categoryId === 'object' ? book.categoryId._id : book.categoryId || '',
        listPrice: book.listPrice?.toString() || '',
        discountPercent: book.discountPercent?.toString() || '0',
        coverImageUrl: book.coverImageUrl || '',
        imagesString: book.images?.join(', ') || '',
        publisher: book.publisher || '',
        publishingHouse: book.publishingHouse || '',
        translator: book.translator || '',
        coverType: book.coverType || '',
        pages: book.pages?.toString() || '',
        dimensions: book.dimensions || '',
        weightGrams: book.weightGrams?.toString() || '',
        isbn: book.isbn || '',
        releaseDate: book.releaseDate ? new Date(book.releaseDate).toISOString().split('T')[0] : '',
        description: book.description || ''
      });
    }).catch(() => {
      toast.error('Không thể tải thông tin sách');
      router.push('/admin/books');
    }).finally(() => {
      setInitialLoading(false);
    });
  }, [id, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.categoryId || !formData.listPrice) {
      return toast.error('Vui lòng điền các trường bắt buộc');
    }

    setLoading(true);
    try {
      const imagesArray = formData.imagesString 
        ? formData.imagesString.split(',').map(url => url.trim()).filter(url => url !== '') 
        : [];

      await adminBookApi.update(id, {
        ...formData,
        images: imagesArray,
        listPrice: Number(formData.listPrice),
        discountPercent: formData.discountPercent ? Number(formData.discountPercent) : 0,
        pages: formData.pages ? Number(formData.pages) : undefined,
        weightGrams: formData.weightGrams ? Number(formData.weightGrams) : undefined,
        // We do not include costPrice or stockQuantity here. They should be managed via Inventory.
      });
      toast.success('Cập nhật thông tin sách thành công!');
      router.push('/admin/books');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Lỗi khi cập nhật sách');
    } finally {
      setLoading(false);
    }
  };

  if (initialLoading) {
    return <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Đang tải dữ liệu...</div>;
  }

  return (
    <div>
      <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--text-primary)', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 10 }}>
            <Edit3 size={28} style={{ color: 'var(--accent)' }} />
            Cập nhật Hồ Sơ Sách
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
            Chỉnh sửa các thông tin cơ bản của sách. Việc cập nhật số lượng và giá vốn vui lòng thực hiện ở phần Nhập Kho.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="card" style={{ maxWidth: 800 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Tên sách *</label>
            <input className="input" required value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} placeholder="VD: Đắc Nhân Tâm" />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Tác giả</label>
            <input className="input" value={formData.author} onChange={e => setFormData({ ...formData, author: e.target.value })} placeholder="VD: Dale Carnegie" />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 20, marginBottom: 20 }}>
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Danh mục *</label>
            <select className="input" required value={formData.categoryId} onChange={e => setFormData({ ...formData, categoryId: e.target.value })}>
              <option value="">-- Chọn danh mục --</option>
              {categories.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Giá niêm yết (VNĐ) *</label>
            <input className="input" type="number" required min="0" value={formData.listPrice} onChange={e => setFormData({ ...formData, listPrice: e.target.value })} placeholder="VD: 150000" />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Giảm giá mặc định (%)</label>
            <input className="input" type="number" min="0" max="100" value={formData.discountPercent} onChange={e => setFormData({ ...formData, discountPercent: e.target.value })} placeholder="VD: 10" />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Link Ảnh bìa chính (1 ảnh)</label>
            <input className="input" value={formData.coverImageUrl} onChange={e => setFormData({ ...formData, coverImageUrl: e.target.value })} placeholder="https://..." />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Link các Ảnh phụ (Cách nhau bằng dấu phẩy)</label>
            <textarea className="input" style={{ minHeight: 46, paddingTop: 12 }} value={formData.imagesString} onChange={e => setFormData({ ...formData, imagesString: e.target.value })} placeholder="https://anh1.jpg, https://anh2.jpg" />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Nhà phát hành (Cty phân phối)</label>
            <input className="input" value={formData.publisher} onChange={e => setFormData({ ...formData, publisher: e.target.value })} placeholder="VD: Nhã Nam, Alpha Books" />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Dịch giả</label>
            <input className="input" value={formData.translator} onChange={e => setFormData({ ...formData, translator: e.target.value })} placeholder="VD: Trịnh Lữ" />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Nhà xuất bản (NXB cấp phép)</label>
            <input className="input" value={formData.publishingHouse} onChange={e => setFormData({ ...formData, publishingHouse: e.target.value })} placeholder="VD: NXB Trẻ" />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 20, marginBottom: 20 }}>
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Loại bìa</label>
            <select className="input" value={formData.coverType} onChange={e => setFormData({ ...formData, coverType: e.target.value })}>
              <option value="">-- Chọn --</option>
              <option value="bi_mem">Bìa mềm</option>
              <option value="bi_cung">Bìa cứng</option>
              <option value="bi_gap">Bìa gập</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Số trang</label>
            <input className="input" type="number" min="1" value={formData.pages} onChange={e => setFormData({ ...formData, pages: e.target.value })} placeholder="VD: 300" />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Kích thước (cm)</label>
            <input className="input" value={formData.dimensions} onChange={e => setFormData({ ...formData, dimensions: e.target.value })} placeholder="VD: 14 x 20.5" />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 20, marginBottom: 20 }}>
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Trọng lượng (gram)</label>
            <input className="input" type="number" min="0" value={formData.weightGrams} onChange={e => setFormData({ ...formData, weightGrams: e.target.value })} placeholder="VD: 250" />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Mã ISBN (Mã vạch)</label>
            <input className="input" value={formData.isbn} onChange={e => setFormData({ ...formData, isbn: e.target.value })} placeholder="VD: 8935235226190" />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Ngày phát hành</label>
            <input className="input" type="date" value={formData.releaseDate} onChange={e => setFormData({ ...formData, releaseDate: e.target.value })} />
          </div>
        </div>

        <div style={{ marginBottom: 24 }}>
          <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Mô tả sách</label>
          <textarea className="input" rows={5} value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} placeholder="Giới thiệu nội dung sách..." />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <button type="button" onClick={() => router.push('/admin/books')} className="btn-outline">Hủy</button>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Đang lưu...' : <><Save size={18} /> Lưu thay đổi</>}
          </button>
        </div>
      </form>
    </div>
  );
}
