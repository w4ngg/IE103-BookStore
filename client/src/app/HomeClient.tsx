'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Zap, ChevronRight, TrendingUp, BookOpen, Flame } from 'lucide-react';
import { bookApi } from '@/lib/api';
import ProductCard, { ProductCardBook } from '@/components/ProductCard';
import ProductCarousel from '@/components/ProductCarousel';
import RecommendationCarousel from '@/components/RecommendationCarousel';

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

  // Recommendations state
  const [recommendedBooks, setRecommendedBooks] = useState<ProductCardBook[]>([]);
  const [recommendationTitle, setRecommendationTitle] = useState('Sách dành cho bạn');
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [recommendationError, setRecommendationError] = useState<string | null>(null);

  useEffect(() => {
    const fetchRecommendations = async () => {
      setLoadingRecs(true);
      setRecommendationError(null);
      try {
        const { data } = await bookApi.recommendations({ page: 1, limit: 16 });
        setRecommendedBooks(data.books || []);
        setRecommendationTitle(data.title || 'Sách dành cho bạn');
      } catch (err) {
        console.error('Error fetching recommendations:', err);
        setRecommendationError('Không thể tải sách gợi ý');
      } finally {
        setLoadingRecs(false);
      }
    };
    fetchRecommendations();
  }, []);

  const flashSale = flashSaleData?.activeSale;
  const countdown = useCountdown(flashSale?.endTime);
  const flashSaleBooks: ProductCardBook[] = (flashSale?.items || [])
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
  const dealHotBooks = dealHot.filter(Boolean) as ProductCardBook[];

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

        {flashSale && (
          <ProductCarousel
            books={flashSaleBooks.slice(0, 20)}
            title={flashSale.title}
            icon={<Zap size={20} fill="var(--red)" color="var(--red)" />}
            accentColor="var(--red)"
            viewAllHref="/flash-sale"
            headerExtra={(
              <div className="flash-countdown-compact">
                <span>Kết thúc sau</span>
                <strong>
                  {String(countdown.h).padStart(2, '0')}:
                  {String(countdown.m).padStart(2, '0')}:
                  {String(countdown.s).padStart(2, '0')}
                </strong>
              </div>
            )}
          />
        )}

        <RecommendationCarousel
          books={recommendedBooks}
          title={recommendationTitle}
          loading={loadingRecs}
          error={recommendationError}
        />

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

        <ProductCarousel
          books={dealHotBooks.slice(0, 20)}
          title="Deal Hot"
          icon={<Flame size={20} color="var(--orange)" />}
          accentColor="var(--orange)"
          viewAllHref="/deal-hot"
        />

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
