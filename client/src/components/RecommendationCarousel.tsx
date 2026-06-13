import { Sparkles } from 'lucide-react';
import { ProductCardBook } from '@/components/ProductCard';
import ProductCarousel from '@/components/ProductCarousel';

interface RecommendationCarouselProps {
  books: ProductCardBook[];
  title: string;
  loading?: boolean;
  error?: string | null;
}

export default function RecommendationCarousel({
  books,
  title,
  loading = false,
  error = null,
}: RecommendationCarouselProps) {
  return (
    <ProductCarousel
      books={books}
      title={title}
      icon={<Sparkles size={20} color="var(--accent)" />}
      accentColor="var(--accent)"
      viewAllHref="/recommendations"
      loading={loading}
      error={error ? 'Chưa thể tải sách gợi ý. Vui lòng thử lại sau.' : null}
    />
  );
}
