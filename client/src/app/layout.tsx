import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from 'react-hot-toast';
import Header from '@/components/Header';
import { getCategories } from '@/lib/serverApi';

export const metadata: Metadata = {
  title: 'BookStore — Thiên đường sách trực tuyến',
  description: 'Mua sách online giá tốt, giao hàng nhanh, nhiều ưu đãi hấp dẫn.',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const categories = await getCategories();

  return (
    <html lang="vi" suppressHydrationWarning data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body>
        <Header initialCategories={categories} />
        <main style={{ minHeight: 'calc(100vh - 72px)', paddingTop: '72px' }}>
          {children}
        </main>
        <footer style={{
          borderTop: '1px solid var(--border)',
          background: 'var(--bg-secondary)',
          padding: '40px 24px',
          textAlign: 'center',
          color: 'var(--text-muted)',
          fontSize: '14px',
        }}>
          <div className="container-main">
            <p style={{ fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>📚 BookStore — Thiên đường sách trực tuyến</p>
            <p>© 2025 BookStore. Tất cả quyền được bảo lưu.</p>
          </div>
        </footer>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: 'var(--bg-card)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-hover)',
              borderRadius: '12px',
            },
          }}
        />
      </body>
    </html>
  );
}
