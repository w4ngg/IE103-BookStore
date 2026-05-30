import Link from 'next/link';
import { FolderOpen, ChevronRight } from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';

// =====================================================
// SSR: Hàm này chạy trên SERVER (Node.js), KHÔNG chạy trên trình duyệt.
// Next.js gọi hàm này → Fetch dữ liệu từ Express API → Render HTML
// → Gửi HTML hoàn chỉnh về trình duyệt (có nội dung sẵn, SEO tốt).
// =====================================================

const API_URL = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';

// Fetch dữ liệu category + sách (chạy trên Server)
async function getCategoryData(slug: string) {
  try {
    // 1. Lấy thông tin category và các categoryIds con
    const catRes = await fetch(`${API_URL}/categories/${slug}`, {
      next: { revalidate: 60 }, // Cache 60 giây, sau đó tự fetch lại
    });
    if (!catRes.ok) return null;
    const catData = await catRes.json();

    // 2. Fetch sách dựa trên tất cả categoryIds
    const categoryIdsString = catData.categoryIds.join(',');
    const bookRes = await fetch(`${API_URL}/books?category=${categoryIdsString}&limit=24`, {
      next: { revalidate: 60 },
    });
    const bookData = await bookRes.json();

    return {
      category: catData.category,
      breadcrumb: catData.breadcrumb || [],
      books: bookData.books || [],
      total: bookData.pagination?.total || 0,
    };
  } catch (err) {
    console.error('SSR: Lỗi khi tải danh mục:', err);
    return null;
  }
}

// Dynamic SEO Metadata — Google sẽ đọc được tiêu đề và mô tả này
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCategoryData(slug);
  if (!data) return { title: 'Không tìm thấy danh mục - BookStore' };

  return {
    title: `${data.category.name} - BookStore`,
    description: `Khám phá ${data.total} cuốn sách trong danh mục ${data.category.name} tại BookStore. Giá tốt, giao hàng nhanh.`,
    openGraph: {
      title: `${data.category.name} - BookStore`,
      description: `${data.total} cuốn sách trong danh mục ${data.category.name}`,
    },
  };
}

// =====================================================
// SERVER COMPONENT: Không có 'use client', không có useState/useEffect
// Dữ liệu được fetch xong TRƯỚC khi HTML gửi về trình duyệt
// =====================================================
export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getCategoryData(slug);

  if (!data || !data.category) {
    return (
      <div className="container-main" style={{ paddingTop: 80, paddingBottom: 80, textAlign: 'center' }}>
        <div style={{ fontSize: 64, marginBottom: 20 }}>📂</div>
        <h1 style={{ fontWeight: 800, fontSize: 24, color: 'var(--text-primary)', marginBottom: 8 }}>Không tìm thấy danh mục</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>Danh mục này có thể không tồn tại hoặc đã bị xóa.</p>
        <Link href="/" className="btn-primary" style={{ display: 'inline-flex' }}>Quay lại trang chủ</Link>
      </div>
    );
  }

  const { category, breadcrumb, books, total } = data;

  return (
    <div className="container-main" style={{ paddingTop: 40, paddingBottom: 80 }}>
      {/* Breadcrumbs — đường dẫn phân cấp */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: 'var(--text-muted)', marginBottom: 20, flexWrap: 'wrap' }}>
        <Link href="/" style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}>Trang chủ</Link>
        {breadcrumb.map((crumb: any, idx: number) => (
          <span key={crumb._id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ChevronRight size={14} />
            {idx === breadcrumb.length - 1 ? (
              <span style={{ color: 'var(--accent)', fontWeight: 600 }}>{crumb.name}</span>
            ) : (
              <Link href={`/category/${crumb.slug}`} style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}>{crumb.name}</Link>
            )}
          </span>
        ))}
      </div>

      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 32, color: 'var(--text-primary)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 12 }}>
          <FolderOpen size={28} style={{ color: 'var(--accent)' }} />
          {category.name}
        </h1>
        {category.description && (
          <p style={{ color: 'var(--text-secondary)', fontSize: 15, marginBottom: 12, maxWidth: 800 }}>
            {category.description}
          </p>
        )}
        <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
          Tìm thấy <strong style={{ color: 'var(--text-primary)' }}>{total}</strong> sách
        </p>
      </div>

      {/* Subcategories (nếu có) */}
      {category.children && category.children.length > 0 && (
        <div style={{ display: 'flex', gap: 12, marginBottom: 32, flexWrap: 'wrap' }}>
          {category.children.map((child: any) => (
            <Link key={child._id} href={`/category/${child.slug}`}
              style={{
                padding: '8px 16px', borderRadius: 20, fontSize: 14, fontWeight: 600,
                background: 'var(--bg-secondary)', color: 'var(--text-primary)',
                textDecoration: 'none', transition: 'all 0.2s', border: '1px solid var(--border)'
              }}>
              {child.name}
            </Link>
          ))}
        </div>
      )}

      {/* Books Grid */}
      {books.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: 'var(--bg-secondary)', borderRadius: 16 }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>📚</div>
          <p style={{ fontWeight: 700, fontSize: 18, color: 'var(--text-primary)', marginBottom: 8 }}>Chưa có sách nào</p>
          <p style={{ color: 'var(--text-muted)' }}>Hiện tại danh mục này chưa có sản phẩm nào. Vui lòng quay lại sau!</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 16 }}>
          {books.map((book: any) => <ProductCard key={book._id} book={book} />)}
        </div>
      )}
    </div>
  );
}
