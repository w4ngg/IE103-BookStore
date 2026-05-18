'use client';
import { useState, useRef, useEffect } from 'react';
import { adminPromotionApi } from '@/lib/api';
import api from '@/lib/api';
import { formatPrice } from '@/lib/constants';
import { Search, Trash2, ArrowLeft, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function NewFlashSalePage() {
  const router = useRouter();
  const [form, setForm] = useState({
    title: '',
    startTime: '',
    endTime: '',
  });

  const [items, setItems] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (!searchQuery.trim()) {
        setSearchResults([]);
        return;
      }
      setSearching(true);
      try {
        const { data } = await api.get('/admin/books', { params: { search: searchQuery, limit: 10 } });
        setSearchResults(data.books || []);
      } catch (err) {
        console.error(err);
      } finally {
        setSearching(false);
      }
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  const handleAddBook = (book: any) => {
    if (items.find(i => i.bookId === book._id)) {
      toast.error('Sách này đã có trong danh sách');
      return;
    }
    setItems([...items, {
      bookId: book._id,
      bookDetails: book, // for UI display
      salePrice: book.finalPrice, // default to current price
      quantityLimit: 100,
    }]);
    setSearchQuery('');
    setShowResults(false);
  };

  const handleRemoveBook = (bookId: string) => {
    setItems(items.filter(i => i.bookId !== bookId));
  };

  const updateItem = (bookId: string, field: string, value: string) => {
    setItems(items.map(i => i.bookId === bookId ? { ...i, [field]: Number(value) } : i));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return toast.error('Vui lòng chọn ít nhất 1 sản phẩm');
    if (!form.title || !form.startTime || !form.endTime) return toast.error('Vui lòng điền đủ thông tin sự kiện');

    setSaving(true);
    try {
      const payload = {
        title: form.title,
        startTime: new Date(form.startTime),
        endTime: new Date(form.endTime),
        items: items.map((i, index) => ({
          bookId: i.bookId,
          salePrice: i.salePrice,
          quantityLimit: i.quantityLimit,
          sortOrder: index
        }))
      };

      await adminPromotionApi.createFlashSale(payload);
      toast.success('Tạo Flash Sale thành công');
      router.push('/admin/promotions/flash-sales');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Lỗi khi tạo');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <Link href="/admin/promotions/flash-sales" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', marginBottom: 20, textDecoration: 'none', fontSize: 14, fontWeight: 600 }}>
        <ArrowLeft size={16} /> Quay lại
      </Link>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--text-primary)' }}>
          Tạo chiến dịch Flash Sale
        </h1>
        <button onClick={handleSubmit} disabled={saving} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Save size={18} /> {saving ? 'Đang lưu...' : 'Lưu chiến dịch'}
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 24 }}>

        {/* Left Col: Items */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: 20, borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Sản phẩm tham gia ({items.length})</h2>

            <div style={{ position: 'relative' }} ref={searchRef}>
              <Search size={18} style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                className="input"
                placeholder="Tìm tên sách hoặc ISBN để thêm vào Flash Sale..."
                value={searchQuery}
                onChange={e => { setSearchQuery(e.target.value); setShowResults(true); }}
                onFocus={() => setShowResults(true)}
                style={{ paddingLeft: 46 }}
              />

              {showResults && searchQuery && (
                <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, marginTop: 8, boxShadow: '0 10px 30px rgba(0,0,0,0.1)', zIndex: 100, maxHeight: 400, overflowY: 'auto' }}>
                  {searching ? (
                    <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)' }}>Đang tìm kiếm...</div>
                  ) : searchResults.length === 0 ? (
                    <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)' }}>Không tìm thấy sách</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      {searchResults.map(book => (
                        <div key={book._id} onClick={() => handleAddBook(book)}
                          style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12, cursor: 'pointer', borderBottom: '1px solid var(--border)' }}
                          className="hover:bg-[var(--bg-secondary)]"
                        >
                          {book.coverImageUrl ? (
                            <img src={book.coverImageUrl} alt="" style={{ width: 40, height: 55, objectFit: 'cover', borderRadius: 4 }} />
                          ) : (
                            <div style={{ width: 40, height: 55, background: 'var(--bg-secondary)', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>📚</div>
                          )}
                          <div style={{ flex: 1 }}>
                            <p style={{ fontWeight: 600, fontSize: 14 }}>{book.title}</p>
                            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>Giá hiện tại: {formatPrice(book.finalPrice)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', fontSize: 12, color: 'var(--text-muted)' }}>
                <th style={{ padding: '12px 16px', textAlign: 'left' }}>Sản phẩm</th>
                <th style={{ padding: '12px 16px', textAlign: 'right', width: 140 }}>Giá Sale (VNĐ)</th>
                <th style={{ padding: '12px 16px', textAlign: 'center', width: 120 }}>Giới hạn (Cuốn)</th>
                <th style={{ padding: '12px 16px', textAlign: 'center', width: 60 }}></th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr><td colSpan={4} style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Hãy tìm và chọn sản phẩm ở ô phía trên</td></tr>
              ) : items.map(item => (
                <tr key={item.bookId} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                      {item.bookDetails.coverImageUrl ? (
                        <img src={item.bookDetails.coverImageUrl} style={{ width: 40, height: 55, objectFit: 'cover', borderRadius: 4 }} alt="" />
                      ) : (
                        <div style={{ width: 40, height: 55, background: 'var(--bg-secondary)', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>📚</div>
                      )}
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 600 }}>{item.bookDetails.title}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Giá gốc: {formatPrice(item.bookDetails.finalPrice)}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <input type="number" className="input" style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 600, color: 'var(--accent)' }}
                      value={item.salePrice} onChange={e => updateItem(item.bookId, 'salePrice', e.target.value)} />
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <input type="number" className="input" style={{ padding: '8px 12px', textAlign: 'center' }}
                      value={item.quantityLimit} onChange={e => updateItem(item.bookId, 'quantityLimit', e.target.value)} />
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                    <button className="btn-outline" onClick={() => handleRemoveBook(item.bookId)} style={{ padding: 6, color: 'var(--red)', borderColor: 'var(--red)' }}>
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Right Col: Info */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div className="card" style={{ padding: 20 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>Thông tin Chiến dịch</h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label className="label">Tên chiến dịch <span style={{ color: 'red' }}>*</span></label>
                <input className="input" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="VD: Siêu Sale Giữa Tháng" />
              </div>

              <div>
                <label className="label">Bắt đầu <span style={{ color: 'red' }}>*</span></label>
                <input type="datetime-local" className="input" value={form.startTime} onChange={e => setForm({ ...form, startTime: e.target.value })} />
              </div>

              <div>
                <label className="label">Kết thúc <span style={{ color: 'red' }}>*</span></label>
                <input type="datetime-local" className="input" value={form.endTime} onChange={e => setForm({ ...form, endTime: e.target.value })} />
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
