import HomeClient from './HomeClient';

// =====================================================
// SSR: Server Component — Fetch tất cả dữ liệu trang chủ trên Server
// Google bot sẽ đọc được: Sách bán chạy, Danh mục, Deal Hot, Sách mới
// =====================================================

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

async function fetchJSON(url: string) {
  try {
    const res = await fetch(url, { next: { revalidate: 60 } });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

export default async function HomePage() {
  // Fetch song song 5 API trên Server
  const [flashSaleData, bestsellers, newArrivals, dealHotRaw, categories] = await Promise.all([
    fetchJSON(`${API_URL}/books/flash-sale?page=1&limit=20`),
    fetchJSON(`${API_URL}/books/bestsellers`),
    fetchJSON(`${API_URL}/books/new-arrivals`),
    fetchJSON(`${API_URL}/books/deal-hot?page=1&limit=20`),
    fetchJSON(`${API_URL}/categories`),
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
