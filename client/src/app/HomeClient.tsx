'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Zap, ChevronRight, TrendingUp, BookOpen, Flame, ShoppingCart, Sparkles } from 'lucide-react';
import { bookApi, cartApi } from '@/lib/api';
import { BOOK_IMAGE_FALLBACK, formatPrice } from '@/lib/constants';
import ProductCard from '@/components/ProductCard';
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

interface Props {
  initialFlashSale: any;
  initialBestsellers: any[];
  initialNewArrivals: any[];
  initialDealHot: any[];
  initialCategories: any[];
}

export default function HomeClient({ initialFlashSale, initialBestsellers, initialNewArrivals, initialDealHot, initialCategories }: Props) {
  const [flashSaleData] = useState<any>(initialFlashSale);
  const [bestsellers] = useState<any[]>(initialBestsellers);
  const [newArrivals] = useState<any[]>(initialNewArrivals);
  const [dealHot] = useState<any[]>(initialDealHot);
  const [categories] = useState<any[]>(initialCategories);
  const { increment } = useCartStore();
  const [addingToCart, setAddingToCart] = useState<string | null>(null);

  // Recommendations state
  const [recs, setRecs] = useState<any[]>([]);
  const [source, setSource] = useState<string>('default');
  const [loadingRecs, setLoadingRecs] = useState(false);

  useEffect(() => {
    const fetchRecommendations = async () => {
      setLoadingRecs(true);
      try {
        const { data } = await bookApi.recommendations();
        setRecs(data.recommendations || []);
        setSource(data.source || 'default');
      } catch (err) {
        console.error('Error fetching recommendations:', err);
      } finally {
        setLoadingRecs(false);
      }
    };
    fetchRecommendations();
  }, []);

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

  const flashSale = flashSaleData?.activeSale;
  const countdown = useCountdown(flashSale?.endTime);

  return (
    <div>
      {/* Hero Banner */}
      <div style={{
        background: 'linear-gradient(135deg, #0d0d1a 0%, #1a0533 50%, #0d0d1a 100%)',
        padding: '60px 24px 80px',
        position: 'relative', overflow: 'hidden',
      }}>
        <div style={{ position: 'absolute', top: -100, right: -100, width: 400, height: 400, borderRadius: '50%', background: 'radial-gradient(circle, rgba(108,99,255,0.15) 0%, transparent 70%)' }} />
        <div style={{ position: 'absolute', bottom: -80, left: -80, width: 350, height: 350, borderRadius: '50%', background: 'radial-gradient(circle, rgba(224,64,251,0.1) 0%, transparent 70%)' }} />
        <div className="container-main" style={{ position: 'relative' }}>
          <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 16 }}>
            📚 Thiên đường sách trực tuyến
          </p>
          <h1 style={{
            fontFamily: '"Inter", sans-serif', fontWeight: 900, fontSize: 'clamp(32px, 5vw, 60px)',
            color: 'var(--text-primary)', lineHeight: 1.15, marginBottom: 20,
          }}>
            Khám phá thế giới<br />
            <span className="gradient-text">tri thức vô tận</span>
          </h1>
          <p style={{ fontSize: 18, color: 'var(--text-secondary)', marginBottom: 32, maxWidth: 500 }}>
            Hàng nghìn đầu sách chọn lọc, giao hàng nhanh, nhiều ưu đãi hấp dẫn dành riêng cho bạn.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link href="/search" className="btn-primary" style={{ fontSize: 16, padding: '14px 28px' }}>
              <BookOpen size={18} /> Khám phá ngay
            </Link>
            <Link href="/track-order" className="btn-outline" style={{ fontSize: 16, padding: '14px 28px' }}>
              Tra cứu đơn hàng
            </Link>
          </div>
        </div>
      </div>

      <div className="container-main" style={{ paddingTop: 48, paddingBottom: 80 }}>

        {/* Flash Sale Section */}
        {flashSale && (
          <section style={{ marginBottom: 56 }}>
            <div style={{
              borderRadius: 20, overflow: 'hidden',
              border: '1px solid rgba(255,107,53,0.3)',
            }}>
              {/* Flash Sale Header */}
              <div className="flash-gradient" style={{ padding: '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <Zap size={24} fill="white" color="white" />
                  <span style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 22, color: 'white' }}>{flashSale.title}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: 600 }}>Kết thúc sau:</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <CountdownBlock value={countdown.h} label="giờ" />
                    <span style={{ color: 'white', fontWeight: 800, fontSize: 24, marginBottom: 16 }}>:</span>
                    <CountdownBlock value={countdown.m} label="phút" />
                    <span style={{ color: 'white', fontWeight: 800, fontSize: 24, marginBottom: 16 }}>:</span>
                    <CountdownBlock value={countdown.s} label="giây" />
                  </div>
                </div>
              </div>

              {/* Flash Sale Items */}
              <div style={{ background: 'var(--bg-secondary)', padding: 24 }}>
                <div className="hide-scrollbar" style={{ display: 'flex', gap: 16, overflowX: 'auto', paddingBottom: 16, scrollSnapType: 'x mandatory' }}>
                  {flashSale.items?.slice(0, 20).map((item: any) => {
                    const book = item.bookId;
                    if (!book) return null;
                    return (
                      <Link key={item._id} href={`/book/${book.slug}`} style={{ textDecoration: 'none', minWidth: 180, scrollSnapAlign: 'start' }}>
                        <div className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', height: '100%' }}>
                          <div style={{ position: 'relative', aspectRatio: '2/3', marginBottom: 10, borderRadius: 10, overflow: 'hidden', background: 'var(--bg-primary)' }}>
                            {book.coverImageUrl
                              ? <img src={book.coverImageUrl} alt={book.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={e => { if (e.currentTarget.src !== BOOK_IMAGE_FALLBACK) e.currentTarget.src = BOOK_IMAGE_FALLBACK; }} />
                              : <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: 30 }}>📚</div>}
                            <span className="badge badge-flash" style={{ position: 'absolute', top: 6, left: 6 }}>
                              -{item.discountPercent || Math.round((1 - item.salePrice / book.listPrice) * 100)}%
                            </span>
                          </div>
                          <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{book.title}</p>
                          <p style={{ fontSize: 11, color: 'var(--text-muted)', textDecoration: 'line-through' }}>{formatPrice(book.listPrice)}</p>
                          <p style={{ fontSize: 16, fontWeight: 700, color: 'var(--red)' }}>{formatPrice(item.salePrice)}</p>
                          {item.quantityLimit && (
                            <div style={{ marginTop: 6, marginBottom: 8 }}>
                              <div style={{ height: 4, background: 'var(--bg-primary)', borderRadius: 2, overflow: 'hidden' }}>
                                <div style={{ height: '100%', borderRadius: 2, background: 'var(--orange)', width: `${Math.min(100, (item.soldCount / item.quantityLimit) * 100)}%`, transition: 'width 0.5s' }} />
                              </div>
                              <p style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 3 }}>Còn {item.quantityLimit - item.soldCount}</p>
                            </div>
                          )}
                          <div style={{ marginTop: 'auto', paddingTop: 8 }}>
                            <button onClick={(e) => handleAddToCart(e, book)} disabled={addingToCart === book._id || book.stockQuantity === 0}
                              className="btn-primary"
                              style={{
                                width: '100%', justifyContent: 'center', fontSize: 13, padding: '8px 12px',
                                opacity: book.stockQuantity === 0 ? 0.5 : 1
                              }}>
                              <ShoppingCart size={14} />
                              {book.stockQuantity === 0 ? 'Hết hàng' : addingToCart === book._id ? 'Đang thêm...' : 'Thêm vào giỏ'}
                            </button>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Recommended Books Section */}
        {recs.length > 0 && (
          <section style={{ marginBottom: 56 }}>
            <div className="section-header" style={{ marginBottom: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 4, height: 24, borderRadius: 2, background: 'var(--accent)' }} />
                <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Sparkles size={20} color="var(--accent)" />
                  {source === 'history' || source === 'history_supplemented' 
                    ? 'Sách dành riêng cho bạn ✨' 
                    : 'Gợi ý sách bạn có thể thích ✨'}
                </h2>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
              {recs.map((rec: any) => rec.books && rec.books.length > 0 && (
                <div key={rec.category?._id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                    <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-secondary)' }}>
                      Danh mục: <span style={{ color: 'var(--accent)' }}>{rec.category?.name}</span>
                    </h3>
                    <Link href={`/category/${rec.category?.slug}`} style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}>
                      Xem thêm <ChevronRight size={14} style={{ display: 'inline', verticalAlign: 'middle' }} />
                    </Link>
                  </div>
                  <div className="hide-scrollbar" style={{ display: 'flex', gap: 16, overflowX: 'auto', paddingBottom: 12, scrollSnapType: 'x mandatory' }}>
                    {rec.books.map((book: any) => (
                      <div key={book._id} style={{ minWidth: 180, scrollSnapAlign: 'start' }}>
                        <ProductCard book={book} />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Categories */}
        <section style={{ marginBottom: 56 }}>
          <div className="section-header">
            <div style={{ width: 4, height: 24, borderRadius: 2, background: 'var(--accent)' }} />
            <h2 className="section-title">Danh mục nổi bật</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 12 }}>
            {categories.map((cat: any) => (
              <Link key={cat._id} href={`/category/${cat.slug}`} style={{ textDecoration: 'none' }}>
                <div style={{
                  background: 'var(--bg-card)', border: '1px solid var(--border)',
                  borderRadius: 14, padding: '18px 16px', textAlign: 'center',
                  transition: 'all 0.2s', cursor: 'pointer',
                  height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
                }}
                  className="hover:border-[var(--accent)] hover:shadow-lg">
                  <div style={{ fontSize: 28, marginBottom: 8 }}>
                    {cat.slug === 'van-hoc-vn' ? '🇻🇳' : cat.slug === 'van-hoc-nuoc-ngoai' ? '🌍' : cat.slug === 'kinh-te' ? '📈' : cat.slug === 'self-help' ? '💡' : cat.slug === 'thieu-nhi' ? '🧸' : '🎌'}
                  </div>
                  <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>{cat.name}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Deal Hot */}
        {dealHot.length > 0 && (
          <section style={{ marginBottom: 56 }}>
            <div className="section-header" style={{ justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 4, height: 24, borderRadius: 2, background: '#ff6b35' }} />
                <h2 className="section-title"><Flame size={20} color="#ff6b35" style={{ display: 'inline', marginRight: 6 }} />Deal Hot 🔥</h2>
              </div>
              <Link href="/deal-hot" style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--accent)', fontSize: 14, fontWeight: 600, textDecoration: 'none' }}>
                Xem tất cả <ChevronRight size={16} />
              </Link>
            </div>
            <div className="hide-scrollbar" style={{ display: 'flex', gap: 16, overflowX: 'auto', paddingBottom: 16, scrollSnapType: 'x mandatory' }}>
              {dealHot.slice(0, 20).map((book: any) => book && (
                <div key={book._id} style={{ minWidth: 180, scrollSnapAlign: 'start' }}>
                  <ProductCard book={book} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Bestsellers */}
        {bestsellers.length > 0 && (
          <section style={{ marginBottom: 56 }}>
            <div className="section-header" style={{ justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 4, height: 24, borderRadius: 2, background: 'var(--gold)' }} />
                <h2 className="section-title"><TrendingUp size={20} color="var(--gold)" style={{ display: 'inline', marginRight: 6 }} />Sách bán chạy</h2>
              </div>
              <Link href="/search?sort=bestseller" style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--accent)', fontSize: 14, fontWeight: 600, textDecoration: 'none' }}>
                Xem tất cả <ChevronRight size={16} />
              </Link>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 16 }}>
              {bestsellers.slice(0, 6).map((book: any) => <ProductCard key={book._id} book={book} />)}
            </div>
          </section>
        )}

        {/* New Arrivals */}
        {newArrivals.length > 0 && (
          <section style={{ marginBottom: 56 }}>
            <div className="section-header">
              <div style={{ width: 4, height: 24, borderRadius: 2, background: 'var(--green)' }} />
              <h2 className="section-title">✨ Sách mới ra mắt</h2>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 16 }}>
              {newArrivals.map((book: any) => <ProductCard key={book._id} book={book} />)}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
