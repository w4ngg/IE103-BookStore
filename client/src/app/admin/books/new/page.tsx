'use client';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { categoryApi, adminBookApi } from '@/lib/api';
import toast from 'react-hot-toast';
import { FileUp, Save, BookPlus, AlertCircle, CheckCircle } from 'lucide-react';
import * as XLSX from 'xlsx';

export default function AddBookPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'manual' | 'excel'>('manual');
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    title: '', author: '', categoryId: '', listPrice: '', coverImageUrl: '', imagesString: '', publisher: '', description: '',
    translator: '', publishingHouse: '', coverType: '', pages: '', dimensions: '', weightGrams: '', isbn: '', releaseDate: '', discountPercent: '0'
  });

  // Excel State
  const [excelData, setExcelData] = useState<any[]>([]);
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    categoryApi.tree().then(res => {
      // Flatten categories for dropdown — thêm trường pathParts để xử lý trùng tên
      const flatten = (cats: any[], prefix = '', parentPath: string[] = []): any[] => {
        let result: any[] = [];
        cats.forEach(c => {
          const currentPath = [...parentPath, c.name];
          result.push({ _id: c._id, name: prefix + c.name, pathParts: currentPath });
          if (c.children?.length) {
            result = result.concat(flatten(c.children, prefix + '-- ', currentPath));
          }
        });
        return result;
      };
      setCategories(flatten(res.data));
    }).catch(() => toast.error('Lỗi tải danh mục'));
  }, []);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.categoryId || !formData.listPrice) {
      return toast.error('Vui lòng điền các trường bắt buộc');
    }

    setLoading(true);
    try {
      const imagesArray = formData.imagesString 
        ? formData.imagesString.split(',').map(url => url.trim()).filter(url => url !== '') 
        : [];

      await adminBookApi.create({
        ...formData,
        images: imagesArray,
        listPrice: Number(formData.listPrice),
        discountPercent: formData.discountPercent ? Number(formData.discountPercent) : 0,
        pages: formData.pages ? Number(formData.pages) : undefined,
        weightGrams: formData.weightGrams ? Number(formData.weightGrams) : undefined,
        // costPrice and stockQuantity are explicitly ignored here to enforce Master Data separation
      });
      toast.success('Đã tạo hồ sơ sách thành công!');
      router.push('/admin/books');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Lỗi khi tạo sách');
    } finally {
      setLoading(false);
    }
  };

  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExcelFile(file);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws);
        setExcelData(data);
      } catch (err) {
        toast.error('File Excel không hợp lệ');
        setExcelData([]);
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleExcelSubmit = async () => {
    if (excelData.length === 0) return toast.error('Không có dữ liệu để import');

    setLoading(true);
    try {
      // Map Excel columns to Backend fields
      const payload = excelData.map((row: any) => {
        const catRaw = row['Tên danh mục'] || row.categoryName || '';
        let mappedCategoryId = null;
        if (catRaw) {
          // Excel: "Sách tiếng Việt / / Manga - Comic / / Manga / / Manga Khác /"
          const parts = String(catRaw).split(/\s*\/\s*\/\s*/).map(s => s.replace(/\/+$/, '').trim()).filter(Boolean);

          // Hàm so sánh mờ (xử lý "..." bị cắt)
          const fuzzyMatch = (a: string, b: string) => {
            const ca = a.replace(/\.{2,}$/, '').trim().toLowerCase();
            const cb = b.trim().toLowerCase();
            if (ca === cb) return true;
            if (ca.length >= 4 && cb.startsWith(ca)) return true;
            if (cb.length >= 4 && ca.startsWith(cb)) return true;
            return false;
          };

          // Ưu tiên 1: Match TOÀN BỘ đường dẫn (chống trùng tên)
          let found = categories.find(c => {
            if (c.pathParts.length !== parts.length) return false;
            return c.pathParts.every((p: string, i: number) => fuzzyMatch(parts[i], p));
          });

          // Ưu tiên 2: Match phần cuối (fallback nếu path không khớp số cấp)
          if (!found && parts.length > 0) {
            const lastPart = parts[parts.length - 1];
            // Tìm tất cả danh mục khớp tên cuối
            const candidates = categories.filter(c => {
              const catName = c.name.replace(/^[- ]+/, '').trim();
              return fuzzyMatch(lastPart, catName);
            });
            // Nếu chỉ có 1 → chắc chắn đúng
            // Nếu có nhiều → ưu tiên cái có path gần nhất
            if (candidates.length === 1) {
              found = candidates[0];
            } else if (candidates.length > 1) {
              // Tìm candidate có nhiều phần path khớp nhất
              found = candidates.reduce((best, c) => {
                const matchCount = c.pathParts.reduce((count: number, p: string, i: number) =>
                  count + (i < parts.length && fuzzyMatch(parts[i], p) ? 1 : 0), 0);
                const bestCount = best.pathParts.reduce((count: number, p: string, i: number) =>
                  count + (i < parts.length && fuzzyMatch(parts[i], p) ? 1 : 0), 0);
                return matchCount > bestCount ? c : best;
              });
            }
          }

          mappedCategoryId = found ? found._id : null;
        }

        const rawCover = row['Ảnh bìa'] || row.coverImageUrl || '';
        const rawImages = row['Ảnh sản phẩm'] || row.images || '';

        return {
          title: row['Tên sách'] || row.title,
          author: row['Tác giả'] || row.author || '',
          categoryId: mappedCategoryId,
          listPrice: (() => {
            const raw = row['Giá niêm yết'] || row['Giá Niêm Yết'] || row['Giá bán'] || row.listPrice || '0';
            // "45.000 đ" → xóa "đ", khoảng trắng, dấu "." → "45000"
            return Number(String(raw).replace(/[đĐ₫\s]/g, '').replace(/\./g, '')) || 0;
          })(),
          discountPercent: (() => {
            const raw = row['Giảm giá (%)'] || row.discountPercent || '0';
            // Lọc bỏ ký tự % và khoảng trắng, giữ lại dấu trừ và dấu chấm thập phân (VD: "-0.2" hoặc "-20")
            const num = parseFloat(String(raw).replace(/[%\s]/g, ''));
            if (isNaN(num)) return 0;
            const absNum = Math.abs(num);
            // Nếu Excel lưu dạng số thực thập phân (VD: 0.2 đại diện cho 20%)
            if (absNum > 0 && absNum < 1) {
              return Math.round(absNum * 100);
            }
            return Math.round(absNum);
          })(),
          coverImageUrl: String(rawCover).trim().replace(/\/+$/, ''),
          images: (() => {
            if (!rawImages) return [];
            const str = String(rawImages).trim();
            // Thử parse JSON array: ["url1", "url2", ...]
            if (str.startsWith('[')) {
              try {
                const arr = JSON.parse(str);
                return Array.isArray(arr) ? arr.map((s: string) => String(s).trim().replace(/\/+$/, '')).filter(Boolean) : [];
              } catch { /* fallback bên dưới */ }
            }
            // Fallback: chuỗi phân cách bằng dấu phẩy
            return str.split(',').map((s: string) => s.trim().replace(/\/+$/, '')).filter(Boolean);
          })(),
          publisher: row['Nhà phát hành'] || row.publisher || '',
          publishingHouse: row['Nhà xuất bản'] || row.publishingHouse || '',
          translator: row['Dịch giả'] || row.translator || '',
          coverType: row['Loại bìa'] || row.coverType || '',
          pages: Number(row['Số trang'] || row.pages) || undefined,
          dimensions: row['Kích thước'] || row.dimensions || '',
          weightGrams: Number(row['Trọng lượng'] || row.weightGrams) || undefined,
          isbn: row['Mã ISBN'] || row.isbn ? String(row['Mã ISBN'] || row.isbn) : undefined,
          releaseDate: (() => {
            const raw = row['Ngày phát hành'] || row.releaseDate;
            if (!raw) return undefined;
            const str = String(raw).trim();
            // Nếu chỉ ghi năm (VD: 2024) → chuyển thành 2024-01-01
            if (/^\d{4}$/.test(str)) return `${str}-01-01`;
            return str;
          })(),
          description: row['Mô tả'] || row.description || '',
        };
      }).filter(b => b.title && b.categoryId); // Filter invalid rows

      // Tự động loại bỏ các phần tử trùng lặp ISBN trong chính file Excel trước khi gửi lên Server
      const uniquePayload: any[] = [];
      const seenIsbns = new Set<string>();
      payload.forEach((b: any) => {
        const isbnKey = String(b.isbn || '').trim();
        if (isbnKey) {
          if (!seenIsbns.has(isbnKey)) {
            seenIsbns.add(isbnKey);
            uniquePayload.push(b);
          }
        } else {
          // Trường hợp không có ISBN (mặc dù schema bắt buộc nhưng cho an toàn)
          uniquePayload.push(b);
        }
      });

      if (uniquePayload.length === 0) {
        setLoading(false);
        return toast.error('Dữ liệu không đúng định dạng. Cần Tên sách và Tên danh mục hợp lệ.');
      }

      const res = await adminBookApi.createBulk(uniquePayload);
      toast.success(res.data.message || 'Import thành công');
      router.push('/admin/books');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Lỗi khi import sách');
    } finally {
      setLoading(false);
    }
  };

  const downloadTemplate = () => {
    const ws = XLSX.utils.json_to_sheet([
      { 'Tên sách': 'Nhà Giả Kim', 'Tác giả': 'Paulo Coelho', 'Tên danh mục': 'Sách Văn Học', 'Giá niêm yết': 79000, 'Giảm giá (%)': 10, 'Ảnh bìa': 'https://...', 'Nhà phát hành': 'Nhã Nam', 'Nhà xuất bản': 'NXB Hội Nhà Văn', 'Dịch giả': 'Lê Chu Cầu', 'Loại bìa': 'bi_mem', 'Số trang': 228, 'Kích thước': '13 x 20.5', 'Trọng lượng': 250, 'Mã ISBN': '8935235226190', 'Ngày phát hành': '2020-10-01', 'Mô tả': 'Sách hay' }
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Books');
    XLSX.writeFile(wb, 'Template_ThemSachMoi.xlsx');
  };

  return (
    <div>
      <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--text-primary)', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 10 }}>
            <BookPlus size={28} style={{ color: 'var(--accent)' }} />
            Thêm Hồ Sơ Sách Mới (Master Data)
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
            Tạo thông tin cơ bản cho sách. Số lượng tồn kho và Giá vốn sẽ được cập nhật ở chức năng <strong>Nhập Kho</strong> sau này.
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 24, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
        <button onClick={() => setActiveTab('manual')} style={{ padding: '8px 16px', borderRadius: 8, fontWeight: 600, transition: '0.2s', background: activeTab === 'manual' ? 'var(--accent)' : 'transparent', color: activeTab === 'manual' ? '#fff' : 'var(--text-secondary)' }}>
          Thêm thủ công
        </button>
        <button onClick={() => setActiveTab('excel')} style={{ padding: '8px 16px', borderRadius: 8, fontWeight: 600, transition: '0.2s', background: activeTab === 'excel' ? 'var(--accent)' : 'transparent', color: activeTab === 'excel' ? '#fff' : 'var(--text-secondary)' }}>
          Import bằng Excel
        </button>
      </div>

      {activeTab === 'manual' && (
        <form onSubmit={handleManualSubmit} className="card" style={{ maxWidth: 800 }}>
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
            <div>
              <label style={{ display: 'block', marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Dịch giả</label>
              <input className="input" value={formData.translator} onChange={e => setFormData({ ...formData, translator: e.target.value })} placeholder="VD: Trịnh Lữ" />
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
              {loading ? 'Đang lưu...' : <><Save size={18} /> Tạo hồ sơ sách</>}
            </button>
          </div>
        </form>
      )}

      {activeTab === 'excel' && (
        <div className="card" style={{ maxWidth: 800 }}>
          <div style={{ background: 'var(--bg-secondary)', padding: 20, borderRadius: 12, marginBottom: 24 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <AlertCircle size={24} style={{ color: 'var(--accent)', flexShrink: 0 }} />
              <div>
                <h3 style={{ fontWeight: 700, fontSize: 16, marginBottom: 8 }}>Hướng dẫn Import</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 12 }}>
                  Vui lòng tải File Mẫu (Template) về, điền dữ liệu theo đúng tên cột và tải lên. Hệ thống sẽ tự động tạo hồ sơ sách với <strong>Tồn kho = 0</strong>.
                </p>
                <button onClick={downloadTemplate} className="btn-outline" style={{ padding: '6px 12px', fontSize: 13 }}>
                  Tải File Mẫu (.xlsx)
                </button>
              </div>
            </div>
          </div>

          <div style={{ border: '2px dashed var(--border-hover)', padding: '40px 20px', borderRadius: 12, textAlign: 'center', marginBottom: 24 }}>
            <FileUp size={48} style={{ color: 'var(--text-muted)', margin: '0 auto 16px' }} />
            <p style={{ fontWeight: 600, marginBottom: 8 }}>{excelFile ? excelFile.name : 'Kéo thả hoặc chọn file Excel'}</p>
            <input type="file" accept=".xlsx, .xls" ref={fileInputRef} onChange={handleExcelUpload} style={{ display: 'none' }} />
            <button type="button" onClick={() => fileInputRef.current?.click()} className="btn-secondary" style={{ marginTop: 8 }}>
              Chọn File
            </button>
          </div>

          {excelData.length > 0 && (
            <div style={{ marginBottom: 24 }}>
              <p style={{ fontWeight: 600, marginBottom: 12, color: 'var(--success)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle size={18} />
                Phát hiện {excelData.length} bản ghi hợp lệ
              </p>
              <div style={{ overflowX: 'auto', background: 'var(--bg-secondary)', borderRadius: 8, padding: 12 }}>
                <table style={{ width: '100%', fontSize: 13, textAlign: 'left' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border)' }}>
                      <th style={{ padding: '8px' }}>Tên sách</th>
                      <th style={{ padding: '8px' }}>Tác giả</th>
                      <th style={{ padding: '8px' }}>Danh mục</th>
                      <th style={{ padding: '8px' }}>Giá niêm yết</th>
                    </tr>
                  </thead>
                  <tbody>
                    {excelData.slice(0, 5).map((row, i) => (
                      <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                        <td style={{ padding: '8px' }}>{row['Tên sách'] || row.title}</td>
                        <td style={{ padding: '8px' }}>{row['Tác giả'] || row.author}</td>
                        <td style={{ padding: '8px' }}>{row['Tên danh mục'] || row.categoryName}</td>
                        <td style={{ padding: '8px' }}>{row['Giá niêm yết'] || row.listPrice}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {excelData.length > 5 && <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8, textAlign: 'center' }}>... và {excelData.length - 5} dòng khác</p>}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
            <button type="button" onClick={() => { setExcelData([]); setExcelFile(null); }} className="btn-outline">Hủy</button>
            <button type="button" onClick={handleExcelSubmit} className="btn-primary" disabled={loading || excelData.length === 0}>
              {loading ? 'Đang xử lý...' : 'Xác nhận Import'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
