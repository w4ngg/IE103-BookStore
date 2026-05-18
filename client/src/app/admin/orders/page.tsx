'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import { formatPrice } from '@/lib/constants';
import { Search, Eye } from 'lucide-react';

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
  successful_delivery: ['successful_delivery', 'returned'],
  unsuccessful_delivery: ['unsuccessful_delivery', 'returned'],
  canceled: ['canceled'],
  returned: ['returned'],
};

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [accountType, setAccountType] = useState('all');

  const fetchOrders = async (f = filter, s = search, p = page, t = accountType) => {
    setLoading(true);
    try {
      const params: any = { page: p, limit: 15 };
      if (f) params.status = f;
      if (s) params.search = s;
      if (t !== 'all') params.type = t;
      const { data } = await api.get('/admin/orders', { params });
      setOrders(data.orders || []);
      setTotal(data.pagination?.total || 0);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchOrders(); }, []);

  const updateStatus = async (id: string, status: string) => {
    const note = prompt(`Ghi chú cho trạng thái "${STATUS_LABEL[status]}" (tuỳ chọn):`);
    if (note === null) {
      setOrders([...orders]); // Force re-render to reset select UI
      return;
    }
    try {
      await api.patch(`/admin/orders/${id}/status`, { status, note: note || '' });
      fetchOrders();
    } catch (err: any) { alert(err?.response?.data?.message || 'Lỗi cập nhật'); }
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--text-primary)', marginBottom: 4 }}>
          Quản lý đơn hàng
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>{total} đơn hàng</p>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <button onClick={() => { setFilter(''); setPage(1); fetchOrders('', search, 1, accountType); }}
          style={{ padding: '7px 14px', borderRadius: 20, fontSize: 13, fontWeight: 600, border: '1px solid', cursor: 'pointer', transition: 'all 0.2s', background: !filter ? 'var(--accent)' : 'var(--bg-card)', borderColor: !filter ? 'var(--accent)' : 'var(--border-hover)', color: !filter ? 'white' : 'var(--text-secondary)' }}>
          Tất cả
        </button>
        {STATUS_KEYS.map(s => (
          <button key={s} onClick={() => { setFilter(s); setPage(1); fetchOrders(s, search, 1, accountType); }}
            style={{ padding: '7px 14px', borderRadius: 20, fontSize: 13, fontWeight: 600, border: '1px solid', cursor: 'pointer', transition: 'all 0.2s', background: filter === s ? STATUS_COLOR[s] + '33' : 'var(--bg-card)', borderColor: filter === s ? STATUS_COLOR[s] : 'var(--border-hover)', color: filter === s ? STATUS_COLOR[s] : 'var(--text-secondary)' }}>
            {STATUS_LABEL[s]}
          </button>
        ))}
      </div>

      {/* Search & Account Type Filter */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
        <form onSubmit={e => { e.preventDefault(); setPage(1); fetchOrders(filter, search, 1, accountType); }} style={{ display: 'flex', gap: 10, flex: 1 }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input className="input" placeholder="Tìm theo mã đơn hoặc SĐT..." value={search}
              onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 42 }} />
          </div>
          <button type="submit" className="btn-outline">Tìm</button>
        </form>
        <select className="input" style={{ width: 'auto', padding: '10px 16px', fontWeight: 600, cursor: 'pointer' }}
          value={accountType} onChange={e => { setAccountType(e.target.value); setPage(1); fetchOrders(filter, search, 1, e.target.value); }}>
          <option value="all">Tất cả tài khoản</option>
          <option value="user">Thành viên (User)</option>
          <option value="guest">Khách vãng lai (Guest)</option>
        </select>
      </div>

      {/* Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)' }}>
              {['Mã đơn', 'Tài khoản', 'Người nhận', 'Tổng tiền', 'Thanh toán', 'Trạng thái', 'Ngày đặt', ''].map(h => (
                <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              [1, 2, 3, 4, 5].map(i => <tr key={i}>{[1, 2, 3, 4, 5, 6, 7, 8].map(j => <td key={j} style={{ padding: '14px 16px' }}><div className="skeleton" style={{ height: 16, borderRadius: 4 }} /></td>)}</tr>)
            ) : orders.length === 0 ? (
              <tr><td colSpan={7} style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>Không có đơn hàng nào</td></tr>
            ) : orders.map((order: any) => (
              <tr key={order._id} style={{ borderBottom: '1px solid var(--border)' }} className="hover:bg-[var(--bg-hover)]">
                <td style={{ padding: '14px 16px' }}>
                  <div>
                    <p style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 14 }}>#{order.orderCode}</p>
                  </div>
                </td>
                <td style={{ padding: '14px 16px' }}>
                  {order.userId ? (
                    <>
                      <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{order.userId.fullName}</p>
                      <p style={{ fontSize: 11, color: 'var(--text-muted)', background: 'var(--bg-secondary)', padding: '2px 4px', borderRadius: 4, display: 'inline-block', marginTop: 4, maxWidth: 100, overflow: 'hidden', textOverflow: 'ellipsis' }}>{order.userId._id}</p>
                    </>
                  ) : null}
                </td>
                <td style={{ padding: '14px 16px' }}>
                  <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{order.recipientName}</p>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>{order.recipientPhone}</p>
                </td>
                <td style={{ padding: '14px 16px', fontWeight: 700, color: 'var(--text-primary)', fontSize: 14 }}>{formatPrice(order.totalAmount)}</td>
                <td style={{ padding: '14px 16px', fontSize: 13, color: 'var(--text-secondary)', fontWeight: 600 }}>
                  {order.paymentMethod === 'cod' ? '💵 COD' : order.paymentMethod === 'vnpay' ? '💳 VNPAY' : '👛 Ví'}
                </td>
                <td style={{ padding: '14px 16px' }}>
                  <select value={order.status}
                    disabled={order.status === 'canceled' || order.status === 'returned'}
                    onChange={e => updateStatus(order._id, e.target.value)}
                    style={{ background: `${STATUS_COLOR[order.status]}20`, color: STATUS_COLOR[order.status], border: `1px solid ${STATUS_COLOR[order.status]}50`, borderRadius: 20, padding: '5px 12px', fontSize: 12, fontWeight: 700, cursor: (order.status === 'canceled' || order.status === 'returned') ? 'not-allowed' : 'pointer', outline: 'none', opacity: (order.status === 'canceled' || order.status === 'returned') ? 0.6 : 1 }}>
                    {STATUS_KEYS.map(s => (
                      <option key={s} value={s}
                        disabled={!ALLOWED_TRANSITIONS[order.status]?.includes(s)}
                        style={{ background: 'var(--bg-card)', color: !ALLOWED_TRANSITIONS[order.status]?.includes(s) ? 'var(--text-muted)' : 'var(--text-primary)' }}>
                        {STATUS_LABEL[s]}
                      </option>
                    ))}
                  </select>
                </td>
                <td style={{ padding: '14px 16px', fontSize: 12, color: 'var(--text-muted)' }}>
                  {new Date(order.createdAt).toLocaleDateString('vi-VN')}
                </td>
                <td style={{ padding: '14px 16px' }}>
                  <Link href={`/admin/orders/${order._id}`} style={{ color: 'var(--accent)', fontSize: 12, fontWeight: 600, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Eye size={14} /> Chi tiết
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {total > 15 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 20 }}>
          {Array.from({ length: Math.min(10, Math.ceil(total / 15)) }, (_, i) => (
            <button key={i} onClick={() => { setPage(i + 1); fetchOrders(filter, search, i + 1, accountType); }}
              style={{ width: 36, height: 36, borderRadius: 8, border: '1px solid', cursor: 'pointer', fontWeight: 700, fontSize: 14, background: page === i + 1 ? 'var(--accent)' : 'var(--bg-card)', borderColor: page === i + 1 ? 'var(--accent)' : 'var(--border-hover)', color: page === i + 1 ? 'white' : 'var(--text-secondary)' }}>
              {i + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
