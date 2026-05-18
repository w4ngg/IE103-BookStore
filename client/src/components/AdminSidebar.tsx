'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Package, BookOpen, Tag, Zap, Flame,
  Users, RotateCcw, FileText, ChevronRight, Shield
} from 'lucide-react';

const NAV = [
  { label: 'Tổng quan', href: '/admin', icon: <LayoutDashboard size={18} />, exact: true },
  {
    label: 'Kho hàng', icon: <BookOpen size={18} />, children: [
      { label: 'Sản phẩm (Sách)', href: '/admin/books' },
      { label: 'Thêm sách mới', href: '/admin/books/new' },
      { label: 'Nhập kho', href: '/admin/inventory' },
      { label: 'Danh mục', href: '/admin/categories' },
    ]
  },
  {
    label: 'Đơn hàng', icon: <Package size={18} />, children: [
      { label: 'Tất cả đơn', href: '/admin/orders' },
    ]
  },
  {
    label: 'Khuyến mãi', icon: <Tag size={18} />, children: [
      { label: 'Flash Sale', href: '/admin/promotions/flash-sales' },
      { label: 'Deal Hot', href: '/admin/promotions/deal-hot' },
      { label: 'Voucher', href: '/admin/promotions/vouchers' },
    ]
  },
  {
    label: 'Khách hàng', icon: <Users size={18} />, children: [
      { label: 'Người dùng', href: '/admin/customers/users' },
      { label: 'Khách vãng lai', href: '/admin/customers/guests' },
    ]
  },
  { label: 'Trả hàng', href: '/admin/returns', icon: <RotateCcw size={18} /> },
  { label: 'Nhật ký', href: '/admin/logs', icon: <FileText size={18} /> },
  { label: 'Quản lý Admin', href: '/admin/admins', icon: <Shield size={18} /> },
];

export default function AdminSidebar() {
  const path = usePathname();

  return (
    <aside style={{
      width: 240, flexShrink: 0,
      background: 'var(--bg-secondary)',
      borderRight: '1px solid var(--border)',
      minHeight: '100vh',
      position: 'sticky', top: 72,
      overflowY: 'auto',
    }}>
      <div style={{ padding: '20px 12px' }}>
        <p style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', padding: '0 8px', marginBottom: 12 }}>
          Admin Panel
        </p>

        {NAV.map((item, i) => {
          if (item.children) {
            const isGroupActive = item.children.some(c => path === c.href || path.startsWith(c.href.split('?')[0]));
            return (
              <div key={i} style={{ marginBottom: 4 }}>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '9px 12px', borderRadius: 10, marginBottom: 2,
                  color: isGroupActive ? 'var(--accent)' : 'var(--text-secondary)',
                  fontSize: 14, fontWeight: 600,
                }}>
                  {item.icon} {item.label}
                </div>
                <div style={{ paddingLeft: 16 }}>
                  {item.children.map((child, j) => {
                    const isActive = path === child.href || (path.startsWith(child.href.split('?')[0]) && child.href !== '/admin');
                    return (
                      <Link key={j} href={child.href} style={{
                        display: 'flex', alignItems: 'center', gap: 6,
                        padding: '8px 12px', borderRadius: 8, fontSize: 13,
                        fontWeight: isActive ? 700 : 500, textDecoration: 'none',
                        color: isActive ? 'var(--accent)' : 'var(--text-muted)',
                        background: isActive ? 'rgba(108,99,255,0.1)' : 'transparent',
                        transition: 'all 0.15s', marginBottom: 2,
                      }}
                        className="hover:bg-[var(--bg-hover)] hover:text-white">
                        <div style={{ width: 4, height: 4, borderRadius: 2, background: isActive ? 'var(--accent)' : 'var(--border-hover)', flexShrink: 0 }} />
                        {child.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          }

          const isActive = item.exact ? path === item.href : path.startsWith(item.href);
          return (
            <Link key={i} href={item.href} style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '10px 12px', borderRadius: 10, fontSize: 14,
              fontWeight: isActive ? 700 : 500, textDecoration: 'none',
              color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
              background: isActive ? 'rgba(108,99,255,0.1)' : 'transparent',
              transition: 'all 0.15s', marginBottom: 2, border: isActive ? '1px solid rgba(108,99,255,0.2)' : '1px solid transparent',
            }}
              className="hover:bg-[var(--bg-hover)] hover:text-white">
              {item.icon} {item.label}
            </Link>
          );
        })}
      </div>
    </aside>
  );
}
