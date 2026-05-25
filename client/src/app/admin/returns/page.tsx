'use client';
import { useState, useEffect } from 'react';
import { adminApi } from '@/lib/api';
import toast from 'react-hot-toast';
import { formatDate, formatPrice, ORDER_STATUS_LABELS } from '@/lib/constants';
import { CheckCircle, XCircle, Eye } from 'lucide-react';

export default function AdminReturnsPage() {
  const [returns, setReturns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [adminResponse, setAdminResponse] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    fetchReturns();
  }, []);

  const fetchReturns = async () => {
    try {
      const { data } = await adminApi.getReturns();
      setReturns(data);
    } catch (error) {
      toast.error('Lỗi khi tải danh sách trả hàng');
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (status: 'approved' | 'rejected') => {
    if (!selectedRequest) return;
    if (!adminResponse && status === 'rejected') {
      return toast.error('Vui lòng nhập lý do từ chối');
    }

    setActionLoading(true);
    try {
      await adminApi.updateReturnStatus(selectedRequest._id, { status, adminResponse });
      toast.success(status === 'approved' ? 'Đã duyệt yêu cầu trả hàng' : 'Đã từ chối yêu cầu');
      setSelectedRequest(null);
      setAdminResponse('');
      fetchReturns();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Có lỗi xảy ra');
    } finally {
      setActionLoading(false);
    }
  };

  const REASON_LABELS: any = {
    defective: 'Hàng bị hư hỏng/lỗi',
    wrong_item: 'Giao sai sản phẩm',
    damaged_shipping: 'Hư hỏng do vận chuyển',
    missing_item: "Thiếu sản phẩm",
    changed_mind: 'Đổi ý',
    other: 'Lý do khác'
  };

  if (loading) return <div>Đang tải...</div>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24 }}>Yêu cầu trả hàng</h1>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ background: 'var(--bg-secondary)', color: 'var(--text-secondary)' }}>
              <th style={{ padding: '16px 20px', fontWeight: 600 }}>Mã ĐH</th>
              <th style={{ padding: '16px 20px', fontWeight: 600 }}>Khách hàng</th>
              <th style={{ padding: '16px 20px', fontWeight: 600 }}>Lý do</th>
              <th style={{ padding: '16px 20px', fontWeight: 600 }}>Trạng thái</th>
              <th style={{ padding: '16px 20px', fontWeight: 600 }}>Ngày yêu cầu</th>
              <th style={{ padding: '16px 20px', fontWeight: 600, textAlign: 'right' }}>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {returns.map(rr => (
              <tr key={rr._id} style={{ borderBottom: '1px solid var(--border)' }}>
                <td style={{ padding: '16px 20px', fontWeight: 600 }}>#{rr.orderId?.orderCode}</td>
                <td style={{ padding: '16px 20px' }}>
                  {rr.userId?.fullName || rr.orderId?.recipientName}
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{rr.userId?.phone}</div>
                </td>
                <td style={{ padding: '16px 20px' }}>
                  {REASON_LABELS[rr.reasonType]}
                </td>
                <td style={{ padding: '16px 20px' }}>
                  <span style={{
                    padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 700,
                    background: rr.status === 'pending' ? 'rgba(243,156,18,0.1)' : rr.status === 'approved' ? 'rgba(46,213,115,0.1)' : 'rgba(255,71,87,0.1)',
                    color: rr.status === 'pending' ? '#f39c12' : rr.status === 'approved' ? '#2ed573' : '#ff4757',
                  }}>
                    {rr.status === 'pending' ? 'Chờ xử lý' : rr.status === 'approved' ? 'Đã duyệt' : 'Từ chối'}
                  </span>
                </td>
                <td style={{ padding: '16px 20px', fontSize: 14 }}>{formatDate(rr.createdAt)}</td>
                <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                  <button onClick={() => setSelectedRequest(rr)} className="btn-outline" style={{ padding: '6px 12px', fontSize: 13, gap: 6 }}>
                    <Eye size={14} /> Chi tiết
                  </button>
                </td>
              </tr>
            ))}
            {returns.length === 0 && (
              <tr><td colSpan={6} style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Không có yêu cầu trả hàng nào</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Detail */}
      {selectedRequest && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="card fade-in" style={{ width: '100%', maxWidth: 600, padding: 32, maxHeight: '90vh', overflowY: 'auto' }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 24 }}>Chi tiết yêu cầu trả hàng</h2>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
              <div>
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Mã đơn hàng</p>
                <p style={{ fontWeight: 600 }}>#{selectedRequest.orderId?.orderCode}</p>
              </div>
              <div>
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Ngày yêu cầu</p>
                <p style={{ fontWeight: 600 }}>{formatDate(selectedRequest.createdAt)}</p>
              </div>
              <div>
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Lý do chính</p>
                <p style={{ fontWeight: 600, color: 'var(--orange)' }}>{REASON_LABELS[selectedRequest.reasonType]}</p>
              </div>
              <div>
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Mô tả chi tiết</p>
                <p style={{ fontWeight: 500 }}>{selectedRequest.reasonDetail || 'Không có'}</p>
              </div>
            </div>

            {selectedRequest.evidenceImages?.length > 0 && (
              <div style={{ marginBottom: 24 }}>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>Hình ảnh bằng chứng</p>
                <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>
                  {selectedRequest.evidenceImages.map((img: string, i: number) => (
                    <img key={i} src={img} alt="Evidence" style={{ width: 100, height: 100, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)' }} />
                  ))}
                </div>
              </div>
            )}

            {selectedRequest.status === 'pending' ? (
              <div style={{ marginTop: 24, paddingTop: 24, borderTop: '1px solid var(--border)' }}>
                <label className="label">Phản hồi của Admin (Lý do từ chối hoặc ghi chú duyệt)</label>
                <textarea className="input" rows={3} value={adminResponse} onChange={e => setAdminResponse(e.target.value)} placeholder="Nhập ghi chú hoặc lý do từ chối..." style={{ marginBottom: 16 }} />

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
                  <button onClick={() => setSelectedRequest(null)} className="btn-outline">Đóng</button>
                  <button onClick={() => handleAction('rejected')} disabled={actionLoading} className="btn-outline" style={{ color: 'var(--red)', borderColor: 'var(--red)' }}>
                    <XCircle size={16} style={{ marginRight: 6 }} /> Từ chối
                  </button>
                  <button onClick={() => handleAction('approved')} disabled={actionLoading} className="btn-primary" style={{ background: 'var(--green)', borderColor: 'var(--green)' }}>
                    <CheckCircle size={16} style={{ marginRight: 6 }} /> Duyệt & Hoàn tiền
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ marginTop: 24, paddingTop: 24, borderTop: '1px solid var(--border)' }}>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>Phản hồi của Admin</p>
                <p style={{ padding: 16, background: 'var(--bg-secondary)', borderRadius: 8 }}>
                  {selectedRequest.adminResponse || 'Không có phản hồi'}
                </p>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
                  <button onClick={() => setSelectedRequest(null)} className="btn-outline">Đóng</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
