import HomeClient from './HomeClient';
import { fetchServerJSON, getCategories } from '@/lib/serverApi';

// =====================================================
// SSR: Server Component — Fetch tất cả dữ liệu trang chủ trên Server
// Google bot sẽ đọc được: Sách bán chạy, Danh mục, Deal Hot, Sách mới
// =====================================================

export default async function HomePage() {
  // Fetch song song 5 API trên Server
  const [flashSaleData, bestsellers, newArrivals, dealHotRaw, categories] = await Promise.all([
    fetchServerJSON('/books/flash-sale?page=1&limit=20'),
    fetchServerJSON('/books/bestsellers'),
    fetchServerJSON('/books/new-arrivals'),
    fetchServerJSON('/books/deal-hot?page=1&limit=20'),
    getCategories(),
  ]);

  // Parse deal hot data
  const dealHot = dealHotRaw?.data
    ? dealHotRaw.data.map((d: any) => d.bookId).filter(Boolean)
    : (dealHotRaw || []).map((d: any) => d.bookId).filter(Boolean);

  return (
    <HomeClient
      initialFlashSale={flashSaleData}
      initialBestsellers={bestsellers || []}
      initialNewArrivals={newArrivals || []}
      initialDealHot={dealHot}
      initialCategories={categories || []}
    />
  );
}
