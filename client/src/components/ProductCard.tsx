'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ShoppingCart, Star, Eye } from 'lucide-react';
import { BOOK_IMAGE_FALLBACK, formatPrice } from '@/lib/constants';
import { cartApi } from '@/lib/api';
import toast from 'react-hot-toast';
import { useCartStore } from '@/lib/store';

export interface ProductCardBook {
  _id: string;
  slug: string;
  title: string;
  author?: string;
  coverImageUrl?: string;
  listPrice: number;
  finalPrice: number;
  discountPercent: number;
  soldQuantity: number;
  avgRating: number;
  reviewCount: number;
  stockQuantity: number;
  releaseDate?: string;
  isFlashSale?: boolean;
}

export default function ProductCard({ book }: { book: ProductCardBook }) {
  const { increment } = useCartStore();
  const [adding, setAdding] = useState(false);
  const isNew = book.releaseDate && (Date.now() - new Date(book.releaseDate).getTime()) < 30 * 24 * 3600 * 1000;
  const hasDiscount = book.discountPercent > 0;

  const addToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setAdding(true);
    try {
      await cartApi.add(book._id, 1);
      increment();
      toast.success(`Đã thêm "${book.title.substring(0, 30)}..." vào giỏ`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Không thể thêm vào giỏ');
    } finally {
      setAdding(false);
    }
  };

  return (
    <Link href={`/book/${book.slug}`} style={{ textDecoration: 'none' }}>
      <div className="card" style={{
        overflow: 'hidden', cursor: 'pointer',
        display: 'flex', flexDirection: 'column', height: '100%',
      }}>
        {/* Image */}
        <div style={{ position: 'relative', aspectRatio: '2/3', background: 'var(--bg-secondary)', overflow: 'hidden', borderRadius: '16px 16px 0 0' }}>
          {book.coverImageUrl ? (
            <img src={book.coverImageUrl} alt={book.title} style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.4s ease' }}
              onError={e => {
                if (e.currentTarget.src !== BOOK_IMAGE_FALLBACK) e.currentTarget.src = BOOK_IMAGE_FALLBACK;
              }}
              onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.05)')}
              onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')} />
          ) : (
            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40 }}>📚</div>
          )}

          {/* Badges */}
          <div style={{ position: 'absolute', top: 10, left: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {book.isFlashSale && (
              <span className="badge" style={{ background: 'var(--red)', color: 'white', display: 'flex', alignItems: 'center', gap: 4, padding: '4px 8px', boxShadow: '0 4px 10px rgba(239, 68, 68, 0.4)' }}>
                ⚡ Flash Sale
              </span>
            )}
            {hasDiscount && (
              <span className={book.isFlashSale ? 'badge' : 'badge badge-sale'} style={book.isFlashSale ? { background: '#ff9800', color: 'white' } : {}}>
                -{book.discountPercent}%
              </span>
            )}
            {isNew && <span className="badge badge-new">Mới</span>}
          </div>

          {/* Hover overlay */}
          <div style={{
            position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            opacity: 0, transition: 'opacity 0.25s',
          }}
            onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
            onMouseLeave={e => (e.currentTarget.style.opacity = '0')}>
            <span style={{ color: 'white', fontWeight: 600, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Eye size={16} /> Xem chi tiết
            </span>
          </div>
        </div>

        {/* Info */}
        <div style={{ padding: '14px 14px 10px', flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h3 style={{
            fontSize: 14, fontWeight: 600, color: 'var(--text-primary)',
            overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
            lineHeight: 1.45,
          }}>{book.title}</h3>

          {book.author && (
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>{book.author}</p>
          )}

          {/* Rating */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <div style={{ display: 'flex' }}>
              {[1,2,3,4,5].map(i => (
                <Star key={i} size={11} fill={i <= Math.round(book.avgRating) ? 'var(--gold)' : 'transparent'} color={i <= Math.round(book.avgRating) ? 'var(--gold)' : 'var(--text-muted)'} />
              ))}
            </div>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>({book.reviewCount})</span>
          </div>

          {/* Price */}
          <div style={{ marginTop: 'auto', paddingTop: 6 }}>
            {hasDiscount && <p className="price-original">{formatPrice(book.listPrice)}</p>}
            <p className={hasDiscount ? 'price-sale' : 'price-normal'} style={{ 
              fontSize: 17, 
              color: book.isFlashSale ? 'var(--red)' : undefined,
              textShadow: book.isFlashSale ? '0 0 10px rgba(239, 68, 68, 0.3)' : 'none' 
            }}>
              {formatPrice(book.finalPrice)}
            </p>
          </div>

          {/* Sold & Stock count */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>Đã bán {book.soldQuantity}</p>
            <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>Tồn: {book.stockQuantity}</p>
          </div>
        </div>

        {/* Add to Cart */}
        <div style={{ padding: '0 14px 14px' }}>
          <button onClick={addToCart} disabled={adding || book.stockQuantity === 0}
            className="btn-primary"
            style={{ width: '100%', justifyContent: 'center', fontSize: 13, padding: '10px 16px',
              opacity: book.stockQuantity === 0 ? 0.5 : 1 }}>
            <ShoppingCart size={14} />
            {book.stockQuantity === 0 ? 'Hết hàng' : adding ? 'Đang thêm...' : 'Thêm vào giỏ'}
          </button>
        </div>
      </div>
    </Link>
  );
}
