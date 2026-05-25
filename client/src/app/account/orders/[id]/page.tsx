'use client';
import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Package, MapPin, Clock, CheckCircle, XCircle, Truck, ArrowLeft, RefreshCw } from 'lucide-react';
import { orderApi } from '@/lib/api';
import { ORDER_STATUS_LABELS, ORDER_STATUS_COLORS, formatPrice, formatDate } from '@/lib/constants';
import toast from 'react-hot-toast';
import Link from 'next/link';

export default function OrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [order, setOrder] = useState<any>(null);
  const [returnRequest, setReturnRequest] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returnForm, setReturnForm] = useState({ reasonType: 'damaged', reasonDetail: '' });

  useEffect(() => {
    fetchDetail();
  }, [id]);

  const fetchDetail = async () => {
    try {
      const { data } = await orderApi.detail(id);
      setOrder(data.order);
      setReturnRequest(data.returnRequest);
    } catch (error) {
      toast.error('Không thể tải chi tiết đơn hàng');
      router.push('/account/orders');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!confirm('Bạn có chắc chắn muốn hủy đơn hàng này?')) return;
    setActionLoading(true);
    try {
      await orderApi.cancel(id);
      toast.success('Hủy đơn hàng thành công');
      fetchDetail();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Lỗi khi hủy đơn hàng');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSubmitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      await orderApi.createReturn(id, returnForm);
      toast.success('Gửi yêu cầu trả hàng thành công');
      setShowReturnModal(false);
      fetchDetail();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Lỗi khi yêu cầu trả hàng');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <div>Đang tải...</div>;
  if (!order) return null;

  const statusIcon: Record<string, React.ReactNode> = {
    pending: <Clock size={20} />,
    prepare_to_deliver: <Package size={20} />,
    delivering: <Truck size={20} />,
    successful_delivery: <CheckCircle size={20} />,
    unsuccessful_delivery: <XCircle size={20} />,
    canceled: <XCircle size={20} />,
    returned: <RefreshCw size={20} />,
  };

  const canCancel = ['pending', 'prepare_to_deliver', 'delivering'].includes(order.status);
  const daysSinceUpdate = (Date.now() - new Date(order.updatedAt).getTime()) / (1000 * 60 * 60 * 24);
  const canReturn = order.status === 'successful_delivery' && daysSinceUpdate <= 7 && !returnRequest;

  return (
    <div style={{ paddingBottom: 40 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        <Link href="/account/orders" style={{ color: 'var(--text-secondary)' }}><ArrowLeft size={20} /></Link>
        <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24 }}>Chi tiết đơn hàng</h1>
      </div>

      <div className="card" style={{ padding: 28, marginBottom: 16 }}>
        {/* Order Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 24 }}>
          <div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>Mã đơn hàng</p>
            <p style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 22, color: 'var(--text-primary)' }}>#{order.orderCode}</p>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>Đặt ngày {formatDate(order.createdAt)}</p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 12 }}>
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

            {canCancel && (
              <button onClick={handleCancel} disabled={actionLoading} className="btn-outline" style={{ borderColor: 'var(--red)', color: 'var(--red)', padding: '6px 12px', fontSize: 13 }}>
                Hủy đơn hàng
              </button>
            )}
            {canReturn && (
              <button onClick={() => setShowReturnModal(true)} disabled={actionLoading} className="btn-outline" style={{ borderColor: 'var(--orange)', color: 'var(--orange)', padding: '6px 12px', fontSize: 13 }}>
                Yêu cầu trả hàng
              </button>
            )}
            {returnRequest && (
              <span style={{ fontSize: 13, color: 'var(--orange)', fontWeight: 600 }}>
                Trạng thái trả hàng: {returnRequest.status === 'pending' ? 'Đang chờ xử lý' : returnRequest.status === 'approved' ? 'Đã chấp nhận' : 'Bị từ chối'}
              </span>
            )}
          </div>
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
              <div style={{ display: 'flex', gap: 12, flex: 1 }}>
                <img src={item.bookCoverUrl} alt={item.bookTitle} style={{ width: 50, height: 70, objectFit: 'cover', borderRadius: 6 }} />
                <div>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 14 }}>{item.bookTitle}</p>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>x{item.quantity} × {formatPrice(item.finalPrice)}</p>
                </div>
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
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginTop: 8 }}>
            <span style={{ color: 'var(--text-muted)' }}>Phương thức thanh toán</span>
            <span style={{ fontWeight: 600 }}>{order.paymentMethod.toUpperCase()} - {order.paymentStatus === 'paid' ? 'Đã thanh toán' : 'Chưa thanh toán'}</span>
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

      {/* Return Modal */}
      {showReturnModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="card fade-in" style={{ width: '100%', maxWidth: 500, padding: 32 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>Yêu cầu trả hàng</h2>
            <form onSubmit={handleSubmitReturn} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label className="label">Lý do trả hàng</label>
                <select className="input" value={returnForm.reasonType} onChange={e => setReturnForm({ ...returnForm, reasonType: e.target.value })}>
                  <option value="defective">Hàng bị hư hỏng/lỗi</option>
                  <option value="wrong_item">Giao sai sản phẩm</option>
                  <option value="missing_item">Thiếu sản phẩm</option>
                  <option value="other">Lý do khác</option>
                </select>
              </div>
              <div>
                <label className="label">Mô tả chi tiết</label>
                <textarea className="input" rows={4} value={returnForm.reasonDetail} onChange={e => setReturnForm({ ...returnForm, reasonDetail: e.target.value })} required placeholder="Mô tả cụ thể vấn đề bạn gặp phải..." />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
                <button type="button" onClick={() => setShowReturnModal(false)} className="btn-outline" style={{ background: 'none' }}>Hủy</button>
                <button type="submit" disabled={actionLoading} className="btn-primary" style={{ background: 'var(--orange)', color: 'white', borderColor: 'var(--orange)' }}>
                  Gửi yêu cầu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
