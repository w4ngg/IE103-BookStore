'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/store';
import AdminSidebar from '@/components/AdminSidebar';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoggedIn } = useAuthStore();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Wait one tick so Zustand can hydrate from localStorage
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (!isLoggedIn) { router.push('/login'); return; }
    if (user && user.role !== 'admin' && user.role !== 'super_admin') {
      router.push('/');
    }
  }, [mounted, isLoggedIn, user, router]);

  // Don't render anything until hydrated
  if (!mounted) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '80vh' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>⏳</div>
          <p style={{ color: 'var(--text-muted)' }}>Đang tải...</p>
        </div>
      </div>
    );
  }

  if (!isLoggedIn || !user || (user.role !== 'admin' && user.role !== 'super_admin')) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '80vh' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🔒</div>
          <p style={{ color: 'var(--text-muted)' }}>Đang kiểm tra quyền truy cập...</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', minHeight: 'calc(100vh - 72px)' }}>
      <AdminSidebar />
      <main style={{ flex: 1, padding: '32px 28px', overflowX: 'auto', background: 'var(--bg-primary)' }}>
        {children}
      </main>
    </div>
  );
}
