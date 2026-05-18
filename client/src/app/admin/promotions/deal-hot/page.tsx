'use client';
import { useEffect, useState, useRef } from 'react';
import { adminPromotionApi } from '@/lib/api';
import api from '@/lib/api';
import { formatPrice } from '@/lib/constants';
import { Trash2, Search, Flame } from 'lucide-react';
import toast from 'react-hot-toast';

export default function DealHotPage() {
  const [deals, setDeals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const fetchDeals = async () => {
    setLoading(true);
    try {
      const { data } = await adminPromotionApi.getDealHot();
      setDeals(data || []); // The backend returns an array directly
    } catch (err) {
      toast.error('Lỗi tải danh sách Deal Hot');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeals();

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

  const handleAddDeal = async (book: any) => {
    // Check if already in deals
    if (deals.find(d => d.bookId?._id === book._id)) {
      toast.error('Sách này đã có trong Deal Hot');
      return;
    }

    try {
      await adminPromotionApi.createDealHot({
        bookId: book._id,
        displayOrder: deals.length + 1
      });
      toast.success('Đã thêm vào Deal Hot');
      setSearchQuery('');
      setShowResults(false);
      fetchDeals();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Lỗi thêm deal');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Bạn có chắc muốn xóa sách này khỏi Deal Hot?')) return;
    try {
      await adminPromotionApi.deleteDealHot(id);
      toast.success('Đã xóa khỏi Deal Hot');
      fetchDeals();
    } catch (err) {
      toast.error('Lỗi khi xóa');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--text-primary)', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Flame color="var(--red)" /> Quản lý Deal Hot
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Thêm sách vào danh sách sản phẩm nổi bật trên trang chủ</p>
        </div>

        <div style={{ position: 'relative', width: 400 }} ref={searchRef}>
          <div style={{ position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              className="input"
              placeholder="Tìm tên sách hoặc ISBN để thêm..."
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); setShowResults(true); }}
              onFocus={() => setShowResults(true)}
              style={{ paddingLeft: 46, background: 'var(--bg-card)', width: '100%' }}
            />
          </div>

          {showResults && searchQuery && (
            <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, marginTop: 8, boxShadow: '0 10px 30px rgba(0,0,0,0.1)', zIndex: 100, maxHeight: 400, overflowY: 'auto' }}>
              {searching ? (
                <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)' }}>Đang tìm kiếm...</div>
              ) : searchResults.length === 0 ? (
                <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)' }}>Không tìm thấy sách phù hợp</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {searchResults.map(book => (
                    <div key={book._id} onClick={() => handleAddDeal(book)}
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
                        <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>ISBN: {book.isbn || 'N/A'}</p>
                      </div>
                      <div style={{ fontWeight: 700, color: 'var(--accent)' }}>
                        {formatPrice(book.finalPrice)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)', fontSize: 12, color: 'var(--text-muted)' }}>
              <th style={{ padding: '12px 16px', textAlign: 'center', width: 60 }}>STT</th>
              <th style={{ padding: '12px 16px', textAlign: 'left' }}>Sản phẩm</th>
              <th style={{ padding: '12px 16px', textAlign: 'center' }}>Giá bán</th>
              <th style={{ padding: '12px 16px', textAlign: 'center' }}>Tồn kho</th>
              <th style={{ padding: '12px 16px', textAlign: 'right' }}>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} style={{ padding: 40, textAlign: 'center' }}>Đang tải...</td></tr>
            ) : deals.length === 0 ? (
              <tr><td colSpan={5} style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Chưa có sản phẩm nào trong Deal Hot</td></tr>
            ) : (
              deals.map((deal, index) => {
                const book = deal.bookId;
                if (!book) return null; // In case book was deleted
                return (
                  <tr key={deal._id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '14px 16px', textAlign: 'center', fontWeight: 600, color: 'var(--text-muted)' }}>
                      {deal.displayOrder || index + 1}
                    </td>
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                        {book.coverImageUrl ? (
                          <img src={book.coverImageUrl} style={{ width: 40, height: 55, objectFit: 'cover', borderRadius: 4 }} alt="" />
                        ) : (
                          <div style={{ width: 40, height: 55, background: 'var(--bg-secondary)', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>📚</div>
                        )}
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 600 }}>{book.title}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>ISBN: {book.isbn || 'N/A'}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '14px 16px', textAlign: 'center', fontWeight: 600 }}>
                      {formatPrice(book.finalPrice)}
                    </td>
                    <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                      {book.stockQuantity}
                    </td>
                    <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                      <button className="btn-outline" onClick={() => handleDelete(deal._id)} style={{ padding: 6, color: 'var(--red)', borderColor: 'var(--red)' }}>
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
