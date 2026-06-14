'use client';
import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Zap } from 'lucide-react';
import { bookApi } from '@/lib/api';
import ProductCard, { ProductCardBook } from '@/components/ProductCard';

// Countdown hook
function useCountdown(target?: string) {
  const [time, setTime] = useState({ h: 0, m: 0, s: 0 });
  useEffect(() => {
    if (!target) {
      setTime({ h: 0, m: 0, s: 0 });
      return;
    }
    const tick = () => {
      const diff = Math.max(0, (new Date(target).getTime() - Date.now()) / 1000);
      setTime({ h: Math.floor(diff / 3600), m: Math.floor((diff % 3600) / 60), s: Math.floor(diff % 60) });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [target]);
  return time;
}

function CountdownBlock({ value, label }: { value: number; label: string }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{
        background: 'rgba(0,0,0,0.4)', borderRadius: 10, padding: '6px 14px',
        fontFamily: '"Inter",sans-serif', fontWeight: 800, fontSize: 28, color: 'white', minWidth: 54,
      }}>
        {String(value).padStart(2, '0')}
      </div>
      <p style={{ fontSize: 10, color: 'rgba(255,255,255,0.7)', marginTop: 3, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</p>
    </div>
  );
}

function FlashSaleContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const page = Number(searchParams.get('page')) || 1;

  const [activeSale, setActiveSale] = useState<any>(null);
  const [pagination, setPagination] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const countdown = useCountdown(activeSale?.endTime);

  useEffect(() => {
    const fetchFlashSale = async () => {
      setLoading(true);
      try {
        const { data } = await bookApi.flashSale(page, 20);
        if (data.activeSale) {
          setActiveSale(data.activeSale);
          setPagination(data.pagination);
        }
      } catch (error) {
        console.error('Failed to fetch flash sale:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchFlashSale();
  }, [page]);

  const flashSaleBooks: ProductCardBook[] = (activeSale?.items || [])
    .map((item: any) => {
      const book = item.bookId;
      if (!book) return null;

      return {
        ...book,
        finalPrice: item.salePrice,
        discountPercent:
          item.discountPercent ??
          Math.round((1 - item.salePrice / book.listPrice) * 100),
        isFlashSale: true,
      };
    })
    .filter((book: ProductCardBook | null): book is ProductCardBook => Boolean(book));

  return (
    <div className="container-main" style={{ padding: '40px 24px', minHeight: '60vh' }}>
      {loading ? (
        <div className="recommendation-grid">
          {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
            <div key={i} className="card" style={{ padding: 16 }}>
              <div className="skeleton" style={{ aspectRatio: '2/3', borderRadius: 10, marginBottom: 12 }} />
              <div className="skeleton" style={{ height: 16, width: '80%', marginBottom: 8 }} />
              <div className="skeleton" style={{ height: 20, width: '50%' }} />
            </div>
          ))}
        </div>
      ) : !activeSale ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: 'var(--bg-card)', borderRadius: 16 }}>
          <Zap size={48} color="var(--text-muted)" style={{ margin: '0 auto 16px', opacity: 0.5 }} />
          <p style={{ color: 'var(--text-muted)', fontSize: 16 }}>Hiện tại không có chương trình Flash Sale nào đang diễn ra, vui lòng quay lại sau.</p>
        </div>
      ) : (
        <div style={{ borderRadius: 20, overflow: 'hidden', border: '1px solid var(--border)' }}>
          {/* Flash Sale Header */}
          <div className="flash-gradient" style={{ padding: '24px 32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Zap size={32} fill="white" color="white" />
              <span style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 32, color: 'white' }}>{activeSale.title}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ color: 'rgba(255,255,255,0.9)', fontSize: 15, fontWeight: 600 }}>Kết thúc sau:</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <CountdownBlock value={countdown.h} label="giờ" />
                <span style={{ color: 'white', fontWeight: 800, fontSize: 24, marginBottom: 16 }}>:</span>
                <CountdownBlock value={countdown.m} label="phút" />
                <span style={{ color: 'white', fontWeight: 800, fontSize: 24, marginBottom: 16 }}>:</span>
                <CountdownBlock value={countdown.s} label="giây" />
              </div>
            </div>
          </div>

          {/* Flash Sale Items Grid */}
          <div style={{ background: 'var(--bg-secondary)', padding: 32 }}>
            <div className="recommendation-grid">
              {flashSaleBooks.map(book => (
                <ProductCard key={book._id} book={book} />
              ))}
            </div>

            {/* Pagination */}
            {pagination && pagination.totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 40 }}>
                {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    onClick={() => router.push(`/flash-sale?page=${p}`)}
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
          </div>
        </div>
      )}
    </div>
  );
}

export default function FlashSalePage() {
  return (
    <Suspense fallback={<div style={{ padding: '100px 20px', textAlign: 'center' }}>Đang tải...</div>}>
      <FlashSaleContent />
    </Suspense>
  );
}
