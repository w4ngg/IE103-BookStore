'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, Sparkles } from 'lucide-react';
import ProductCard, { ProductCardBook } from '@/components/ProductCard';
import { bookApi } from '@/lib/api';

const PAGE_SIZE = 24;

export default function RecommendationsPage() {
  const [books, setBooks] = useState<ProductCardBook[]>([]);
  const [title, setTitle] = useState('Sách dành cho bạn');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPage = useCallback(async (nextPage: number) => {
    if (nextPage === 1) setLoading(true);
    else setLoadingMore(true);
    setError(null);

    try {
      const { data } = await bookApi.recommendations({
        page: nextPage,
        limit: PAGE_SIZE,
      });

      setBooks(current =>
        nextPage === 1
          ? data.books || []
          : [...current, ...(data.books || [])]
      );
      setTitle(data.title || 'Sách dành cho bạn');
      setTotal(data.pagination?.total || 0);
      setPage(nextPage);
    } catch {
      setError('Không thể tải danh sách sách gợi ý. Vui lòng thử lại.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      void fetchPage(1);
    });

    return () => cancelAnimationFrame(frame);
  }, [fetchPage]);

  return (
    <div className="container-main" style={{ paddingTop: 40, paddingBottom: 80 }}>
      <Link
        href="/"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          color: 'var(--text-secondary)',
          textDecoration: 'none',
          fontSize: 14,
          marginBottom: 24,
        }}
      >
        <ChevronLeft size={16} /> Quay lại trang chủ
      </Link>

      <div style={{ marginBottom: 32 }}>
        <h1
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontFamily: '"Inter", sans-serif',
            fontWeight: 800,
            fontSize: 30,
            color: 'var(--text-primary)',
            marginBottom: 8,
          }}
        >
          <Sparkles size={26} color="var(--accent)" />
          {title}
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 15 }}>
          Danh sách được sắp xếp từ lịch sử xem, sở thích và mức độ phổ biến của
          sách.
        </p>
      </div>

      {loading ? (
        <div className="recommendation-grid">
          {Array.from({ length: 12 }, (_, index) => (
            <div key={index} className="skeleton" style={{ height: 360 }} />
          ))}
        </div>
      ) : error && books.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '64px 20px',
            borderRadius: 18,
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border)',
          }}
        >
          <p
            style={{
              color: 'var(--text-primary)',
              fontWeight: 700,
              fontSize: 18,
              marginBottom: 16,
            }}
          >
            {error}
          </p>
          <button className="btn-primary" onClick={() => fetchPage(1)}>
            Thử lại
          </button>
        </div>
      ) : books.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '64px 20px',
            borderRadius: 18,
            background: 'var(--bg-secondary)',
          }}
        >
          <Sparkles
            size={44}
            color="var(--text-muted)"
            style={{ marginBottom: 16 }}
          />
          <p style={{ color: 'var(--text-secondary)' }}>
            Chưa có sách phù hợp để gợi ý.
          </p>
        </div>
      ) : (
        <>
          <div className="recommendation-grid">
            {books.map(book => (
              <ProductCard key={book._id} book={book} />
            ))}
          </div>

          {error && (
            <p
              style={{
                color: 'var(--red)',
                textAlign: 'center',
                marginTop: 24,
              }}
            >
              {error}
            </p>
          )}

          {books.length < total && (
            <div style={{ textAlign: 'center', marginTop: 36 }}>
              <button
                className="btn-outline"
                disabled={loadingMore}
                onClick={() => fetchPage(page + 1)}
              >
                {loadingMore
                  ? 'Đang tải...'
                  : `Xem thêm (${books.length}/${total})`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
