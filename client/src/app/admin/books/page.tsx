'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import { formatPrice } from '@/lib/constants';
import { Plus, Search, Edit, EyeOff, Eye, Package } from 'lucide-react';

export default function AdminBooksPage() {
  const [books, setBooks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const fetchBooks = async (s = search, p = page) => {
    setLoading(true);
    try {
      const params: any = { page: p, limit: 15 };
      if (s) params.search = s;
      const { data } = await api.get('/admin/books', { params });
      setBooks(data.books || []);
      setTotal(data.pagination?.total || 0);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchBooks(); }, []);

  const handleSearch = (e: React.FormEvent) => { e.preventDefault(); setPage(1); fetchBooks(search, 1); };

  const toggleActive = async (id: string, current: boolean) => {
    try {
      await api.put(`/admin/books/${id}`, { isActive: !current });
      setBooks(books.map(b => b._id === id ? { ...b, isActive: !current } : b));
    } catch { alert('Lỗi cập nhật'); }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--text-primary)', marginBottom: 4 }}>
            Quản lý sách
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>{total} sách trong hệ thống</p>
        </div>
        <Link href="/admin/books/new" className="btn-primary">
          <Plus size={16} /> Thêm sách mới
        </Link>
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input className="input" placeholder="Tìm theo tên sách..." value={search}
            onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 42 }} />
        </div>
        <button type="submit" className="btn-outline">Tìm kiếm</button>
      </form>

      {/* Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
              {['Sách', 'Danh mục', 'Giá bán', 'Giá gốc', 'Tồn kho', 'Đã bán', 'Trạng thái', ''].map(h => (
                <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              [1, 2, 3, 4, 5].map(i => (
                <tr key={i}>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map(j => (
                    <td key={j} style={{ padding: '14px 16px' }}><div className="skeleton" style={{ height: 16, borderRadius: 4 }} /></td>
                  ))}
                </tr>
              ))
            ) : books.map((book: any) => (
              <tr key={book._id} style={{ borderBottom: '1px solid var(--border)', transition: 'background 0.15s', opacity: book.isActive ? 1 : 0.5 }}
                className="hover:bg-[var(--bg-hover)]">
                <td style={{ padding: '14px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 36, height: 50, borderRadius: 6, overflow: 'hidden', background: 'var(--bg-secondary)', flexShrink: 0 }}>
                      {book.coverImageUrl
                        ? <img src={book.coverImageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        : <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: 16 }}>📚</div>}
                    </div>
                    <div>
                      <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{book.title}</p>
                      <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>{book.author}</p>
                    </div>
                  </div>
                </td>
                <td style={{ padding: '14px 16px', fontSize: 13, color: 'var(--text-muted)' }}>
                  {(book.categoryId as any)?.name || '-'}
                </td>
                <td style={{ padding: '14px 16px', fontWeight: 700, color: book.discountPercent > 0 ? 'var(--red)' : 'var(--text-primary)', fontSize: 14 }}>
                  {formatPrice(Math.round(book.listPrice * (1 - (book.discountPercent || 0) / 100)))}
                  {book.discountPercent > 0 && <span style={{ marginLeft: 6, fontSize: 11, background: 'rgba(255,71,87,0.15)', color: 'var(--red)', padding: '2px 6px', borderRadius: 4 }}>-{book.discountPercent}%</span>}
                </td>
                <td style={{ padding: '14px 16px', fontSize: 13, color: 'var(--text-muted)' }}>{formatPrice(book.listPrice)}</td>
                <td style={{ padding: '14px 16px', fontSize: 13, fontWeight: 600, color: book.stockQuantity < 10 ? 'var(--red)' : 'var(--text-secondary)' }}>
                  {book.stockQuantity}
                </td>
                <td style={{ padding: '14px 16px', fontSize: 13, color: 'var(--text-muted)' }}>{book.soldQuantity}</td>
                <td style={{ padding: '14px 16px' }}>
                  <span style={{
                    padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                    background: book.isActive ? 'rgba(16,185,129,0.15)' : 'rgba(107,114,128,0.15)',
                    color: book.isActive ? '#10b981' : '#6b7280',
                  }}>
                    {book.isActive ? 'Đang bán' : 'Ẩn'}
                  </span>
                </td>
                <td style={{ padding: '14px 16px' }}>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <Link href={`/admin/books/${book._id}/edit`} style={{ color: 'var(--accent)', fontSize: 12, fontWeight: 600, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Edit size={14} /> Sửa
                    </Link>
                    <button onClick={() => toggleActive(book._id, book.isActive)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600 }}>
                      {book.isActive ? <><EyeOff size={14} /> Ẩn</> : <><Eye size={14} /> Hiện</>}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {total > 15 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 20 }}>
          {Array.from({ length: Math.ceil(total / 15) }, (_, i) => (
            <button key={i} onClick={() => { setPage(i + 1); fetchBooks(search, i + 1); }}
              style={{
                width: 36, height: 36, borderRadius: 8, border: '1px solid', cursor: 'pointer', fontWeight: 700, fontSize: 14, transition: 'all 0.2s',
                background: page === i + 1 ? 'var(--accent)' : 'var(--bg-card)',
                borderColor: page === i + 1 ? 'var(--accent)' : 'var(--border-hover)',
                color: page === i + 1 ? 'white' : 'var(--text-secondary)',
              }}>
              {i + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
