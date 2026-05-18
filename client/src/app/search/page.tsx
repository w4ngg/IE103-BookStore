'use client';
import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { bookApi } from '@/lib/api';
import ProductCard from '@/components/ProductCard';

function SearchContent() {
  const params = useSearchParams();
  const q = params.get('q') || '';
  const sort = params.get('sort') || '';
  const [books, setBooks] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!q && !sort) return;
    setLoading(true);
    if (q) {
      bookApi.search(q, { sort }).then(r => { setBooks(r.data.books || []); setTotal(r.data.pagination?.total || 0); }).finally(() => setLoading(false));
    } else {
      bookApi.list({ sort }).then(r => { setBooks(r.data.books || []); setTotal(r.data.pagination?.total || 0); }).finally(() => setLoading(false));
    }
  }, [q, sort]);

  return (
    <div className="container-main" style={{ paddingTop: 40, paddingBottom: 80 }}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 26, color: 'var(--text-primary)', marginBottom: 8 }}>
          {q ? <Search size={22} style={{ display: 'inline', marginRight: 8, color: 'var(--accent)' }} /> : null}
          {q ? 'Kết quả tìm kiếm' : sort === 'bestseller' ? 'Sách Bán Chạy' : 'Sách Nổi Bật'}
        </h1>
        {q && <p style={{ color: 'var(--text-secondary)', fontSize: 15 }}>{total} kết quả cho <strong style={{ color: 'var(--accent)' }}>"{q}"</strong></p>}
        {!q && sort === 'bestseller' && <p style={{ color: 'var(--text-secondary)', fontSize: 15 }}>Top {total > 0 ? total : ''} sản phẩm bán chạy nhất</p>}
      </div>

      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 16 }}>
          {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="skeleton" style={{ height: 320 }} />)}
        </div>
      ) : books.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '80px 20px' }}>
          <div style={{ fontSize: 64, marginBottom: 20 }}>🔍</div>
          <p style={{ fontWeight: 700, fontSize: 20, color: 'var(--text-primary)', marginBottom: 8 }}>Không tìm thấy sách</p>
          <p style={{ color: 'var(--text-muted)' }}>Thử tìm với từ khóa khác nhé!</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 16 }}>
          {books.map((book: any) => <ProductCard key={book._id} book={book} />)}
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return <Suspense fallback={<div className="container-main" style={{ paddingTop: 60 }}><div className="skeleton" style={{ height: 40, width: 300 }} /></div>}><SearchContent /></Suspense>;
}
