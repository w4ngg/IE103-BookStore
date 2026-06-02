'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Package, ChevronRight, User, Wallet, Star, MapPin, LogOut, Heart, Pencil, Save, X } from 'lucide-react';
import { authApi, categoryApi, orderApi, userApi } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import { ORDER_STATUS_LABELS, TIER_LABELS, formatPrice, formatDate } from '@/lib/constants';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

type CategoryNode = {
  _id: string;
  name: string;
  slug: string;
  level: number;
  children?: CategoryNode[];
};

const flattenCategories = (nodes: CategoryNode[]): CategoryNode[] =>
  nodes.flatMap(node => [node, ...flattenCategories(node.children || [])]);

const getAncestorIds = (nodes: CategoryNode[], targetIds: string[], ancestors: string[] = []): string[] => {
  let expanded: string[] = [];
  for (const node of nodes) {
    if (targetIds.includes(node._id)) expanded = [...expanded, ...ancestors];
    if (node.children && node.children.length > 0) {
      expanded = [...expanded, ...getAncestorIds(node.children, targetIds, [...ancestors, node._id])];
    }
  }
  return [...new Set(expanded)];
};

export default function AccountPage() {
  const { user, isLoggedIn, logout, setAuth, accessToken, refreshToken } = useAuthStore();
  const router = useRouter();
  const [orders, setOrders] = useState<any[]>([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [selectedPrefs, setSelectedPrefs] = useState<string[]>([]);
  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const [editingPrefs, setEditingPrefs] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoggedIn) { router.push('/login'); return; }

    Promise.all([
      orderApi.list({ limit: 1 }),
      categoryApi.tree(),
      authApi.me(),
    ])
      .then(([orderRes, categoryRes, meRes]) => {
        const latestOrders = orderRes.data.orders || [];
        const categoryTree = categoryRes.data || [];
        const currentUser = meRes.data.user;

        setOrders(latestOrders);
        setTotalOrders(orderRes.data.pagination?.total || latestOrders.length);
        setCategories(categoryTree);
        setSelectedPrefs(currentUser.preferences || []);
        setExpandedIds(getAncestorIds(categoryTree, currentUser.preferences || []));

        if (accessToken && refreshToken) {
          setAuth(currentUser, accessToken, refreshToken);
        }
      })
      .catch(() => toast.error('Không tải được thông tin tài khoản'))
      .finally(() => setLoading(false));
  }, [accessToken, isLoggedIn, refreshToken, router, setAuth]);

  if (!user) return null;

  const handleLogout = async () => {
    try { await authApi.logout(); } catch { }
    logout();
    toast.success('Đăng xuất thành công');
    router.push('/');
  };

  const togglePreference = (cat: CategoryNode) => {
    if (cat.children && cat.children.length > 0) {
      setExpandedIds(ids => ids.includes(cat._id) ? ids.filter(id => id !== cat._id) : [...ids, cat._id]);
    }

    setSelectedPrefs(prefs =>
      prefs.includes(cat._id)
        ? prefs.filter(id => id !== cat._id)
        : prefs.length < 5
          ? [...prefs, cat._id]
          : prefs
    );
  };

  const handleCancelEditPrefs = () => {
    const currentPrefs = user.preferences || [];
    setSelectedPrefs(currentPrefs);
    setExpandedIds(getAncestorIds(categories, currentPrefs));
    setEditingPrefs(false);
  };

  const handleSavePrefs = async () => {
    if (selectedPrefs.length === 0) return toast.error('Vui lòng chọn ít nhất 1 sở thích');
    setSavingPrefs(true);
    try {
      const { data } = await userApi.updateProfile({ preferences: selectedPrefs });
      if (accessToken && refreshToken) setAuth(data, accessToken, refreshToken);
      setSelectedPrefs(data.preferences || selectedPrefs);
      setExpandedIds(getAncestorIds(categories, data.preferences || selectedPrefs));
      setEditingPrefs(false);
      toast.success('Đã cập nhật sở thích đọc sách');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Cập nhật sở thích thất bại');
    } finally {
      setSavingPrefs(false);
    }
  };

  const renderCategoryChips = (nodes: CategoryNode[], editable: boolean, depth = 0): React.ReactNode => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: depth === 0 ? 0 : 8, paddingLeft: depth * 14 }}>
      {nodes.map(cat => {
        const selected = selectedPrefs.includes(cat._id);
        return (
          <div key={cat._id} style={{ display: 'contents' }}>
            <button
              type="button"
              disabled={!editable}
              onClick={() => editable && togglePreference(cat)}
              style={{
                padding: '8px 14px',
                borderRadius: 20,
                fontSize: 13,
                fontWeight: 600,
                border: '1px solid',
                cursor: editable ? 'pointer' : 'default',
                transition: 'all 0.2s',
                background: selected ? 'var(--accent)' : 'var(--bg-secondary)',
                borderColor: selected ? 'var(--accent)' : 'var(--border-hover)',
                color: selected ? 'white' : 'var(--text-secondary)',
                opacity: editable || selected ? 1 : 0.55,
              }}>
              {cat.name}
            </button>
            {expandedIds.includes(cat._id) && cat.children && cat.children.length > 0 && (
              <div style={{ width: '100%' }}>
                {renderCategoryChips(cat.children, editable, depth + 1)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  const tierPoints: Record<string, number> = { than_thiet: 99, bac: 499, vang: 1999, kim_cuong: Infinity };
  const progress = tierPoints[user.membershipTier] === Infinity ? 100 :
    Math.min(100, ((user.membershipPoints % (tierPoints[user.membershipTier] + 1)) / (tierPoints[user.membershipTier] + 1)) * 100);
  const selectedPreferenceCategories = flattenCategories(categories).filter(cat => selectedPrefs.includes(cat._id));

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
              { label: 'Tổng đơn hàng', value: totalOrders, icon: '📦' },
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
              <div className="skeleton" style={{ height: 60, marginBottom: 8, borderRadius: 10 }} />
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

          {/* Reading Preferences */}
          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Heart size={18} color="var(--accent)" />
                <p style={{ fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>Sở thích đọc sách</p>
              </div>
              {editingPrefs ? (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={handleSavePrefs}
                    disabled={savingPrefs}
                    style={{
                      height: 34,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      border: 'none',
                      borderRadius: 8,
                      background: 'var(--accent)',
                      color: 'white',
                      padding: '0 12px',
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: savingPrefs ? 'not-allowed' : 'pointer',
                      opacity: savingPrefs ? 0.65 : 1,
                    }}
                  >
                    <Save size={14} /> {savingPrefs ? 'Đang lưu' : 'Lưu'}
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelEditPrefs}
                    disabled={savingPrefs}
                    style={{
                      width: 34,
                      height: 34,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                      background: 'transparent',
                      color: 'var(--text-secondary)',
                      cursor: savingPrefs ? 'not-allowed' : 'pointer',
                    }}
                  >
                    <X size={15} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingPrefs(true)}
                  style={{
                    height: 34,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    background: 'var(--bg-secondary)',
                    color: 'var(--text-secondary)',
                    padding: '0 12px',
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Pencil size={14} /> Sửa
                </button>
              )}
            </div>

            {loading ? (
              <div className="skeleton" style={{ height: 40, borderRadius: 20 }} />
            ) : editingPrefs ? (
              renderCategoryChips(categories, true)
            ) : selectedPreferenceCategories.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {selectedPreferenceCategories.map(cat => (
                  <span key={cat._id} style={{
                    padding: '8px 14px',
                    borderRadius: 20,
                    fontSize: 13,
                    fontWeight: 600,
                    background: 'rgba(108,99,255,0.14)',
                    color: 'var(--accent)',
                    border: '1px solid rgba(108,99,255,0.35)',
                  }}>
                    {cat.name}
                  </span>
                ))}
              </div>
            ) : (
              <div style={{ padding: '28px 16px', textAlign: 'center', background: 'var(--bg-secondary)', borderRadius: 12 }}>
                <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 14 }}>Chưa có sở thích đọc sách</p>
                <button type="button" onClick={() => setEditingPrefs(true)} className="btn-primary" style={{ display: 'inline-flex' }}>
                  Chọn sở thích
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
