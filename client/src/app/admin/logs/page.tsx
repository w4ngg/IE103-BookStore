'use client';
import { useEffect, useState } from 'react';
import { adminLogApi } from '@/lib/api';
import { FileText, Search, Clock, User, Target } from 'lucide-react';
import toast from 'react-hot-toast';

const ACTION_LABELS: Record<string, string> = {
  'CREATE_BOOK': 'Tạo sách mới',
  'UPDATE_BOOK': 'Cập nhật sách',
  'DELETE_BOOK': 'Xóa/Ẩn sách',
  'BULK_CREATE_BOOK': 'Nhập sách hàng loạt',
  'CREATE_INVENTORY_RECEIPT': 'Tạo phiếu nhập kho',
  'APPROVE_INVENTORY_RECEIPT': 'Duyệt phiếu nhập kho',
  'REJECT_INVENTORY_RECEIPT': 'Từ chối phiếu nhập kho',
  'CREATE_FLASHSALE': 'Tạo Flash Sale',
  'UPDATE_FLASHSALE': 'Cập nhật Flash Sale',
  'DELETE_FLASHSALE': 'Xóa Flash Sale',
  'ADD_DEALHOT': 'Thêm Deal Hot',
  'DELETE_DEALHOT': 'Xóa Deal Hot',
  'CREATE_VOUCHER': 'Tạo Voucher',
  'UPDATE_VOUCHER': 'Cập nhật Voucher',
  'DEACTIVATE_VOUCHER': 'Tắt Voucher',
  'UPDATE_ORDER_STATUS': 'Cập nhật trạng thái Đơn hàng',
};

const ACTION_COLORS: Record<string, string> = {
  'CREATE_BOOK': 'var(--accent)',
  'UPDATE_BOOK': 'var(--blue)',
  'DELETE_BOOK': 'var(--red)',
  'BULK_CREATE_BOOK': 'var(--purple)',
  'CREATE_INVENTORY_RECEIPT': 'var(--accent)',
  'APPROVE_INVENTORY_RECEIPT': 'var(--green)',
  'REJECT_INVENTORY_RECEIPT': 'var(--red)',
  'UPDATE_ORDER_STATUS': 'var(--gold)',
  // default: var(--text-primary)
};

export default function AdminLogsPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Filters
  const [actionType, setActionType] = useState('');
  const [targetType, setTargetType] = useState('');

  const fetchLogs = async (p = page) => {
    setLoading(true);
    try {
      const params: any = { page: p, limit: 15 };
      if (actionType) params.actionType = actionType;
      if (targetType) params.targetType = targetType;

      const { data } = await adminLogApi.getLogs(params);
      setLogs(data.logs || []);
      setTotal(data.pagination?.total || 0);
      setTotalPages(data.pagination?.totalPages || 1);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Lỗi tải nhật ký');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(page);
  }, [page, actionType, targetType]);

  const formatDate = (dateString: string) => {
    const d = new Date(dateString);
    return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--text-primary)', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileText color="var(--purple)" /> Nhật ký hệ thống (Audit Logs)
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Theo dõi mọi thay đổi của Admin trong 7 ngày gần nhất ({total} bản ghi)</p>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 20, padding: 16, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 200 }}>
          <label className="label">Loại hành động</label>
          <select className="input" value={actionType} onChange={e => { setActionType(e.target.value); setPage(1); }}>
            <option value="">Tất cả hành động</option>
            {Object.entries(ACTION_LABELS).map(([val, label]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>
        </div>
        <div style={{ flex: 1, minWidth: 200 }}>
          <label className="label">Đối tượng bị tác động</label>
          <select className="input" value={targetType} onChange={e => { setTargetType(e.target.value); setPage(1); }}>
            <option value="">Tất cả đối tượng</option>
            <option value="Book">Sách (Book)</option>
            <option value="Order">Đơn hàng (Order)</option>
            <option value="InventoryReceipt">Phiếu nhập kho (InventoryReceipt)</option>
            <option value="FlashSale">Flash Sale</option>
            <option value="DealHotItem">Deal Hot</option>
            <option value="Voucher">Voucher</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 800 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)', fontSize: 13, color: 'var(--text-muted)', textAlign: 'left' }}>
              <th style={{ padding: '16px', width: 180 }}><div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Clock size={14} /> THỜI GIAN</div></th>
              <th style={{ padding: '16px', width: 220 }}><div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><User size={14} /> QUẢN TRỊ VIÊN</div></th>
              <th style={{ padding: '16px' }}><div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Target size={14} /> HÀNH ĐỘNG & ĐỐI TƯỢNG</div></th>
              <th style={{ padding: '16px', width: 150 }}>IP ADDRESS</th>
            </tr>
          </thead>
          <tbody>
            {loading && logs.length === 0 ? (
              <tr><td colSpan={4} style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Đang tải dữ liệu...</td></tr>
            ) : logs.length === 0 ? (
              <tr><td colSpan={4} style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Không có nhật ký nào phù hợp.</td></tr>
            ) : (
              logs.map((log) => (
                <tr key={log._id} style={{ borderBottom: '1px solid var(--border)' }} className="hover:bg-[var(--bg-secondary)]">
                  <td style={{ padding: '16px', fontSize: 13, color: 'var(--text-muted)' }}>
                    {formatDate(log.createdAt)}
                  </td>
                  <td style={{ padding: '16px' }}>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{log.adminId?.fullName || 'Unknown Admin'}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{log.adminId?.phone || 'N/A'}</div>
                  </td>
                  <td style={{ padding: '16px' }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
                      <span style={{
                        fontWeight: 700, fontSize: 13,
                        color: ACTION_COLORS[log.actionType] || 'var(--text-primary)',
                        background: (ACTION_COLORS[log.actionType] || 'var(--text-primary)') + '15',
                        padding: '4px 8px', borderRadius: 4
                      }}>
                        {ACTION_LABELS[log.actionType] || log.actionType}
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {log.targetType} {log.targetId && `(${log.targetId.substring(0, 8)}...)`}
                      </span>
                    </div>
                    {/* Compact Details Display */}
                    {(log.newData || log.oldData) && (
                      <div style={{ fontSize: 12, background: 'var(--bg-secondary)', padding: '8px', borderRadius: 6, fontFamily: 'monospace', color: 'var(--text-muted)', maxHeight: 60, overflowY: 'auto' }}>
                        {log.oldData && <div><span style={{ color: 'var(--red)' }}>- Old:</span> {JSON.stringify(log.oldData).substring(0, 100)}...</div>}
                        {log.newData && <div><span style={{ color: 'var(--green)' }}>+ New:</span> {JSON.stringify(log.newData).substring(0, 100)}...</div>}
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '16px', fontSize: 13, fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                    {log.ipAddress || 'N/A'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Pagination */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, padding: 16, borderTop: '1px solid var(--border)' }}>
            <button className="btn-outline" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Trang trước</button>
            <span style={{ display: 'flex', alignItems: 'center', fontSize: 14 }}>Trang {page} / {totalPages}</span>
            <button className="btn-outline" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>Trang sau</button>
          </div>
        )}
      </div>
    </div>
  );
}
