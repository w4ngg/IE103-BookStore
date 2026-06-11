'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronRight, Star, Minus, Plus, ShoppingCart, Zap, Package, ShieldCheck, Tag } from 'lucide-react';
import { bookApi, cartApi, reviewApi } from '@/lib/api';
import { useCartStore } from '@/lib/store';
import { BOOK_IMAGE_FALLBACK, formatPrice, formatDate } from '@/lib/constants';
import ProductCard from '@/components/ProductCard';
import toast from 'react-hot-toast';

function useCountdown(target?: string) {
  const [time, setTime] = useState({ h: 0, m: 0, s: 0 });
  useEffect(() => {
    if (!target) return;
    const tick = () => {
      const diff = Math.max(0, (new Date(target).getTime() - Date.now()) / 1000);
      setTime({ h: Math.floor(diff / 3600), m: Math.floor((diff % 3600) / 60), s: Math.floor(diff % 60) });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [target]);
  return time;
}

interface Props { initialBook: any; initialBreadcrumb?: any[]; initialFlashSale: any; initialSimilar: any[]; }

export default function BookDetailClient({ initialBook, initialBreadcrumb = [], initialFlashSale, initialSimilar }: Props) {
  const router = useRouter();
  const { setCount } = useCartStore();
  const [book, setBook] = useState<any>(initialBook);
  const [flashSale, setFlashSale] = useState<any>(initialFlashSale);
  const [similar] = useState<any[]>(initialSimilar);
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const [activeImage, setActiveImage] = useState<string>(initialBook?.coverImageUrl || '');
  const [activeTab, setActiveTab] = useState('description');
  const [reviewData, setReviewData] = useState<any>({ reviews: [], canReview: false, hasReviewed: false });
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, content: '', images: [] as string[] });
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (book?._id) {
      bookApi.click(book._id).catch(() => {});
      fetchReviews(book._id);
    }
  }, [book?._id]);

  const fetchReviews = async (bookId: string) => {
    setLoadingReviews(true);
    try { const res = await reviewApi.list(bookId); setReviewData(res.data); }
    catch (e) { console.log('Error fetching reviews', e); }
    finally { setLoadingReviews(false); }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    Promise.all(files.map(file => new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    }))).then(base64s => setReviewForm(prev => ({ ...prev, images: [...prev.images, ...base64s] })));
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewForm.content.trim()) return toast.error('Vui lòng nhập nội dung đánh giá');
    setSubmittingReview(true);
    try {
      await reviewApi.create(book._id, reviewForm);
      toast.success('Gửi đánh giá thành công!');
      setShowReviewForm(false);
      fetchReviews(book._id);
      setBook((prev: any) => ({ ...prev, reviewCount: prev.reviewCount + 1, avgRating: ((prev.avgRating * prev.reviewCount) + reviewForm.rating) / (prev.reviewCount + 1) }));
    } catch (err: any) { toast.error(err?.response?.data?.message || 'Có lỗi xảy ra'); }
    finally { setSubmittingReview(false); }
  };

  const countdown = useCountdown(flashSale?.endTime);

  const handleAddToCart = async (buyNow = false) => {
    if (!book) return;
    setAddingToCart(true);
    try {
      const res = await cartApi.add(book._id, quantity);
      const items = res.data?.items || [];
      setCount(items.reduce((s: number, i: any) => s + i.quantity, 0));
      if (buyNow) { router.push('/cart'); } else { toast.success(`Đã thêm ${quantity} sản phẩm vào giỏ hàng`); }
    } catch (err: any) { toast.error(err?.response?.data?.message || 'Lỗi thêm vào giỏ hàng'); }
    finally { setAddingToCart(false); }
  };

  if (!book) return null;
  const currentPrice = flashSale ? flashSale.salePrice : (book.finalPrice || book.listPrice);

  return (
    <div className="container-main" style={{ paddingTop: 40, paddingBottom: 80 }}>
      {/* Breadcrumbs */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: 'var(--text-muted)', marginBottom: 24, flexWrap: 'wrap' }}>
        <Link href="/" style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}>Trang chủ</Link>
        <ChevronRight size={14} />
        
        {initialBreadcrumb.map((crumb: any) => (
          <span key={crumb._id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Link href={`/category/${crumb.slug}`} style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}>{crumb.name}</Link>
            <ChevronRight size={14} />
          </span>
        ))}

        <span style={{ color: 'var(--text-primary)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 300 }}>{book.title}</span>
      </div>

      <div style={{ display: 'flex', gap: 40, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        {/* Left: Image */}
        <div style={{ flex: '1 1 400px', maxWidth: 500, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ position: 'relative', borderRadius: 24, overflow: 'hidden', background: 'var(--bg-secondary)', aspectRatio: '3/4', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--border)' }}>
            {activeImage ? <img src={activeImage} alt={book.title} style={{ width: '100%', height: '100%', objectFit: 'contain' }} onError={e => { if (e.currentTarget.src !== BOOK_IMAGE_FALLBACK) e.currentTarget.src = BOOK_IMAGE_FALLBACK; }} /> : <div style={{ fontSize: 64 }}>📚</div>}
            <div style={{ position: 'absolute', top: 16, left: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {flashSale && <div style={{ background: 'var(--red)', color: 'white', padding: '4px 12px', borderRadius: 8, fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}><Zap size={14} fill="currentColor" /> Flash Sale</div>}
              {(!flashSale && book.discountPercent > 0) && <div style={{ background: 'var(--orange)', color: 'white', padding: '4px 12px', borderRadius: 8, fontSize: 13, fontWeight: 700 }}>-{book.discountPercent}%</div>}
            </div>
          </div>
          
          {/* Thumbnails */}
          {(() => {
            const allImages = [book.coverImageUrl, ...(book.images || [])].filter(Boolean);
            if (allImages.length <= 1) return null;
            return (
              <div style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 8, scrollbarWidth: 'thin' }}>
                {allImages.map((img, idx) => (
                  <div 
                    key={idx} 
                    onClick={() => setActiveImage(img)}
                    style={{ 
                      width: 80, height: 80, flexShrink: 0, borderRadius: 12, overflow: 'hidden', 
                      background: 'var(--bg-secondary)', border: `2px solid ${activeImage === img ? 'var(--accent)' : 'var(--border)'}`,
                      cursor: 'pointer', transition: 'border-color 0.2s'
                    }}
                  >
                    <img src={img} alt={`Thumbnail ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={e => { if (e.currentTarget.src !== BOOK_IMAGE_FALLBACK) e.currentTarget.src = BOOK_IMAGE_FALLBACK; }} />
                  </div>
                ))}
              </div>
            );
          })()}
        </div>

        {/* Right: Info */}
        <div style={{ flex: '2 1 500px' }}>
          <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 'clamp(24px, 3vw, 32px)', color: 'var(--text-primary)', marginBottom: 12, lineHeight: 1.3 }}>{book.title}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap', marginBottom: 24, paddingBottom: 24, borderBottom: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              {[1,2,3,4,5].map(star => <Star key={star} size={16} fill={star <= book.avgRating ? 'var(--gold)' : 'none'} color={star <= book.avgRating ? 'var(--gold)' : 'var(--border-hover)'} />)}
              <span style={{ fontSize: 14, color: 'var(--text-secondary)', marginLeft: 4 }}>({book.reviewCount} đánh giá)</span>
            </div>
            <div style={{ width: 1, height: 16, background: 'var(--border)' }} />
            <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>Tác giả: <strong style={{ color: 'var(--accent)' }}>{book.author}</strong></p>
            <div style={{ width: 1, height: 16, background: 'var(--border)' }} />
            <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>Đã bán: <strong>{book.soldQuantity}</strong></p>
            <div style={{ width: 1, height: 16, background: 'var(--border)' }} />
            <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>Tồn kho: <strong>{book.stockQuantity}</strong></p>
          </div>

          {/* Pricing */}
          <div style={{ background: flashSale ? 'linear-gradient(135deg, rgba(255,71,87,0.1) 0%, rgba(255,107,53,0.1) 100%)' : 'var(--bg-secondary)', borderRadius: 20, padding: 24, marginBottom: 32, border: flashSale ? '1px solid rgba(255,71,87,0.3)' : '1px solid transparent' }}>
            {flashSale && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                <Zap size={20} color="var(--red)" fill="var(--red)" />
                <span style={{ fontWeight: 800, color: 'var(--red)', fontSize: 15 }}>KẾT THÚC SAU</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {[countdown.h, countdown.m, countdown.s].map((v, i) => (<span key={i}><span style={{ background: 'var(--red)', color: 'white', padding: '4px 8px', borderRadius: 6, fontWeight: 700, fontSize: 13 }}>{String(v).padStart(2, '0')}</span>{i < 2 && <span style={{ color: 'var(--red)', fontWeight: 700 }}>:</span>}</span>))}
                </div>
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16 }}>
              <span style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 36, color: flashSale ? 'var(--red)' : 'var(--accent)', lineHeight: 1 }}>{formatPrice(currentPrice)}</span>
              {(book.discountPercent > 0 || flashSale) && <span style={{ fontSize: 16, color: 'var(--text-muted)', textDecoration: 'line-through', marginBottom: 4 }}>{formatPrice(book.listPrice)}</span>}
            </div>
            {flashSale && flashSale.quantityLimit && (
              <div style={{ marginTop: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6, fontWeight: 600 }}><span>Đã bán {flashSale.soldCount}</span><span>Còn {flashSale.quantityLimit - flashSale.soldCount}</span></div>
                <div style={{ height: 6, background: 'rgba(255,71,87,0.2)', borderRadius: 3, overflow: 'hidden' }}><div style={{ height: '100%', background: 'var(--red)', width: `${Math.min(100, (flashSale.soldCount / flashSale.quantityLimit) * 100)}%` }} /></div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16, marginBottom: 40, flexWrap: 'wrap' }}>
            <div>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8, fontWeight: 600 }}>Số lượng</p>
              <div style={{ display: 'flex', alignItems: 'center', background: 'var(--bg-secondary)', borderRadius: 12, padding: 4, border: '1px solid var(--border)' }}>
                <button onClick={() => setQuantity(Math.max(1, quantity - 1))} style={{ width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-primary)' }}><Minus size={16} /></button>
                <span style={{ width: 40, textAlign: 'center', fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>{quantity}</span>
                <button onClick={() => setQuantity(Math.min(book.stockQuantity, quantity + 1))} style={{ width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-primary)' }}><Plus size={16} /></button>
              </div>
            </div>
            <button onClick={() => handleAddToCart(false)} disabled={addingToCart || book.stockQuantity === 0} className="btn-outline" style={{ flex: 1, minWidth: 160, height: 46, fontSize: 15 }}><ShoppingCart size={18} style={{ marginRight: 8 }} /> Thêm vào giỏ</button>
            <button onClick={() => handleAddToCart(true)} disabled={addingToCart || book.stockQuantity === 0} className="btn-primary" style={{ flex: 1, minWidth: 160, height: 46, fontSize: 15, background: book.stockQuantity === 0 ? 'var(--bg-hover)' : '' }}>{book.stockQuantity === 0 ? 'Hết hàng' : 'Mua ngay'}</button>
          </div>

          {/* Features */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', padding: 16, background: 'var(--bg-secondary)', borderRadius: 16 }}><Package size={24} color="var(--accent)" /><div><p style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>Giao hàng nhanh</p><p style={{ fontSize: 12, color: 'var(--text-muted)' }}>Freeship đơn từ 200k</p></div></div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', padding: 16, background: 'var(--bg-secondary)', borderRadius: 16 }}><ShieldCheck size={24} color="var(--green)" /><div><p style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>Sách chính hãng</p><p style={{ fontSize: 12, color: 'var(--text-muted)' }}>Đổi trả 7 ngày miễn phí</p></div></div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ marginTop: 60 }}>
        <div style={{ display: 'flex', gap: 32, borderBottom: '1px solid var(--border)', marginBottom: 32 }}>
          {['description', 'details', 'reviews'].map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)} style={{ background: 'none', border: 'none', padding: '0 0 16px 0', fontSize: 16, fontWeight: 700, cursor: 'pointer', color: activeTab === tab ? 'var(--accent)' : 'var(--text-secondary)', borderBottom: activeTab === tab ? '3px solid var(--accent)' : '3px solid transparent', transition: 'all 0.2s', marginBottom: -2 }}>
              {tab === 'description' ? 'Mô tả sản phẩm' : tab === 'details' ? 'Chi tiết sách' : `Đánh giá (${book.reviewCount})`}
            </button>
          ))}
        </div>

        <div style={{ minHeight: 200 }}>
          {activeTab === 'description' && <div style={{ color: 'var(--text-secondary)', fontSize: 15, lineHeight: 1.8, maxWidth: 800 }} dangerouslySetInnerHTML={{ __html: book.description || 'Chưa có mô tả.' }} />}

          {activeTab === 'details' && (
            <div style={{ maxWidth: 600 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <tbody>
                  {[
                    ['Mã ISBN', book.isbn],
                    ['Tác giả', book.author],
                    ['Dịch giả', book.translator],
                    ['Nhà phát hành', book.publisher],
                    ['Nhà xuất bản', book.publishingHouse],
                    ['Ngày phát hành', book.releaseDate ? formatDate(book.releaseDate) : ''],
                    ['Số trang', book.pages ? `${book.pages} trang` : ''],
                    ['Kích thước', book.dimensions],
                    ['Trọng lượng', book.weightGrams ? `${book.weightGrams} g` : ''],
                    ['Hình thức bìa', book.coverType],
                  ].filter(r => r[1]).map((row, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '16px 0', color: 'var(--text-muted)', fontSize: 14, width: 180 }}>{row[0]}</td>
                      <td style={{ padding: '16px 0', color: 'var(--text-primary)', fontSize: 14, fontWeight: 500 }}>{row[1]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'reviews' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <h2 style={{ fontSize: 48, fontWeight: 800, color: 'var(--gold)', lineHeight: 1 }}>{book.avgRating?.toFixed(1) || 0}</h2>
                  <div>
                    <div style={{ display: 'flex', gap: 2 }}>{[1,2,3,4,5].map(s => <Star key={s} size={18} fill={s <= Math.round(book.avgRating) ? 'var(--gold)' : 'none'} color={s <= Math.round(book.avgRating) ? 'var(--gold)' : 'var(--border)'} />)}</div>
                    <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>{book.reviewCount} bài đánh giá</p>
                  </div>
                </div>
                {reviewData.canReview && !reviewData.hasReviewed && !showReviewForm && <button onClick={() => setShowReviewForm(true)} className="btn-primary" style={{ padding: '8px 16px', fontSize: 14 }}>Viết đánh giá</button>}
              </div>

              {showReviewForm && (
                <div className="card fade-in" style={{ padding: 24, marginBottom: 32, border: '1px solid var(--accent)' }}>
                  <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>Đánh giá sản phẩm này</h3>
                  <form onSubmit={handleSubmitReview} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div><p style={{ fontSize: 14, marginBottom: 8 }}>Chất lượng sản phẩm</p><div style={{ display: 'flex', gap: 8 }}>{[1,2,3,4,5].map(s => <Star key={s} size={28} style={{ cursor: 'pointer' }} onClick={() => setReviewForm({ ...reviewForm, rating: s })} fill={s <= reviewForm.rating ? 'var(--gold)' : 'none'} color={s <= reviewForm.rating ? 'var(--gold)' : 'var(--border-hover)'} />)}</div></div>
                    <div><textarea className="input" rows={4} value={reviewForm.content} onChange={e => setReviewForm({ ...reviewForm, content: e.target.value })} placeholder="Hãy chia sẻ cảm nhận của bạn về cuốn sách..." required /></div>
                    <div>
                      <label className="btn-outline" style={{ display: 'inline-flex', cursor: 'pointer', fontSize: 13, padding: '6px 12px' }}>+ Thêm hình ảnh<input type="file" multiple accept="image/*" style={{ display: 'none' }} onChange={handleImageChange} /></label>
                      {reviewForm.images.length > 0 && <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>{reviewForm.images.map((img, i) => (<div key={i} style={{ position: 'relative' }}><img src={img} alt="review" style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 8 }} /><button type="button" onClick={() => setReviewForm(prev => ({ ...prev, images: prev.images.filter((_, idx) => idx !== i) }))} style={{ position: 'absolute', top: -6, right: -6, background: 'var(--red)', color: 'white', border: 'none', borderRadius: '50%', width: 20, height: 20, fontSize: 10, cursor: 'pointer' }}>×</button></div>))}</div>}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 8 }}><button type="button" onClick={() => setShowReviewForm(false)} className="btn-outline">Hủy</button><button type="submit" disabled={submittingReview} className="btn-primary">{submittingReview ? 'Đang gửi...' : 'Gửi đánh giá'}</button></div>
                  </form>
                </div>
              )}

              {loadingReviews ? <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Đang tải đánh giá...</div>
              : reviewData.reviews.length === 0 ? <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)', background: 'var(--bg-secondary)', borderRadius: 12 }}>Chưa có đánh giá nào cho sản phẩm này.</div>
              : <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                  {reviewData.reviews.map((rv: any) => (
                    <div key={rv._id} style={{ paddingBottom: 24, borderBottom: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                        <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: 'var(--text-secondary)' }}>{rv.userId?.fullName?.charAt(0).toUpperCase() || 'U'}</div>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}><p style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{rv.userId?.fullName || 'Khách hàng'}</p><span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{formatDate(rv.createdAt)}</span></div>
                          <div style={{ display: 'flex', gap: 2, margin: '4px 0 8px 0' }}>{[1,2,3,4,5].map(s => <Star key={s} size={12} fill={s <= rv.rating ? 'var(--gold)' : 'none'} color={s <= rv.rating ? 'var(--gold)' : 'var(--border)'} />)}</div>
                          {rv.isVerifiedPurchase && <p style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--green)', fontWeight: 600, background: 'rgba(46,213,115,0.1)', padding: '2px 8px', borderRadius: 12, marginBottom: 8 }}><ShieldCheck size={12} /> Đã mua hàng</p>}
                          <p style={{ fontSize: 14, color: 'var(--text-primary)', lineHeight: 1.6 }}>{rv.content}</p>
                          {rv.images?.length > 0 && <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>{rv.images.map((img: string, i: number) => <img key={i} src={img} alt="review" style={{ width: 100, height: 100, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)' }} />)}</div>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>}
            </div>
          )}
        </div>
      </div>

      {/* Similar Books */}
      {similar.length > 0 && (
        <div style={{ marginTop: 80 }}>
          <div className="section-header"><div style={{ width: 4, height: 24, borderRadius: 2, background: 'var(--accent)' }} /><h2 className="section-title">Sản phẩm tương tự</h2></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 16 }}>{similar.map(b => <ProductCard key={b._id} book={b} />)}</div>
        </div>
      )}
    </div>
  );
}
