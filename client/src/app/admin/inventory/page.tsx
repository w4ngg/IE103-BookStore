'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { adminInventoryApi } from '@/lib/api';
import { formatPrice } from '@/lib/constants';
import { Plus, Search, Eye } from 'lucide-react';
import toast from 'react-hot-toast';

export default function InventoryReceiptsPage() {
  const [receipts, setReceipts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const fetchReceipts = async (s = status, p = page) => {
    setLoading(true);
    try {
      const { data } = await adminInventoryApi.list({ status: s, page: p, limit: 15 });
      setReceipts(data.receipts);
      setTotal(data.pagination.total);
    } catch (err) {
      toast.error('Lỗi tải danh sách phiếu');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchReceipts(); }, []);

  const getStatusBadge = (st: string) => {
    switch (st) {
      case 'approved': return <span style={{ padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600, background: 'rgba(16,185,129,0.15)', color: '#10b981' }}>Đã duyệt</span>;
      case 'rejected': return <span style={{ padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600, background: 'rgba(239,68,68,0.15)', color: '#ef4444' }}>Đã hủy</span>;
      default: return <span style={{ padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600, background: 'rgba(245,158,11,0.15)', color: '#f59e0b' }}>Chờ duyệt</span>;
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--text-primary)', marginBottom: 4 }}>
            Quản lý Nhập Kho
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>{total} phiếu nhập kho</p>
        </div>
        <Link href="/admin/inventory/new" className="btn-primary">
          <Plus size={16} /> Lập Phiếu Nhập
        </Link>
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 20, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
        {[
          { id: '', label: 'Tất cả' },
          { id: 'pending', label: 'Chờ duyệt' },
          { id: 'approved', label: 'Đã duyệt' },
          { id: 'rejected', label: 'Đã hủy' },
        ].map(tab => (
          <button key={tab.id} onClick={() => { setStatus(tab.id); setPage(1); fetchReceipts(tab.id, 1); }}
            style={{
              padding: '8px 16px', borderRadius: 8, fontWeight: 600, transition: '0.2s',
              background: status === tab.id ? 'var(--accent)' : 'transparent',
              color: status === tab.id ? '#fff' : 'var(--text-secondary)'
            }}>
            {tab.label}
          </button>
        ))}
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
              {['Mã Phiếu', 'Người lập', 'Người duyệt', 'Tổng tiền', 'Ngày tạo', 'Trạng thái', ''].map(h => (
                <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} style={{ padding: 20, textAlign: 'center' }}>Đang tải...</td></tr>
            ) : receipts.length === 0 ? (
              <tr><td colSpan={7} style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)' }}>Chưa có phiếu nhập kho nào</td></tr>
            ) : receipts.map((r) => (
              <tr key={r._id} style={{ borderBottom: '1px solid var(--border)' }} className="hover:bg-[var(--bg-hover)]">
                <td style={{ padding: '14px 16px', fontWeight: 600 }}>{r.code}</td>
                <td style={{ padding: '14px 16px' }}>{r.creatorId?.fullName || r.creatorId?.phone}</td>
                <td style={{ padding: '14px 16px', color: 'var(--text-muted)' }}>{r.approverId ? (r.approverId.fullName || r.approverId.phone) : '-'}</td>
                <td style={{ padding: '14px 16px', fontWeight: 700 }}>{formatPrice(r.totalValue)}</td>
                <td style={{ padding: '14px 16px', fontSize: 13, color: 'var(--text-muted)' }}>{new Date(r.createdAt).toLocaleDateString('vi-VN')}</td>
                <td style={{ padding: '14px 16px' }}>{getStatusBadge(r.status)}</td>
                <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                  <Link href={`/admin/inventory/${r._id}`} className="btn-outline" style={{ padding: '6px 12px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Eye size={14} /> Chi tiết
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
