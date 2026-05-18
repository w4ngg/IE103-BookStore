'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Package, ChevronRight, User, Wallet, Star, MapPin, LogOut } from 'lucide-react';
import { orderApi } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import { ORDER_STATUS_LABELS, TIER_LABELS, formatPrice, formatDate } from '@/lib/constants';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { authApi } from '@/lib/api';

export default function AccountPage() {
  const { user, isLoggedIn, logout } = useAuthStore();
  const router = useRouter();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoggedIn) { router.push('/login'); return; }
    orderApi.list({ limit: 5 }).then(r => setOrders(r.data.orders || [])).finally(() => setLoading(false));
  }, [isLoggedIn, router]);

  if (!user) return null;

  const TIER_BG: Record<string, string> = {
    than_thiet: 'from-gray-600 to-gray-800',
    bac: 'from-slate-500 to-slate-700',
    vang: 'from-yellow-600 to-amber-800',
    kim_cuong: 'from-cyan-600 to-blue-800',
  };

  const handleLogout = async () => {
    try { await authApi.logout(); } catch { }
    logout();
    toast.success('Đăng xuất thành công');
    router.push('/');
  };

  const tierPoints: Record<string, number> = { than_thiet: 99, bac: 499, vang: 1999, kim_cuong: Infinity };
  const progress = tierPoints[user.membershipTier] === Infinity ? 100 :
    Math.min(100, ((user.membershipPoints % (tierPoints[user.membershipTier] + 1)) / (tierPoints[user.membershipTier] + 1)) * 100);

  return (
    <div className="container-main" style={{ paddingTop: 40, paddingBottom: 80 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: 24, alignItems: 'start' }}>
        {/* Sidebar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Membership Card */}
          <div style={{ borderRadius: 20, padding: 24, background: `linear-gradient(135deg, #6c63ff, #9c27b0)`, position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: -20, right: -20, width: 100, height: 100, borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
            <div style={{ width: 48, height: 48, borderRadius: 14, background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14, fontSize: 22 }}>
              {user.membershipTier === 'kim_cuong' ? '💎' : user.membershipTier === 'vang' ? '⭐' : user.membershipTier === 'bac' ? '🥈' : '🤝'}
            </div>
            <p style={{ fontWeight: 800, fontSize: 18, color: 'white', marginBottom: 2 }}>{user.fullName}</p>
            <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.75)', marginBottom: 16 }}>Hội viên {TIER_LABELS[user.membershipTier]}</p>
            <div style={{ height: 6, background: 'rgba(255,255,255,0.2)', borderRadius: 3, marginBottom: 8, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${progress}%`, background: 'white', borderRadius: 3 }} />
            </div>
            <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.7)' }}>{user.membershipPoints} điểm tích lũy</p>
          </div>

          {/* Nav */}
          <div className="card" style={{ padding: 8 }}>
            {[
              { href: '/account', icon: <User size={16} />, label: 'Tổng quan' },
              { href: '/account/orders', icon: <Package size={16} />, label: 'Đơn hàng' },
              { href: '/account/wallet', icon: <Wallet size={16} />, label: 'Ví tiền' },
              { href: '/account/membership', icon: <Star size={16} />, label: 'Hội viên' },
              { href: '/account/addresses', icon: <MapPin size={16} />, label: 'Địa chỉ' },
            ].map(item => (
              <Link key={item.href} href={item.href}
                style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 14px', borderRadius: 10, textDecoration: 'none', color: 'var(--text-secondary)', fontSize: 14, fontWeight: 500, transition: 'all 0.15s' }}
                className="hover:bg-[var(--bg-hover)] hover:text-white">
                {item.icon} {item.label}
              </Link>
            ))}
            <div style={{ height: 1, background: 'var(--border)', margin: '8px 0' }} />
            <button onClick={handleLogout} style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '11px 14px', borderRadius: 10, background: 'none', border: 'none', color: 'var(--red)', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>
              <LogOut size={16} /> Đăng xuất
            </button>
          </div>
        </div>

        {/* Content */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
            {[
              { label: 'Tổng đơn hàng', value: orders.length + '+', icon: '📦' },
              { label: 'Điểm tích lũy', value: user.membershipPoints, icon: '⭐' },
              { label: 'Hạng hội viên', value: TIER_LABELS[user.membershipTier], icon: '🏅' },
            ].map(s => (
              <div key={s.label} className="card" style={{ padding: 20, textAlign: 'center' }}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>{s.icon}</div>
                <p style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 22, color: 'var(--text-primary)', marginBottom: 4 }}>{s.value}</p>
                <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>{s.label}</p>
              </div>
            ))}
          </div>

          {/* Recent Orders */}
          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <p style={{ fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>Đơn hàng gần đây</p>
              <Link href="/account/orders" style={{ color: 'var(--accent)', fontSize: 13, fontWeight: 600, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
                Xem tất cả <ChevronRight size={14} />
              </Link>
            </div>

            {loading ? (
              [1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: 60, marginBottom: 8, borderRadius: 10 }} />)
            ) : orders.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 20px' }}>
                <p style={{ fontSize: 32, marginBottom: 12 }}>📭</p>
                <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Chưa có đơn hàng nào</p>
                <Link href="/" className="btn-primary" style={{ display: 'inline-flex', marginTop: 16 }}>Mua sách ngay</Link>
              </div>
            ) : (
              orders.map((order: any) => (
                <Link key={order._id} href={`/account/orders/${order._id}`} style={{ textDecoration: 'none' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 0', borderBottom: '1px solid var(--border)', transition: 'all 0.15s', cursor: 'pointer' }}
                    className="hover:opacity-80">
                    <div>
                      <p style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 15 }}>#{order.orderCode}</p>
                      <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{formatDate(order.createdAt)} · {order.items?.length} sản phẩm</p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{
                        padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700,
                        background: order.status === 'successful_delivery' ? 'rgba(46,213,115,0.15)' : order.status === 'canceled' ? 'rgba(255,71,87,0.15)' : 'rgba(108,99,255,0.15)',
                        color: order.status === 'successful_delivery' ? '#2ed573' : order.status === 'canceled' ? '#ff4757' : 'var(--accent)',
                      }}>
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                      <p style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 14, marginTop: 6 }}>{formatPrice(order.totalAmount)}</p>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
