'use client';
import { useEffect, useState } from 'react';
import { adminPromotionApi } from '@/lib/api';
import { Zap, Plus, Trash2, Calendar, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import Link from 'next/link';

export default function FlashSalesPage() {
  const [sales, setSales] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSales = async () => {
    setLoading(true);
    try {
      const { data } = await adminPromotionApi.getFlashSales();
      setSales(data || []);
    } catch (err) {
      toast.error('Lỗi tải danh sách Flash Sale');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSales();
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm('Bạn có chắc muốn xóa/hủy sự kiện này?')) return;
    try {
      await adminPromotionApi.deleteFlashSale(id);
      toast.success('Đã hủy sự kiện');
      fetchSales();
    } catch (err) {
      toast.error('Lỗi khi xóa');
    }
  };

  const getStatus = (start: string, end: string) => {
    const now = new Date().getTime();
    const st = new Date(start).getTime();
    const en = new Date(end).getTime();

    if (now < st) return <span className="badge badge-new" style={{ background: 'var(--blue)' }}>Sắp diễn ra</span>;
    if (now >= st && now <= en) return <span className="badge badge-sale" style={{ background: 'var(--red)' }}>Đang diễn ra</span>;
    return <span className="badge" style={{ background: 'var(--bg-secondary)', color: 'var(--text-muted)' }}>Đã kết thúc</span>;
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--text-primary)', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Zap color="var(--red)" /> Quản lý Flash Sale
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Thiết lập các khung giờ vàng giảm giá sốc</p>
        </div>

        <Link href="/admin/promotions/flash-sales/new" className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}>
          <Plus size={18} /> Tạo chiến dịch mới
        </Link>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)', fontSize: 12, color: 'var(--text-muted)' }}>
              <th style={{ padding: '12px 16px', textAlign: 'left' }}>Chiến dịch</th>
              <th style={{ padding: '12px 16px', textAlign: 'left' }}>Khung giờ</th>
              <th style={{ padding: '12px 16px', textAlign: 'center' }}>Số SP</th>
              <th style={{ padding: '12px 16px', textAlign: 'center' }}>Trạng thái</th>
              <th style={{ padding: '12px 16px', textAlign: 'right' }}>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} style={{ padding: 40, textAlign: 'center' }}>Đang tải...</td></tr>
            ) : sales.length === 0 ? (
              <tr><td colSpan={5} style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Chưa có chiến dịch Flash Sale nào</td></tr>
            ) : (
              sales.map(sale => (
                <tr key={sale._id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '14px 16px', fontWeight: 600 }}>{sale.title}</td>
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, marginBottom: 4 }}>
                      <Calendar size={14} color="var(--text-muted)" />
                      {new Date(sale.startTime).toLocaleDateString()} - {new Date(sale.endTime).toLocaleDateString()}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--accent)', fontWeight: 600 }}>
                      <Clock size={14} />
                      {new Date(sale.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      {' '}➔{' '}
                      {new Date(sale.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </td>
                  <td style={{ padding: '14px 16px', textAlign: 'center', fontWeight: 600 }}>{sale.items?.length || 0}</td>
                  <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                    {getStatus(sale.startTime, sale.endTime)}
                  </td>
                  <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                    <button className="btn-outline" onClick={() => handleDelete(sale._id)} style={{ padding: 6, color: 'var(--red)', borderColor: 'var(--red)' }}>
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
