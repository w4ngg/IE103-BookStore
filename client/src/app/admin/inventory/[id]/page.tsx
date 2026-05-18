'use client';
import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { adminInventoryApi } from '@/lib/api';
import { formatPrice } from '@/lib/constants';
import { useAuthStore } from '@/lib/store';
import { CheckCircle, XCircle, ArrowLeft, Package } from 'lucide-react';
import toast from 'react-hot-toast';
import Link from 'next/link';

export default function InventoryReceiptDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const { id } = use(params);
  const { user } = useAuthStore();

  const [receipt, setReceipt] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    adminInventoryApi.detail(id)
      .then(res => setReceipt(res.data))
      .catch(() => {
        toast.error('Không tìm thấy phiếu');
        router.push('/admin/inventory');
      })
      .finally(() => setLoading(false));
  }, [id, router]);

  const handleApprove = async () => {
    if (!confirm('Xác nhận DUYỆT phiếu này? Hệ thống sẽ cập nhật tồn kho và tính lại giá vốn.')) return;
    setProcessing(true);
    try {
      await adminInventoryApi.approve(id);
      toast.success('Duyệt phiếu thành công!');
      router.push('/admin/inventory');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Lỗi khi duyệt');
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!confirm('Bạn có chắc chắn muốn TỪ CHỐI phiếu nhập kho này?')) return;
    setProcessing(true);
    try {
      await adminInventoryApi.reject(id);
      toast.success('Đã từ chối phiếu!');
      router.push('/admin/inventory');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Lỗi khi từ chối');
    } finally {
      setProcessing(false);
    }
  };

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>Đang tải...</div>;
  if (!receipt) return null;

  const getStatusBadge = (st: string) => {
    switch (st) {
      case 'approved': return <span style={{ padding: '6px 14px', borderRadius: 20, fontSize: 13, fontWeight: 700, background: 'rgba(16,185,129,0.15)', color: '#10b981' }}>Đã duyệt</span>;
      case 'rejected': return <span style={{ padding: '6px 14px', borderRadius: 20, fontSize: 13, fontWeight: 700, background: 'rgba(239,68,68,0.15)', color: '#ef4444' }}>Đã hủy</span>;
      default: return <span style={{ padding: '6px 14px', borderRadius: 20, fontSize: 13, fontWeight: 700, background: 'rgba(245,158,11,0.15)', color: '#f59e0b' }}>Chờ duyệt</span>;
    }
  };

  const isSuperAdmin = user?.role === 'super_admin';
  const canApprove = isSuperAdmin && receipt.status === 'pending';

  return (
    <div>
      <Link href="/admin/inventory" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', marginBottom: 20, textDecoration: 'none', fontSize: 14, fontWeight: 600 }}>
        <ArrowLeft size={16} /> Quay lại danh sách
      </Link>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--text-primary)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 12 }}>
            <Package size={28} style={{ color: 'var(--accent)' }} />
            Chi tiết Phiếu Nhập Kho {receipt.code}
          </h1>
          <div style={{ display: 'flex', gap: 16, color: 'var(--text-muted)', fontSize: 14 }}>
            <span>Ngày lập: <b>{new Date(receipt.createdAt).toLocaleString('vi-VN')}</b></span>
            <span>Trạng thái: {getStatusBadge(receipt.status)}</span>
          </div>
        </div>

        {canApprove && (
          <div style={{ display: 'flex', gap: 12 }}>
            <button onClick={handleReject} disabled={processing} className="btn-outline" style={{ borderColor: 'var(--red)', color: 'var(--red)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <XCircle size={18} /> Từ chối
            </button>
            <button onClick={handleApprove} disabled={processing} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#10b981', borderColor: '#10b981' }}>
              <CheckCircle size={18} /> Duyệt & Cập nhật tồn kho
            </button>
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 24 }}>
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, padding: 20, borderBottom: '1px solid var(--border)' }}>Danh sách sản phẩm</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)', fontSize: 12, color: 'var(--text-muted)' }}>
                <th style={{ textAlign: 'left', padding: '12px 20px' }}>Sản phẩm</th>
                <th style={{ textAlign: 'center', padding: '12px 20px' }}>Tồn hiện tại</th>
                <th style={{ textAlign: 'center', padding: '12px 20px' }}>SL Nhập</th>
                <th style={{ textAlign: 'right', padding: '12px 20px' }}>Giá nhập</th>
                <th style={{ textAlign: 'right', padding: '12px 20px' }}>Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              {receipt.items.map((item: any) => (
                <tr key={item._id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '16px 20px' }}>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                      {item.bookId?.coverImageUrl ? (
                        <img src={item.bookId.coverImageUrl} style={{ width: 40, height: 55, objectFit: 'cover', borderRadius: 4 }} alt="" />
                      ) : (
                        <div style={{ width: 40, height: 55, background: 'var(--bg-secondary)', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>📚</div>
                      )}
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 600 }}>{item.bookId?.title || 'Sách đã bị xóa khỏi hệ thống'}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>ISBN: {item.bookId?.isbn || 'N/A'}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '16px 20px', textAlign: 'center', fontWeight: 600, color: 'var(--text-secondary)' }}>
                    {item.bookId?.stockQuantity ?? 0}
                  </td>
                  <td style={{ padding: '16px 20px', textAlign: 'center', fontWeight: 700, color: 'var(--accent)' }}>
                    +{item.quantity}
                  </td>
                  <td style={{ padding: '16px 20px', textAlign: 'right', fontWeight: 600 }}>
                    {formatPrice(item.unitPrice)}
                  </td>
                  <td style={{ padding: '16px 20px', textAlign: 'right', fontWeight: 700, color: 'var(--accent)' }}>
                    {formatPrice(item.totalPrice)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div className="card" style={{ padding: 20 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>Thông tin chung</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Người lập:</span>
                <span style={{ fontWeight: 600 }}>{receipt.creatorId?.fullName || receipt.creatorId?.phone}</span>
              </div>
              {receipt.approverId && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Người duyệt:</span>
                  <span style={{ fontWeight: 600 }}>{receipt.approverId.fullName || receipt.approverId.phone}</span>
                </div>
              )}
              <div style={{ borderTop: '1px dashed var(--border)', margin: '4px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 16 }}>
                <span style={{ color: 'var(--text-muted)' }}>Tổng thanh toán:</span>
                <span style={{ fontWeight: 800, color: 'var(--accent)' }}>{formatPrice(receipt.totalValue)}</span>
              </div>
            </div>
          </div>

          {receipt.note && (
            <div className="card" style={{ padding: 20 }}>
              <h2 style={{ fontSize: 14, fontWeight: 700, marginBottom: 8, color: 'var(--text-muted)' }}>Ghi chú</h2>
              <p style={{ fontSize: 14, lineHeight: 1.5 }}>{receipt.note}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
