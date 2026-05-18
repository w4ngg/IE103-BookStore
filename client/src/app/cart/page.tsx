'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Trash2, Plus, Minus, ShoppingCart, ArrowRight } from 'lucide-react';
import { cartApi } from '@/lib/api';
import { formatPrice } from '@/lib/constants';
import { useCartStore } from '@/lib/store';
import toast from 'react-hot-toast';

export default function CartPage() {
  const [cart, setCart] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const { setCount } = useCartStore();

  const fetchCart = async () => {
    try {
      const { data } = await cartApi.get();
      setCart(data);
      setCount((data.items || []).reduce((s: number, i: any) => s + i.quantity, 0));
    } catch { setCart({ items: [] }); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchCart(); }, []);

  const updateQty = async (bookId: string, qty: number) => {
    try {
      const { data } = qty === 0 ? await cartApi.remove(bookId) : await cartApi.update(bookId, qty);
      setCart(data);
      setCount((data.items || []).reduce((s: number, i: any) => s + i.quantity, 0));
    } catch (err: any) { toast.error(err?.response?.data?.message || 'Lỗi cập nhật giỏ hàng'); }
  };

  const items = cart?.items || [];
  const subtotal = items.reduce((s: number, i: any) => s + (i.bookId?.finalPrice || 0) * i.quantity, 0);

  if (loading) return (
    <div className="container-main" style={{ paddingTop: 60 }}>
      {[1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: 100, marginBottom: 12, borderRadius: 12 }} />)}
    </div>
  );

  return (
    <div className="container-main" style={{ paddingTop: 40, paddingBottom: 80 }}>
      <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 28, color: 'var(--text-primary)', marginBottom: 32 }}>
        🛒 Giỏ hàng ({items.length} sản phẩm)
      </h1>

      {items.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '80px 20px' }}>
          <div style={{ fontSize: 64, marginBottom: 24 }}>🛒</div>
          <p style={{ fontWeight: 700, fontSize: 20, color: 'var(--text-primary)', marginBottom: 8 }}>Giỏ hàng trống</p>
          <p style={{ color: 'var(--text-muted)', marginBottom: 32 }}>Hãy thêm sách bạn yêu thích vào giỏ nhé!</p>
          <Link href="/" className="btn-primary">Khám phá sách</Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 24, alignItems: 'start' }}>
          {/* Items */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {items.map((item: any) => {
              const book = item.bookId;
              if (!book) return null;
              return (
                <div key={item._id} className="card" style={{ padding: 20, display: 'flex', gap: 16, alignItems: 'center' }}>
                  <div style={{ width: 70, height: 100, borderRadius: 10, overflow: 'hidden', background: 'var(--bg-secondary)', flexShrink: 0 }}>
                    {book.coverImageUrl
                      ? <img src={book.coverImageUrl} alt={book.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: 24 }}>📚</div>}
                  </div>
                  <div style={{ flex: 1 }}>
                    <Link href={`/book/${book.slug}`} style={{ fontWeight: 600, fontSize: 15, color: 'var(--text-primary)', textDecoration: 'none' }}>
                      {book.title}
                    </Link>
                    {book.author && <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>{book.author}</p>}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                      {book.discountPercent > 0 && <span style={{ fontSize: 12, color: 'var(--text-muted)', textDecoration: 'line-through' }}>{formatPrice(book.listPrice)}</span>}
                      <span style={{ fontWeight: 700, color: book.discountPercent > 0 ? 'var(--red)' : 'var(--text-primary)', fontSize: 16 }}>{formatPrice(book.finalPrice)}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button onClick={() => updateQty(book._id, item.quantity - 1)} style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--bg-secondary)', border: '1px solid var(--border-hover)', cursor: 'pointer', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Minus size={14} />
                    </button>
                    <span style={{ fontWeight: 700, minWidth: 28, textAlign: 'center', color: 'var(--text-primary)' }}>{item.quantity}</span>
                    <button onClick={() => updateQty(book._id, item.quantity + 1)} style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--bg-secondary)', border: '1px solid var(--border-hover)', cursor: 'pointer', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Plus size={14} />
                    </button>
                    <button onClick={() => updateQty(book._id, 0)} style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(255,71,87,0.1)', border: '1px solid rgba(255,71,87,0.2)', cursor: 'pointer', color: 'var(--red)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: 4 }}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Summary */}
          <div className="card" style={{ padding: 24, position: 'sticky', top: 88 }}>
            <p style={{ fontWeight: 700, fontSize: 16, color: 'var(--text-primary)', marginBottom: 20 }}>Tóm tắt đơn hàng</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                <span style={{ color: 'var(--text-muted)' }}>Tạm tính ({items.reduce((s: number, i: any) => s + i.quantity, 0)} sản phẩm)</span>
                <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{formatPrice(subtotal)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                <span style={{ color: 'var(--text-muted)' }}>Phí vận chuyển</span>
                <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>30.000đ</span>
              </div>
            </div>
            <div style={{ height: 1, background: 'var(--border)', margin: '16px 0' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
              <span style={{ fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>Tổng cộng</span>
              <span style={{ fontWeight: 800, fontSize: 20, color: 'var(--accent)' }}>{formatPrice(subtotal + 30000)}</span>
            </div>
            <Link href="/checkout" className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
              Tiến hành thanh toán <ArrowRight size={16} />
            </Link>
            <Link href="/" style={{ display: 'block', textAlign: 'center', marginTop: 12, color: 'var(--text-muted)', fontSize: 13, textDecoration: 'none' }}>
              ← Tiếp tục mua hàng
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
