'use client';
import { useState } from 'react';
import { Search, Package, MapPin, Clock, CheckCircle, XCircle, Truck } from 'lucide-react';
import { orderApi } from '@/lib/api';
import { ORDER_STATUS_LABELS, ORDER_STATUS_COLORS, formatPrice, formatDate } from '@/lib/constants';
import toast from 'react-hot-toast';

export default function TrackOrderPage() {
  const [form, setForm] = useState({ orderCode: '', recipientPhone: '' });
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSearched(true);
    try {
      const { data } = await orderApi.track(form.orderCode.toUpperCase(), form.recipientPhone);
      setOrder(data);
    } catch (err: any) {
      setOrder(null);
      toast.error(err?.response?.data?.message || 'Không tìm thấy đơn hàng');
    } finally {
      setLoading(false);
    }
  };

  const statusIcon: Record<string, React.ReactNode> = {
    pending: <Clock size={20} />,
    prepare_to_deliver: <Package size={20} />,
    delivering: <Truck size={20} />,
    successful_delivery: <CheckCircle size={20} />,
    unsuccessful_delivery: <XCircle size={20} />,
    canceled: <XCircle size={20} />,
    returned: <Package size={20} />,
  };

  return (
    <div style={{ minHeight: '90vh', padding: '60px 24px' }}>
      <div style={{ maxWidth: 700, margin: '0 auto' }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 64, height: 64, borderRadius: 20, background: 'linear-gradient(135deg, var(--accent), #e040fb)', marginBottom: 20 }}>
            <Package size={30} color="white" />
          </div>
          <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 32, color: 'var(--text-primary)', marginBottom: 12 }}>
            Tra cứu đơn hàng
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 16 }}>
            Nhập mã đơn hàng và số điện thoại để kiểm tra trạng thái đơn của bạn
          </p>
        </div>

        {/* Search Form */}
        <div className="card" style={{ padding: 32, marginBottom: 32 }}>
          <form onSubmit={handleSearch} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div>
              <label className="label">Mã đơn hàng</label>
              <input className="input" placeholder="VD: DH20250428001" value={form.orderCode}
                onChange={e => setForm({ ...form, orderCode: e.target.value })} required />
            </div>
            <div>
              <label className="label">Số điện thoại người nhận</label>
              <input className="input" type="tel" placeholder="0912345678" value={form.recipientPhone}
                onChange={e => setForm({ ...form, recipientPhone: e.target.value })} required />
            </div>
            <button type="submit" disabled={loading} className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
              <Search size={18} />
              {loading ? 'Đang tra cứu...' : 'Tra cứu đơn hàng'}
            </button>
          </form>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 16, textAlign: 'center' }}>
            🔒 Giới hạn 5 lần tra cứu / 15 phút để bảo mật thông tin
          </p>
        </div>

        {/* Result */}
        {searched && !loading && !order && (
          <div className="card" style={{ padding: 40, textAlign: 'center' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>📦</div>
            <p style={{ fontWeight: 700, fontSize: 18, color: 'var(--text-primary)', marginBottom: 8 }}>Không tìm thấy đơn hàng</p>
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Vui lòng kiểm tra lại mã đơn hàng và số điện thoại</p>
          </div>
        )}

        {order && (
          <div className="fade-in">
            <div className="card" style={{ padding: 28, marginBottom: 16 }}>
              {/* Order Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 24 }}>
                <div>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>Mã đơn hàng</p>
                  <p style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 22, color: 'var(--text-primary)' }}>#{order.orderCode}</p>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>Đặt ngày {formatDate(order.createdAt)}</p>
                </div>
                <span className="badge" style={{ ...Object.fromEntries(Object.entries(ORDER_STATUS_COLORS[order.status] || 'bg-gray-500/20 text-gray-400').filter(() => false)), fontSize: 14, padding: '8px 16px' }}
                // workaround for dynamic className
                >
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                    background: order.status === 'successful_delivery' ? 'rgba(46,213,115,0.15)' :
                      order.status === 'delivering' ? 'rgba(99,102,241,0.15)' :
                        order.status === 'canceled' ? 'rgba(255,71,87,0.15)' :
                          'rgba(255,255,255,0.08)',
                    color: order.status === 'successful_delivery' ? '#2ed573' :
                      order.status === 'delivering' ? '#818cf8' :
                        order.status === 'canceled' ? '#ff4757' :
                          'var(--text-secondary)',
                    padding: '8px 16px', borderRadius: 20, fontWeight: 700, fontSize: 14,
                  }}>
                    {statusIcon[order.status]}
                    {ORDER_STATUS_LABELS[order.status]}
                  </span>
                </span>
              </div>

              {/* Recipient */}
              <div style={{ display: 'flex', gap: 8, marginBottom: 20, padding: 16, background: 'var(--bg-secondary)', borderRadius: 12 }}>
                <MapPin size={16} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 2 }} />
                <div>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 2 }}>{order.recipientName} · {order.recipientPhone}</p>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{order.recipientAddress}</p>
                </div>
              </div>

              {/* Items */}
              <div style={{ marginBottom: 20 }}>
                <p style={{ fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 12, fontSize: 13 }}>SẢN PHẨM</p>
                {order.items?.map((item: any, i: number) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 14 }}>{item.bookTitle}</p>
                      <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>x{item.quantity} × {formatPrice(item.finalPrice)}</p>
                    </div>
                    <p style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{formatPrice(item.lineTotal)}</p>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div style={{ padding: 16, background: 'var(--bg-secondary)', borderRadius: 12 }}>
                {[
                  { label: 'Tạm tính', value: order.subtotal },
                  order.productDiscount > 0 && { label: 'Giảm voucher', value: -order.productDiscount },
                  order.membershipDiscount > 0 && { label: 'Chiết khấu hội viên', value: -order.membershipDiscount },
                  { label: 'Phí vận chuyển', value: order.shippingFee },
                  order.shippingDiscount > 0 && { label: 'Giảm ship', value: -order.shippingDiscount },
                ].filter(Boolean).map((row: any, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: 14 }}>
                    <span style={{ color: 'var(--text-muted)' }}>{row.label}</span>
                    <span style={{ color: row.value < 0 ? 'var(--green)' : 'var(--text-secondary)', fontWeight: 500 }}>
                      {row.value < 0 ? '-' : ''}{formatPrice(Math.abs(row.value))}
                    </span>
                  </div>
                ))}
                <div style={{ height: 1, background: 'var(--border)', margin: '10px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 18 }}>
                  <span style={{ color: 'var(--text-primary)' }}>Tổng cộng</span>
                  <span style={{ color: 'var(--accent)' }}>{formatPrice(order.totalAmount)}</span>
                </div>
              </div>
            </div>

            {/* Status History */}
            {order.statusHistory?.length > 0 && (
              <div className="card" style={{ padding: 28 }}>
                <p style={{ fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 20, fontSize: 13 }}>LỊCH SỬ TRẠNG THÁI</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                  {[...order.statusHistory].reverse().map((h: any, i: number) => (
                    <div key={i} style={{ display: 'flex', gap: 14, paddingBottom: 20, position: 'relative' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <div style={{ width: 10, height: 10, borderRadius: '50%', background: i === 0 ? 'var(--accent)' : 'var(--border-hover)', flexShrink: 0 }} />
                        {i < order.statusHistory.length - 1 && <div style={{ width: 2, flex: 1, background: 'var(--border)', margin: '4px 0' }} />}
                      </div>
                      <div>
                        <p style={{ fontWeight: 600, color: i === 0 ? 'var(--text-primary)' : 'var(--text-muted)', fontSize: 14 }}>
                          {ORDER_STATUS_LABELS[h.toStatus] || h.toStatus}
                        </p>
                        {h.note && <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>{h.note}</p>}
                        <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{formatDate(h.changedAt)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
