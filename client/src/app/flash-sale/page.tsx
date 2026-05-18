'use client';
import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Zap, ShoppingCart } from 'lucide-react';
import { bookApi, cartApi } from '@/lib/api';
import { formatPrice } from '@/lib/constants';
import { useCartStore } from '@/lib/store';
import toast from 'react-hot-toast';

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

  const { increment } = useCartStore();
  const [addingToCart, setAddingToCart] = useState<string | null>(null);

  const [activeSale, setActiveSale] = useState<any>(null);
  const [pagination, setPagination] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const countdown = useCountdown(activeSale?.endTime);

  const handleAddToCart = async (e: React.MouseEvent, book: any) => {
    e.preventDefault();
    e.stopPropagation();
    setAddingToCart(book._id);
    try {
      await cartApi.add(book._id, 1);
      increment();
      toast.success(`Đã thêm "${book.title.substring(0, 30)}..." vào giỏ`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Không thể thêm vào giỏ');
    } finally {
      setAddingToCart(null);
    }
  };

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

  return (
    <div className="container-main" style={{ padding: '40px 24px', minHeight: '60vh' }}>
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
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 20 }}>
              {activeSale.items?.map((item: any) => {
                const book = item.bookId;
                if (!book) return null;
                return (
                  <Link key={item._id} href={`/book/${book.slug}`} style={{ textDecoration: 'none' }}>
                    <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', height: '100%' }}>
                      <div style={{ position: 'relative', aspectRatio: '2/3', marginBottom: 12, borderRadius: 12, overflow: 'hidden', background: 'var(--bg-primary)' }}>
                        {book.coverImageUrl
                          ? <img src={book.coverImageUrl} alt={book.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          : <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: 30 }}>📚</div>}
                        <span className="badge badge-flash" style={{ position: 'absolute', top: 8, left: 8, padding: '4px 10px', fontSize: 13 }}>
                          -{item.discountPercent || Math.round((1 - item.salePrice / book.listPrice) * 100)}%
                        </span>
                      </div>
                      <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{book.title}</p>
                      <p style={{ fontSize: 12, color: 'var(--text-muted)', textDecoration: 'line-through' }}>{formatPrice(book.listPrice)}</p>
                      <p style={{ fontSize: 18, fontWeight: 700, color: 'var(--red)' }}>{formatPrice(item.salePrice)}</p>

                      {item.quantityLimit && (
                        <div style={{ marginTop: 8, marginBottom: 12 }}>
                          <div style={{ height: 6, background: 'var(--bg-primary)', borderRadius: 3, overflow: 'hidden' }}>
                            <div style={{ height: '100%', borderRadius: 3, background: 'var(--orange)', width: `${Math.min(100, (item.soldCount / item.quantityLimit) * 100)}%`, transition: 'width 0.5s' }} />
                          </div>
                          <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Còn {item.quantityLimit - item.soldCount}</p>
                        </div>
                      )}

                      <div style={{ marginTop: 'auto', paddingTop: 10 }}>
                        <button onClick={(e) => handleAddToCart(e, book)} disabled={addingToCart === book._id || book.stockQuantity === 0}
                          className="btn-primary"
                          style={{ width: '100%', justifyContent: 'center', fontSize: 14, padding: '10px 16px', opacity: book.stockQuantity === 0 ? 0.5 : 1 }}>
                          <ShoppingCart size={16} />
                          {book.stockQuantity === 0 ? 'Hết hàng' : addingToCart === book._id ? 'Đang thêm...' : 'Thêm vào giỏ'}
                        </button>
                      </div>
                    </div>
                  </Link>
                );
              })}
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
