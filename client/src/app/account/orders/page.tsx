'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Package } from 'lucide-react';
import { orderApi } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import { ORDER_STATUS_LABELS, formatPrice, formatDate } from '@/lib/constants';

export default function OrdersPage() {
  const { isLoggedIn } = useAuthStore();
  const router = useRouter();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    if (!isLoggedIn) { router.push('/login'); return; }
    const params = filter ? { status: filter } : {};
    orderApi.list(params).then(r => setOrders(r.data.orders || [])).finally(() => setLoading(false));
  }, [isLoggedIn, filter, router]);

  const FILTERS = [
    { value: '', label: 'Tất cả' },
    { value: 'pending', label: 'Chờ xác nhận' },
    { value: 'delivering', label: 'Đang giao' },
    { value: 'successful_delivery', label: 'Đã giao' },
    { value: 'canceled', label: 'Đã hủy' },
  ];

  return (
    <div className="container-main" style={{ paddingTop: 40, paddingBottom: 80, maxWidth: 860 }}>
      <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 26, color: 'var(--text-primary)', marginBottom: 24 }}>
        <Package size={22} style={{ display: 'inline', marginRight: 8, color: 'var(--accent)' }} />
        Đơn hàng của tôi
      </h1>

      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24, overflowX: 'auto', paddingBottom: 4 }}>
        {FILTERS.map(f => (
          <button key={f.value} onClick={() => setFilter(f.value)}
            style={{
              padding: '8px 16px', borderRadius: 20, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap',
              border: '1px solid', cursor: 'pointer', transition: 'all 0.2s',
              background: filter === f.value ? 'var(--accent)' : 'var(--bg-card)',
              borderColor: filter === f.value ? 'var(--accent)' : 'var(--border-hover)',
              color: filter === f.value ? 'white' : 'var(--text-secondary)',
            }}>
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        [1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: 120, marginBottom: 12, borderRadius: 14 }} />)
      ) : orders.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '80px 20px' }}>
          <div style={{ fontSize: 64, marginBottom: 20 }}>📭</div>
          <p style={{ fontWeight: 700, fontSize: 20, color: 'var(--text-primary)', marginBottom: 8 }}>Chưa có đơn hàng</p>
          <Link href="/" className="btn-primary" style={{ display: 'inline-flex', marginTop: 16 }}>Mua sắm ngay</Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {orders.map((order: any) => (
            <Link key={order._id} href={`/account/orders/${order._id}`} style={{ textDecoration: 'none' }}>
              <div className="card" style={{ padding: 20, cursor: 'pointer' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <p style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: 16 }}>#{order.orderCode}</p>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{formatDate(order.createdAt)}</p>
                  </div>
                  <span style={{
                    padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: 700,
                    background: order.status === 'successful_delivery' ? 'rgba(46,213,115,0.15)' : order.status === 'canceled' ? 'rgba(255,71,87,0.15)' : order.status === 'delivering' ? 'rgba(99,102,241,0.15)' : 'rgba(108,99,255,0.1)',
                    color: order.status === 'successful_delivery' ? '#2ed573' : order.status === 'canceled' ? '#ff4757' : order.status === 'delivering' ? '#818cf8' : 'var(--accent)',
                  }}>
                    {ORDER_STATUS_LABELS[order.status]}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                  {order.items?.slice(0, 3).map((item: any, i: number) => (
                    <div key={i} style={{ fontSize: 13, color: 'var(--text-muted)', background: 'var(--bg-secondary)', padding: '4px 10px', borderRadius: 6 }}>
                      {item.bookTitle?.substring(0, 25)}{item.bookTitle?.length > 25 ? '...' : ''} ×{item.quantity}
                    </div>
                  ))}
                  {order.items?.length > 3 && <div style={{ fontSize: 13, color: 'var(--text-muted)', background: 'var(--bg-secondary)', padding: '4px 10px', borderRadius: 6 }}>+{order.items.length - 3} sản phẩm</div>}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    {order.paymentMethod === 'cod' ? '💵 COD' : order.paymentMethod === 'vnpay' ? '💳 VNPAY' : '👛 Ví'}
                  </p>
                  <p style={{ fontWeight: 800, fontSize: 17, color: 'var(--text-primary)' }}>{formatPrice(order.totalAmount)}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
