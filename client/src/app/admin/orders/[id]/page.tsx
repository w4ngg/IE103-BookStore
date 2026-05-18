'use client';
import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import api from '@/lib/api';
import { formatPrice } from '@/lib/constants';
import toast from 'react-hot-toast';
import { 
  ArrowLeft, Calendar, MapPin, Phone, Mail, User, 
  CreditCard, FileText, History, Shield, Info, CheckCircle2,
  AlertTriangle, RotateCcw
} from 'lucide-react';

const STATUS_COLOR: Record<string, string> = {
  pending: '#f59e0b', prepare_to_deliver: '#3b82f6', delivering: '#6366f1',
  successful_delivery: '#10b981', unsuccessful_delivery: '#f97316', canceled: '#ef4444', returned: '#6b7280',
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'Chờ xác nhận', prepare_to_deliver: 'Chuẩn bị', delivering: 'Đang giao',
  successful_delivery: 'Đã giao', unsuccessful_delivery: 'Giao thất bại', canceled: 'Đã hủy', returned: 'Trả hàng',
};

const STATUS_KEYS = Object.keys(STATUS_LABEL);

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  pending: ['pending', 'prepare_to_deliver', 'canceled'],
  prepare_to_deliver: ['prepare_to_deliver', 'delivering', 'canceled'],
  delivering: ['delivering', 'successful_delivery', 'unsuccessful_delivery'],
  successful_delivery: ['successful_delivery'],
  unsuccessful_delivery: ['unsuccessful_delivery'],
  canceled: ['canceled'],
  returned: ['returned'],
};

const MEMBERSHIP_TIER_LABEL: Record<string, string> = {
  bronze: 'Đồng 🥉',
  silver: 'Bạc 🥈',
  gold: 'Vàng 🥇',
  platinum: 'Bạch Kim 💎',
};

