'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { ShoppingCart, Search, User, LogOut, Package, Wallet, BookOpen, Menu, X, ChevronDown } from 'lucide-react';
import { useAuthStore, useCartStore } from '@/lib/store';
import { authApi, cartApi } from '@/lib/api';
import toast from 'react-hot-toast';
import MegaMenu from '@/components/MegaMenu';

interface Category {
  _id: string;
  name: string;
  slug: string;
  imageUrl?: string;
  children?: Category[];
}

export default function Header({ initialCategories = [] }: { initialCategories?: Category[] }) {
  const router = useRouter();
  const { user, isLoggedIn, logout } = useAuthStore();
  const { count: cartCount, setCount } = useCartStore();
  const [search, setSearch] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (isLoggedIn) {
      cartApi.get().then(r => {
        const items = r.data?.items || [];
        setCount(items.reduce((s: number, i: any) => s + i.quantity, 0));
      }).catch(() => { });
    }
  }, [isLoggedIn, setCount]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (search.trim()) router.push(`/search?q=${encodeURIComponent(search.trim())}`);
  };

  const handleLogout = async () => {
    try { await authApi.logout(); } catch { }
    logout();
    toast.success('Đăng xuất thành công');
    router.push('/');
    setDropdownOpen(false);
  };

  return (
    <header style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
      background: 'rgba(10,10,15,0.85)', backdropFilter: 'blur(20px)',
      borderBottom: '1px solid var(--border)', height: 72,
    }}>
      <div className="container-main" style={{ height: '100%', display: 'flex', alignItems: 'center', gap: 20 }}>
        {/* Logo */}
        <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', flexShrink: 0 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: 'linear-gradient(135deg, var(--accent), #e040fb)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <BookOpen size={20} color="white" />
          </div>
          <span style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 20, color: 'var(--text-primary)' }}>
            Book<span className="gradient-text">Store</span>
          </span>
        </Link>

        {/* Search */}
        <form onSubmit={handleSearch} style={{ flex: 1, maxWidth: 500, position: 'relative' }}>
          <input
            className="input"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Tìm sách, tác giả, danh mục..."
            style={{ paddingRight: 48, height: 44 }}
          />
          <button type="submit" style={{
            position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
            background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)',
            display: 'flex', alignItems: 'center',
          }}>
            <Search size={18} />
          </button>
        </form>

        {/* Nav links */}
        <nav style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto' }}>
          {/* Mega Menu - Cây danh mục */}
          <MegaMenu initialCategories={initialCategories} />

          <Link href="/flash-sale" style={{ color: '#ff6b35', fontWeight: 600, fontSize: 14, textDecoration: 'none', padding: '8px 12px', borderRadius: 8, transition: 'background 0.2s' }}
            className="hover:bg-[var(--bg-hover)]">
            🔥 Flash Sale
          </Link>

          {/* Cart */}
          <Link href="/cart" style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderRadius: 12, background: 'var(--bg-card)', border: '1px solid var(--border)', textDecoration: 'none', color: 'var(--text-primary)', transition: 'all 0.2s' }}>
            <ShoppingCart size={20} />
            {cartCount > 0 && (
              <span style={{
                position: 'absolute', top: -6, right: -6,
                background: 'var(--red)', color: 'white',
                fontSize: 11, fontWeight: 700, minWidth: 20, height: 20,
                borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 5px',
              }}>
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </Link>

          {/* User/Auth */}
          {isLoggedIn && user ? (
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  background: 'var(--bg-card)', border: '1px solid var(--border)',
                  borderRadius: 12, padding: '8px 14px', cursor: 'pointer',
                  color: 'var(--text-primary)', fontSize: 14, fontWeight: 500, transition: 'all 0.2s',
                }}>
                <div style={{
                  width: 28, height: 28, borderRadius: 8,
                  background: 'linear-gradient(135deg, var(--accent), #e040fb)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 13, fontWeight: 700, color: 'white', flexShrink: 0,
                }}>
                  {user.fullName?.[0]?.toUpperCase() || 'U'}
                </div>
                <span style={{ maxWidth: 100, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.fullName}</span>
                <ChevronDown size={14} style={{ opacity: 0.5 }} />
              </button>

              {dropdownOpen && (
                <div style={{
                  position: 'absolute', right: 0, top: '100%', marginTop: 8,
                  background: 'var(--bg-card)', border: '1px solid var(--border-hover)',
                  borderRadius: 16, padding: 8, minWidth: 200,
                  boxShadow: '0 20px 60px rgba(0,0,0,0.5)', zIndex: 200,
                }}>
                  {[
                    { href: '/account', icon: <User size={16} />, label: 'Tài khoản' },
                    { href: '/account/orders', icon: <Package size={16} />, label: 'Đơn hàng' },
                    { href: '/account/wallet', icon: <Wallet size={16} />, label: 'Ví tiền' },
                    ...(user.role === 'admin' || user.role === 'super_admin'
                      ? [{ href: '/admin', icon: <span style={{ fontSize: 14 }}>⚙️</span>, label: 'Admin Panel' }]
                      : []),
                  ].map(item => (
                    <Link key={item.href} href={item.href} onClick={() => setDropdownOpen(false)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 10,
                        padding: '10px 14px', borderRadius: 10, textDecoration: 'none',
                        color: 'var(--text-secondary)', fontSize: 14, fontWeight: 500, transition: 'all 0.15s',
                      }}
                      className="hover:bg-[var(--bg-hover)] hover:text-white">
                      {item.icon} {item.label}
                    </Link>
                  ))}
                  <div style={{ height: 1, background: 'var(--border)', margin: '8px 0' }} />
                  <button onClick={handleLogout} style={{
                    display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                    padding: '10px 14px', borderRadius: 10, background: 'none', border: 'none',
                    color: 'var(--red)', fontSize: 14, fontWeight: 500, cursor: 'pointer', transition: 'all 0.15s',
                  }}>
                    <LogOut size={16} /> Đăng xuất
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8 }}>
              <Link href="/login" className="btn-outline" style={{ padding: '8px 16px', fontSize: 14 }}>Đăng nhập</Link>
              <Link href="/register" className="btn-primary" style={{ padding: '8px 16px', fontSize: 14 }}>Đăng ký</Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
