'use client';

import Link from 'next/link';
import {
  ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard, { ProductCardBook } from '@/components/ProductCard';

interface ProductCarouselProps {
  books: ProductCardBook[];
  title: string;
  icon: ReactNode;
  accentColor: string;
  viewAllHref: string;
  headerExtra?: ReactNode;
  loading?: boolean;
  error?: string | null;
}

export default function ProductCarousel({
  books,
  title,
  icon,
  accentColor,
  viewAllHref,
  headerExtra,
  loading = false,
  error = null,
}: ProductCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;

    setCanScrollLeft(track.scrollLeft > 4);
    setCanScrollRight(
      track.scrollLeft + track.clientWidth < track.scrollWidth - 4
    );
  }, []);

  useEffect(() => {
    updateScrollState();
    const track = trackRef.current;
    if (!track) return;

    const resizeObserver = new ResizeObserver(updateScrollState);
    resizeObserver.observe(track);
    window.addEventListener('resize', updateScrollState);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateScrollState);
    };
  }, [books, loading, updateScrollState]);

  const scroll = (direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;

    track.scrollBy({
      left: direction * Math.max(240, track.clientWidth * 0.8),
      behavior: 'smooth',
    });
  };

  if (!loading && books.length === 0 && !error) return null;

  return (
    <section style={{ marginBottom: 56 }}>
      <div
        className="section-header"
        style={{
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 4,
              height: 24,
              borderRadius: 2,
              background: accentColor,
            }}
          />
          <h2
            className="section-title"
            style={{ display: 'flex', alignItems: 'center', gap: 8 }}
          >
            {icon}
            {title}
          </h2>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          {headerExtra}
          <button
            type="button"
            aria-label={`Cuộn ${title} về bên trái`}
            onClick={() => scroll(-1)}
            disabled={!canScrollLeft}
            className="product-carousel-nav-button"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            aria-label={`Cuộn ${title} về bên phải`}
            onClick={() => scroll(1)}
            disabled={!canScrollRight}
            className="product-carousel-nav-button"
          >
            <ChevronRight size={18} />
          </button>
          <Link
            href={viewAllHref}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              color: accentColor,
              fontSize: 13,
              fontWeight: 700,
              textDecoration: 'none',
              marginLeft: 4,
            }}
          >
            Xem tất cả <ChevronRight size={15} />
          </Link>
        </div>
      </div>

      {error ? (
        <div
          style={{
            padding: '20px 24px',
            borderRadius: 16,
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border)',
            color: 'var(--text-secondary)',
          }}
        >
          {error}
        </div>
      ) : (
        <div
          ref={trackRef}
          onScroll={updateScrollState}
          className="hide-scrollbar product-carousel-track"
        >
          {loading
            ? Array.from({ length: 6 }, (_, index) => (
                <div
                  key={index}
                  className="skeleton product-carousel-card"
                  style={{ height: 360 }}
                />
              ))
            : books.map(book => (
                <div key={book._id} className="product-carousel-card">
                  <ProductCard book={book} />
                </div>
              ))}
        </div>
      )}
    </section>
  );
}
