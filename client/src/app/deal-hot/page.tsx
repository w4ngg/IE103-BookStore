'use client';
import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { bookApi } from '@/lib/api';
import ProductCard from '@/components/ProductCard';
import { Flame } from 'lucide-react';

function DealHotContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const page = Number(searchParams.get('page')) || 1;

  const [dealItems, setDealItems] = useState<any[]>([]);
  const [pagination, setPagination] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDeals = async () => {
      setLoading(true);
      try {
        const { data } = await bookApi.dealHot(page, 20); // pass page and limit
        // Because we updated the backend to return { data, pagination }, we handle it here
        if (data.data && data.pagination) {
          setDealItems(data.data.map((d: any) => d.bookId).filter(Boolean));
          setPagination(data.pagination);
        } else {
          // Fallback if old format
          setDealItems(data.map((d: any) => d.bookId).filter(Boolean));
          setPagination({ page: 1, totalPages: 1 });
        }
      } catch (error) {
        console.error('Failed to fetch deal hot:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchDeals();
  }, [page]);

  return (
    <div className="container-main" style={{ padding: '40px 24px', minHeight: '60vh' }}>
      <div className="section-header" style={{ marginBottom: 32 }}>
        <div style={{ width: 6, height: 32, borderRadius: 3, background: '#ff6b35' }} />
        <h1 style={{ fontFamily: '"Inter", sans-serif', fontSize: 32, fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 10 }}>
          <Flame size={32} color="#ff6b35" />
          Sản phẩm Deal Hot
        </h1>
      </div>

      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 20 }}>
          {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
            <div key={i} className="card" style={{ padding: 16 }}>
              <div className="skeleton" style={{ aspectRatio: '2/3', borderRadius: 10, marginBottom: 12 }} />
              <div className="skeleton" style={{ height: 16, width: '80%', marginBottom: 8 }} />
              <div className="skeleton" style={{ height: 20, width: '50%' }} />
            </div>
          ))}
        </div>
      ) : dealItems.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: 'var(--bg-card)', borderRadius: 16 }}>
          <Flame size={48} color="var(--text-muted)" style={{ margin: '0 auto 16px', opacity: 0.5 }} />
          <p style={{ color: 'var(--text-muted)', fontSize: 16 }}>Hiện tại chưa có sản phẩm Deal Hot nào.</p>
        </div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 20 }}>
            {dealItems.map((book: any) => book && <ProductCard key={book._id} book={book} />)}
          </div>

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 40 }}>
              {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  onClick={() => router.push(`/deal-hot?page=${p}`)}
                  style={{
                    width: 40, height: 40, borderRadius: 10, border: 'none', cursor: 'pointer',
                    fontWeight: 700, fontSize: 15, transition: 'all 0.2s',
                    background: p === page ? 'var(--accent)' : 'var(--bg-card)',
                    color: p === page ? 'white' : 'var(--text-secondary)'
                  }}
                  className="hover:bg-[var(--bg-hover)]"
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function DealHotPage() {
  return (
    <Suspense fallback={<div style={{ padding: '100px 20px', textAlign: 'center' }}>Đang tải...</div>}>
      <DealHotContent />
    </Suspense>
  );
}
