import { Metadata } from 'next';
import BookDetailClient from './BookDetailClient';

// =====================================================
// SSR: Server Component — Fetch dữ liệu trên Server, SEO đầy đủ
// Google bot sẽ đọc được: Tên sách, Tác giả, Giá, Mô tả
// =====================================================

const API_URL = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';

export const dynamic = 'force-dynamic';

async function getBookData(slug: string) {
  try {
    const res = await fetch(`${API_URL}/books/${slug}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.error('SSR: Lỗi khi tải sách:', err);
    return null;
  }
}

// Dynamic SEO Metadata
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getBookData(slug);
  if (!data?.book) return { title: 'Không tìm thấy sách - BookStore' };

  const book = data.book;
  const price = book.finalPrice || book.listPrice;

  return {
    title: `${book.title} - ${book.author || 'BookStore'}`,
    description: `Mua "${book.title}" của ${book.author || 'tác giả'} với giá ${price?.toLocaleString('vi-VN')}đ. ${book.description?.replace(/<[^>]*>/g, '').substring(0, 150) || 'Giao hàng nhanh, đổi trả miễn phí.'}`,
    openGraph: {
      title: book.title,
      description: `${book.author ? `Tác giả: ${book.author}. ` : ''}Giá: ${price?.toLocaleString('vi-VN')}đ`,
      images: book.coverImageUrl ? [{ url: book.coverImageUrl }] : [],
    },
  };
}

export default async function BookDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getBookData(slug);

  if (!data?.book) {
    return (
      <div className="container-main" style={{ paddingTop: 80, paddingBottom: 80, textAlign: 'center' }}>
        <div style={{ fontSize: 64, marginBottom: 20 }}>📚</div>
        <h1 style={{ fontWeight: 800, fontSize: 24, color: 'var(--text-primary)', marginBottom: 8 }}>Không tìm thấy sách</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>Sách này có thể không tồn tại hoặc đã bị xóa.</p>
      </div>
    );
  }

  return (
    <BookDetailClient
      initialBook={data.book}
      initialBreadcrumb={data.breadcrumb || []}
      initialFlashSale={data.flashSaleInfo || null}
      initialSimilar={data.similar || []}
    />
  );
}
