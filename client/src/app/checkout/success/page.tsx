'use client';
import { Suspense } from 'react';
import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, Copy, ArrowRight, Package } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/lib/store';

function CheckoutSuccessContent() {
  const searchParams = useSearchParams();
  const orderCode = searchParams.get('orderCode');
  const router = useRouter();
  const { isLoggedIn } = useAuthStore();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!orderCode) {
      router.push('/');
    }
  }, [orderCode, router]);

  if (!orderCode) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(orderCode);
    setCopied(true);
    toast.success('Đã sao chép mã đơn hàng');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 24px' }}>
      <div className="card" style={{ maxWidth: 500, width: '100%', padding: '40px 32px', textAlign: 'center' }}>
        <div style={{
          width: 80, height: 80, borderRadius: '50%', background: 'rgba(76, 175, 80, 0.1)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px'
        }}>
          <CheckCircle2 size={40} color="var(--green)" />
        </div>

        <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 28, marginBottom: 8, color: 'var(--text-primary)' }}>
          Đặt hàng thành công!
        </h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 32, lineHeight: 1.6 }}>
          Cảm ơn bạn đã mua sắm tại BookStore. Đơn hàng của bạn đang được chúng tôi xử lý và sẽ sớm được giao đến bạn.
        </p>

        <div style={{ background: 'var(--bg-secondary)', borderRadius: 16, padding: 24, marginBottom: 32 }}>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8, fontWeight: 600 }}>MÃ ĐƠN HÀNG CỦA BẠN</p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
            <span style={{ fontFamily: 'monospace', fontSize: 24, fontWeight: 800, color: 'var(--accent)', letterSpacing: 2 }}>
              {orderCode}
            </span>
            <button
              onClick={handleCopy}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: copied ? 'var(--green)' : 'var(--text-muted)' }}>
              {copied ? <CheckCircle2 size={20} /> : <Copy size={20} />}
            </button>
          </div>
          <p style={{ fontSize: 12, color: 'var(--orange)', marginTop: 12, fontStyle: 'italic' }}>
            * Vui lòng lưu lại mã này để tra cứu trạng thái đơn hàng nếu bạn chưa có tài khoản.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {isLoggedIn ? (
            <Link href="/account/orders" className="btn-primary" style={{ height: 48, justifyContent: 'center' }}>
              <Package size={18} style={{ marginRight: 8 }} /> Theo dõi đơn hàng
            </Link>
          ) : (
            <Link href="/track-order" className="btn-primary" style={{ height: 48, justifyContent: 'center' }}>
              <Package size={18} style={{ marginRight: 8 }} /> Tra cứu đơn hàng
            </Link>
          )}

          <Link href="/" className="btn-outline" style={{ height: 48, justifyContent: 'center' }}>
            Tiếp tục mua sắm <ArrowRight size={18} style={{ marginLeft: 8 }} />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<div className="container-main" style={{ padding: 40, textAlign: 'center' }}>Đang tải...</div>}>
      <CheckoutSuccessContent />
    </Suspense>
  );
}
