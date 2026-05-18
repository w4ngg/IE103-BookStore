'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { adminInventoryApi } from '@/lib/api';
import api from '@/lib/api';
import { formatPrice } from '@/lib/constants';
import { Save, Plus, Trash2, Search } from 'lucide-react';
import toast from 'react-hot-toast';

export default function NewInventoryReceiptPage() {
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);

  // Search logic
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);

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

  const addItem = (book: any) => {
    if (items.some(i => i.bookId === book._id)) {
      return toast.error('Sách này đã có trong danh sách nhập!');
    }
    setItems([...items, { 
      bookId: book._id, 
      title: book.title, 
      isbn: book.isbn, 
      listPrice: book.listPrice, 
      quantity: 1, 
      unitPrice: 0 
    }]);
    setSearchQuery('');
    setSearchResults([]);
  };

  const removeItem = (index: number) => {
    const newItems = [...items];
    newItems.splice(index, 1);
    setItems(newItems);
  };

  const updateItem = (index: number, field: string, value: number) => {
    const newItems = [...items];
    newItems[index][field] = value;
    setItems(newItems);
  };

  const totalValue = items.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return toast.error('Vui lòng thêm ít nhất 1 sản phẩm');
    if (items.some(i => i.quantity <= 0 || i.unitPrice < 0)) return toast.error('Số lượng và giá không hợp lệ');

    setLoading(true);
    try {
      await adminInventoryApi.create({ items, note });
      toast.success('Đã tạo phiếu nhập kho thành công!');
      router.push('/admin/inventory');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Lỗi tạo phiếu');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--text-primary)', marginBottom: 4 }}>
          Lập Phiếu Nhập Kho
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
          Tạo phiếu nhập để cộng tồn kho và tính lại giá vốn trung bình (MAC) cho sản phẩm.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 350px', gap: 24 }}>
        <div className="card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>Danh sách sản phẩm nhập</h2>

          {/* Search Box */}
          <div style={{ position: 'relative', marginBottom: 24 }}>
            <div style={{ position: 'relative' }}>
              <Search size={18} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input className="input" placeholder="Gõ tên sách hoặc mã vạch để tìm..."
                value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                style={{ paddingLeft: 42, background: 'var(--bg-secondary)', borderColor: 'transparent' }} />
            </div>

            {/* Dropdown */}
            {searchQuery && (
              <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, marginTop: 4, zIndex: 10, maxHeight: 300, overflowY: 'auto', boxShadow: '0 10px 25px rgba(0,0,0,0.1)' }}>
                {searching ? <div style={{ padding: 12, textAlign: 'center', color: 'var(--text-muted)' }}>Đang tìm...</div> :
                  searchResults.length === 0 ? <div style={{ padding: 12, textAlign: 'center', color: 'var(--text-muted)' }}>Không tìm thấy sách phù hợp</div> :
                    searchResults.map(b => (
                      <div key={b._id} onClick={() => addItem(b)} style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)', cursor: 'pointer', display: 'flex', gap: 12, alignItems: 'center' }} className="hover:bg-[var(--bg-hover)]">
                        {b.coverImageUrl ? (
                          <img src={b.coverImageUrl} style={{ width: 30, height: 40, objectFit: 'cover', borderRadius: 4 }} alt="" />
                        ) : (
                          <div style={{ width: 30, height: 40, background: 'var(--bg-secondary)', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>📚</div>
                        )}
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600 }}>{b.title}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            ISBN: {b.isbn || 'N/A'} | <span style={{ color: 'var(--accent)', fontWeight: 600 }}>Giá bán: {formatPrice(b.listPrice)}</span>
                          </div>
                        </div>
                      </div>
                    ))}
              </div>
            )}
          </div>

          {/* Items Table */}
          {items.length > 0 ? (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)', fontSize: 12, color: 'var(--text-muted)' }}>
                  <th style={{ textAlign: 'left', paddingBottom: 8 }}>Sản phẩm</th>
                  <th style={{ textAlign: 'center', paddingBottom: 8, width: 100 }}>Số lượng</th>
                  <th style={{ textAlign: 'right', paddingBottom: 8, width: 150 }}>Giá nhập / Cuốn</th>
                  <th style={{ textAlign: 'right', paddingBottom: 8, width: 150 }}>Thành tiền</th>
                  <th style={{ paddingBottom: 8, width: 40 }}></th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, idx) => (
                  <tr key={item.bookId} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '12px 0' }}>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{item.title}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        ISBN: {item.isbn || 'N/A'} | <span style={{ color: 'var(--text-secondary)' }}>Giá bán: {formatPrice(item.listPrice || 0)}</span>
                      </div>
                    </td>
                    <td style={{ padding: '12px 0', textAlign: 'center' }}>
                      <input type="number" min="1" className="input" style={{ width: 80, padding: '6px 10px', textAlign: 'center' }} value={item.quantity} onChange={(e) => updateItem(idx, 'quantity', Number(e.target.value))} />
                    </td>
                    <td style={{ padding: '12px 0', textAlign: 'right' }}>
                      <input type="number" min="0" className="input" style={{ width: 120, padding: '6px 10px', textAlign: 'right' }} value={item.unitPrice} onChange={(e) => updateItem(idx, 'unitPrice', Number(e.target.value))} />
                    </td>
                    <td style={{ padding: '12px 0', textAlign: 'right', fontWeight: 600, color: 'var(--accent)' }}>
                      {formatPrice(item.quantity * item.unitPrice)}
                    </td>
                    <td style={{ padding: '12px 0', textAlign: 'right' }}>
                      <button onClick={() => removeItem(idx)} style={{ background: 'none', border: 'none', color: 'var(--red)', cursor: 'pointer', padding: 4 }}>
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)', border: '1px dashed var(--border)', borderRadius: 8 }}>
              Chưa có sản phẩm nào. Hãy tìm kiếm và thêm sản phẩm ở trên.
            </div>
          )}
        </div>

        <div className="card" style={{ padding: 24, height: 'fit-content' }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>Thông tin phiếu nhập</h2>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16, fontSize: 14 }}>
            <span style={{ color: 'var(--text-muted)' }}>Tổng số mặt hàng:</span>
            <span style={{ fontWeight: 600 }}>{items.length}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20, fontSize: 16 }}>
            <span style={{ color: 'var(--text-muted)' }}>Tổng giá trị:</span>
            <span style={{ fontWeight: 800, color: 'var(--accent)' }}>{formatPrice(totalValue)}</span>
          </div>
          <div style={{ marginBottom: 24 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Ghi chú</label>
            <textarea className="input" rows={4} placeholder="Lý do nhập, nguồn hàng..." value={note} onChange={e => setNote(e.target.value)} />
          </div>
          <button onClick={handleSubmit} className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading || items.length === 0}>
            {loading ? 'Đang lưu...' : <><Save size={18} /> Gửi yêu cầu nhập kho</>}
          </button>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', marginTop: 12, lineHeight: 1.5 }}>
            Sau khi gửi, phiếu sẽ ở trạng thái chờ duyệt. Cần Super Admin phê duyệt để chính thức cộng tồn kho.
          </p>
        </div>
      </div>
    </div>
  );
}