export default function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const { id } = use(params);

  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const fetchOrderDetail = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get(`/admin/orders/${id}`);
      setOrder(data);
    } catch (err: any) {
      console.error(err);
      setError(err?.response?.data?.message || 'Không thể tải thông tin đơn hàng');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrderDetail();
  }, [id]);

  const handleUpdateStatus = async (status: string) => {
    if (status === order.status) return;

    const note = prompt(`Ghi chú cho sự thay đổi trạng thái sang "${STATUS_LABEL[status]}" (tùy chọn):`);
    if (note === null) return;

    setUpdating(true);
    try {
      await api.patch(`/admin/orders/${id}/status`, { status, note: note || '' });
      toast.success(`Cập nhật trạng thái sang "${STATUS_LABEL[status]}" thành công`);
      await fetchOrderDetail();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Cập nhật trạng thái thất bại');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: '20px 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 24 }}>
          <div className="skeleton" style={{ width: 100, height: 32, borderRadius: 8 }} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
          <div className="skeleton" style={{ height: 400, borderRadius: 16 }} />
          <div className="skeleton" style={{ height: 400, borderRadius: 16 }} />
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px' }}>
        <AlertTriangle size={48} color="var(--red)" style={{ marginBottom: 16 }} />
        <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)' }}>Đã xảy ra lỗi</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>{error || 'Không tìm thấy đơn hàng'}</p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
          <button onClick={() => router.push('/admin/orders')} className="btn-outline">
            <ArrowLeft size={16} /> Quay lại danh sách
          </button>
          <button onClick={fetchOrderDetail} className="btn-primary">
            <RotateCcw size={16} /> Thử lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      {/* Header & Back Action */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16, marginBottom: 28 }}>
        <div>
          <Link href="/admin/orders" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--text-secondary)', textDecoration: 'none', fontSize: 14, fontWeight: 600, marginBottom: 12 }} className="hover:text-[var(--accent)]">
            <ArrowLeft size={16} /> Quay lại danh sách đơn hàng
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 26, color: 'var(--text-primary)', margin: 0 }}>
              Đơn hàng #{order.orderCode}
            </h1>
            <span style={{ 
              background: `${STATUS_COLOR[order.status]}20`, 
              color: STATUS_COLOR[order.status], 
              border: `1px solid ${STATUS_COLOR[order.status]}40`, 
              borderRadius: 20, 
              padding: '6px 14px', 
              fontSize: 13, 
              fontWeight: 700 
            }}>
              {STATUS_LABEL[order.status]}
            </span>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Calendar size={14} /> Ngày đặt: {new Date(order.createdAt).toLocaleString('vi-VN')}
          </p>
        </div>

        {/* Status transition controls */}
        {order.status !== 'canceled' && order.status !== 'returned' && (
          <div className="card" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 10, background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
            <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
              Cập nhật nhanh trạng thái
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {ALLOWED_TRANSITIONS[order.status]?.filter(s => s !== order.status).map(nextState => (
                <button
                  key={nextState}
                  disabled={updating}
                  onClick={() => handleUpdateStatus(nextState)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 700,
                    border: '1px solid',
                    cursor: 'pointer',
                    background: STATUS_COLOR[nextState],
                    borderColor: STATUS_COLOR[nextState],
                    color: 'white',
                    opacity: updating ? 0.6 : 1,
                    transition: 'all 0.2s'
                  }}
                  className="hover:scale-105"
                >
                  {STATUS_LABEL[nextState]}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 8fr) minmax(0, 4fr)', gap: 28 }}>
        
        {/* LEFT COLUMN: Products & Payment breakdown */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          
          {/* Order Items */}
          <div className="card" style={{ padding: 24 }}>
            <h3 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
              <FileText size={18} color="var(--accent)" />
              Sản phẩm trong đơn ({order.items.length})
            </h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {order.items.map((item: any) => (
                <div key={item._id} style={{ display: 'flex', gap: 16, paddingBottom: 16, borderBottom: '1px solid var(--border)' }}>
                  <div style={{ width: 64, height: 96, borderRadius: 6, overflow: 'hidden', background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    {item.bookCoverUrl ? (
                      <img src={item.bookCoverUrl} alt={item.bookTitle} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <span style={{ fontSize: 24 }}>📚</span>
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h4 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 6px 0', lineHeight: 1.4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.bookTitle}
                    </h4>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{formatPrice(item.finalPrice)}</span>
                      {item.discountPercent > 0 && (
                        <>
                          <span style={{ color: 'var(--text-muted)', textDecoration: 'line-through' }}>{formatPrice(item.listPrice)}</span>
                          <span className="badge badge-flash" style={{ fontSize: 11, padding: '2px 6px' }}>-{item.discountPercent}%</span>
                        </>
                      )}
                      <span style={{ color: 'var(--text-muted)' }}>x {item.quantity}</span>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', fontWeight: 700, color: 'var(--text-primary)', fontSize: 15, alignSelf: 'center' }}>
                    {formatPrice(item.lineTotal || (item.finalPrice * item.quantity))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Pricing & Financial Breakdown */}
          <div className="card" style={{ padding: 24 }}>
            <h3 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
              <CreditCard size={18} color="var(--accent)" />
              Thanh toán & Hóa đơn
            </h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--text-secondary)' }}>
                <span>Tạm tính (giá bán lẻ)</span>
                <span>{formatPrice(order.subtotal)}</span>
              </div>
              
              {order.productDiscount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--red)', fontWeight: 500 }}>
                  <span>Giảm giá sản phẩm (Voucher/Flashsale)</span>
                  <span>-{formatPrice(order.productDiscount)}</span>
                </div>
              )}

              {order.membershipDiscount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--orange)', fontWeight: 500 }}>
                  <span>Chiết khấu thành viên</span>
                  <span>-{formatPrice(order.membershipDiscount)}</span>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--text-secondary)' }}>
                <span>Phí vận chuyển</span>
                <span>{formatPrice(order.shippingFee)}</span>
              </div>

              {order.shippingDiscount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--green)', fontWeight: 500 }}>
                  <span>Giảm giá vận chuyển (Voucher)</span>
                  <span>-{formatPrice(order.shippingDiscount)}</span>
                </div>
              )}

              {(order.walletBonusUsed > 0 || order.walletPrincipalUsed > 0) && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--accent)', fontWeight: 500 }}>
                  <span>Khấu trừ Ví tiêu dùng</span>
                  <span>-{formatPrice(order.walletBonusUsed + order.walletPrincipalUsed)}</span>
                </div>
              )}

              <div style={{ height: 1, background: 'var(--border)', margin: '8px 0' }} />

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>Tổng cộng thanh toán</span>
                <span style={{ fontSize: 22, fontWeight: 800, color: 'var(--accent)' }}>{formatPrice(order.totalAmount)}</span>
              </div>

              <div style={{ height: 1, background: 'var(--border)', margin: '8px 0' }} />

              {/* Payment Details info */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, background: 'var(--bg-secondary)', padding: 16, borderRadius: 10, marginTop: 8 }}>
                <div>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>Phương thức thanh toán</p>
                  <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                    {order.paymentMethod === 'cod' ? '💵 Thanh toán khi nhận hàng (COD)' : order.paymentMethod === 'vnpay' ? '💳 Ví điện tử VNPAY' : '👛 Số dư Ví nội bộ'}
                  </p>
                </div>
                <div>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>Trạng thái thanh toán</p>
                  <span style={{ 
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 13, 
                    fontWeight: 700, 
                    color: order.paymentStatus === 'paid' ? 'var(--green)' : order.paymentStatus === 'refunded' ? 'var(--blue)' : 'var(--text-muted)'
                  }}>
                    {order.paymentStatus === 'paid' ? (
                      <><CheckCircle2 size={14} /> Đã thanh toán</>
                    ) : order.paymentStatus === 'refunded' ? (
                      'Đã hoàn tiền'
                    ) : (
                      'Chờ thanh toán / Chưa thanh toán'
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Recipient, Account & Timeline */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          
          {/* Customer / Account Info */}
          <div className="card" style={{ padding: 24 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <User size={18} color="var(--accent)" />
              Thông tin tài khoản đặt
            </h3>
            
            {order.userId ? (
              <div>
                <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 4px 0' }}>
                  {order.userId.fullName}
                </p>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
                  📞 {order.userId.phone}
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--bg-secondary)', padding: '6px 12px', borderRadius: 8 }}>
                  <Shield size={14} color="var(--accent)" />
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    Hạng: {MEMBERSHIP_TIER_LABEL[order.userId.membershipTier] || 'Bình thường'}
                  </span>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 14 }}>
                <Info size={16} />
                <span>Khách vãng lai (Mua nhanh không cần tài khoản)</span>
              </div>
            )}
          </div>

          {/* Delivery Recipient Info */}
          <div className="card" style={{ padding: 24 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 18, display: 'flex', alignItems: 'center', gap: 8 }}>
              <MapPin size={18} color="var(--accent)" />
              Thông tin nhận hàng
            </h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 2 }}>Người nhận</p>
                <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>{order.recipientName}</p>
              </div>

              <div>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 2 }}>Số điện thoại</p>
                <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Phone size={14} color="var(--text-muted)" /> {order.recipientPhone}
                </p>
              </div>

              {order.recipientEmail && (
                <div>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 2 }}>Email liên hệ</p>
                  <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Mail size={14} color="var(--text-muted)" /> {order.recipientEmail}
                  </p>
                </div>
              )}

              <div>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 2 }}>Địa chỉ nhận hàng</p>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
                  {order.recipientAddress}
                </p>
              </div>

              {order.customerNote && (
                <div style={{ background: '#f59e0b15', borderLeft: '3px solid #f59e0b', padding: '10px 14px', borderRadius: 4, marginTop: 4 }}>
                  <p style={{ fontSize: 11, color: '#d97706', fontWeight: 700, margin: '0 0 2px 0', textTransform: 'uppercase' }}>Ghi chú từ khách</p>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0, fontStyle: 'italic' }}>"{order.customerNote}"</p>
                </div>
              )}
            </div>
          </div>

          {/* Timeline / History */}
          <div className="card" style={{ padding: 24 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
              <History size={18} color="var(--accent)" />
              Lịch sử đơn hàng
            </h3>

            {order.statusHistory && order.statusHistory.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20, position: 'relative', paddingLeft: 16 }}>
                {/* Vertical line connector */}
                <div style={{ position: 'absolute', left: 4, top: 8, bottom: 8, width: 2, background: 'var(--border)' }} />
                
                {order.statusHistory.map((history: any, index: number) => (
                  <div key={history._id} style={{ position: 'relative' }}>
                    {/* Bullet marker */}
                    <div style={{ 
                      position: 'absolute', 
                      left: -16, 
                      top: 4, 
                      width: 10, 
                      height: 10, 
                      borderRadius: '50%', 
                      background: index === order.statusHistory.length - 1 ? STATUS_COLOR[history.toStatus] : 'var(--text-muted)',
                      border: '2px solid var(--bg-card)',
                      boxShadow: index === order.statusHistory.length - 1 ? `0 0 0 3px ${STATUS_COLOR[history.toStatus]}33` : 'none'
                    }} />
                    
                    <div>
                      <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 2px 0' }}>
                        {STATUS_LABEL[history.toStatus]}
                      </p>
                      {history.fromStatus && (
                        <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: '0 0 4px 0' }}>
                          Từ: {STATUS_LABEL[history.fromStatus]}
                        </p>
                      )}
                      {history.note && (
                        <p style={{ fontSize: 12, color: 'var(--text-secondary)', background: 'var(--bg-secondary)', padding: '6px 10px', borderRadius: 6, margin: '4px 0' }}>
                          "{history.note}"
                        </p>
                      )}
                      <p style={{ fontSize: 10, color: 'var(--text-muted)', margin: 0 }}>
                        {new Date(history.changedAt).toLocaleString('vi-VN')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Không có lịch sử trạng thái</div>
            )}
          </div>

        </div>

      </div>
    </div>
  );
}
