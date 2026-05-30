'use client';
import { useEffect, useState } from 'react';
import { adminDashboardApi } from '@/lib/api';
import { formatPrice } from '@/lib/constants';
import { AlertTriangle, BookOpen, ClipboardList, DollarSign, Package, RotateCcw, Truck, TrendingUp, Users, Wallet } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

const STATUS_COLOR: Record<string, string> = {
  pending: '#f59e0b',
  prepare_to_deliver: '#3b82f6',
  delivering: '#6366f1',
  successful_delivery: '#10b981',
  unsuccessful_delivery: '#f97316',
  canceled: '#ef4444',
  returned: '#6b7280',
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'Chờ xác nhận', prepare_to_deliver: 'Chuẩn bị', delivering: 'Đang giao',
  successful_delivery: 'Đã giao', unsuccessful_delivery: 'Giao thất bại', canceled: 'Đã hủy', returned: 'Trả hàng',
};

export default function AdminDashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [appliedStartDate, setAppliedStartDate] = useState('');
  const [appliedEndDate, setAppliedEndDate] = useState('');

  useEffect(() => {
    const params = {
      ...(appliedStartDate ? { startDate: appliedStartDate } : {}),
      ...(appliedEndDate ? { endDate: appliedEndDate } : {}),
    };

    setLoading(true);
    adminDashboardApi.getOverview(params)
      .then((res) => {
        setData(res.data);
      })
      .finally(() => setLoading(false));
  }, [appliedStartDate, appliedEndDate]);

  const applyDateFilter = () => {
    setAppliedStartDate(startDate);
    setAppliedEndDate(endDate);
  };

  const clearDateFilter = () => {
    setStartDate('');
    setEndDate('');
    setAppliedStartDate('');
    setAppliedEndDate('');
  };

  if (loading) return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 24 }}>
        {[1, 2, 3, 4].map(i => <div key={i} className="skeleton" style={{ height: 100, borderRadius: 16 }} />)}
      </div>
      <div className="skeleton" style={{ height: 400, borderRadius: 16 }} />
    </div>
  );

  const hasAppliedFilter = Boolean(appliedStartDate || appliedEndDate);

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 26, color: 'var(--text-primary)', marginBottom: 4 }}>
          Tổng quan hệ thống
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Dữ liệu được tổng hợp theo thời gian thực</p>
      </div>

      <div className="card" style={{ padding: 18, marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'end', gap: 12, flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
            Từ ngày
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              style={{
                height: 40,
                minWidth: 180,
                borderRadius: 8,
                border: '1px solid var(--border)',
                background: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                padding: '0 12px',
                fontSize: 14,
              }}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
            Đến ngày
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              style={{
                height: 40,
                minWidth: 180,
                borderRadius: 8,
                border: '1px solid var(--border)',
                background: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                padding: '0 12px',
                fontSize: 14,
              }}
            />
          </label>
          <button
            type="button"
            onClick={applyDateFilter}
            style={{
              height: 40,
              border: 'none',
              borderRadius: 8,
              background: 'var(--accent)',
              color: '#fff',
              padding: '0 16px',
              fontSize: 14,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Áp dụng
          </button>
          {hasAppliedFilter && (
            <button
              type="button"
              onClick={clearDateFilter}
              style={{
                height: 40,
                borderRadius: 8,
                border: '1px solid var(--border)',
                background: 'transparent',
                color: 'var(--text-primary)',
                padding: '0 16px',
                fontSize: 14,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Bỏ lọc
            </button>
          )}
        </div>
      </div>

      {/* Stats Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16, marginBottom: 28 }}>
        {[
          { label: 'Tổng Doanh thu', value: formatPrice(data?.kpis?.totalRevenue || 0), icon: <TrendingUp size={22} />, color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
          { label: 'Lãi gộp sau ưu đãi', value: formatPrice(data?.kpis?.grossProfitAfterDiscount || 0), icon: <DollarSign size={22} />, color: '#14b8a6', bg: 'rgba(20,184,166,0.1)' },
          { label: 'Tổng Khách hàng', value: data?.kpis?.totalCustomers || 0, icon: <Users size={22} />, color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
          { label: 'Sách đang bán', value: data?.kpis?.totalActiveBooks || 0, icon: <BookOpen size={22} />, color: '#3b82f6', bg: 'rgba(59,130,246,0.1)' },
          {
            label: 'Tổng số dư ví của KH',
            value: formatPrice(data?.kpis?.totalWalletBalance || 0),
            hintLines: [
              `Nạp: ${formatPrice(data?.kpis?.walletPrincipalBalance || 0)}`,
              `Bonus: ${formatPrice(data?.kpis?.walletBonusBalance || 0)}`,
            ],
            icon: <Wallet size={22} />,
            color: '#06b6d4',
            bg: 'rgba(6,182,212,0.1)',
          },
        ].map((s, i) => (
          <div key={i} className="card" style={{ padding: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: s.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: s.color }}>
                {s.icon}
              </div>
            </div>
            <p style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--text-primary)', marginBottom: 4 }}>{s.value}</p>
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{s.label}</p>
            {'hintLines' in s && s.hintLines && (
              <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 2 }}>
                {s.hintLines.map((line: string) => (
                  <p key={line} style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.4 }}>{line}</p>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Operations Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16, marginBottom: 28 }}>
        {[
          { label: 'Tổng Đơn hàng', value: data?.kpis?.totalOrders || 0, icon: <Package size={22} />, color: '#6c63ff', bg: 'rgba(108,99,255,0.1)' },
          { label: 'Đơn chờ xác nhận', value: data?.kpis?.pendingOrders || 0, icon: <ClipboardList size={22} />, color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' },
          { label: 'Đơn đang giao', value: data?.kpis?.deliveringOrders || 0, icon: <Truck size={22} />, color: '#6366f1', bg: 'rgba(99,102,241,0.12)' },
          { label: 'Giao thất bại', value: data?.kpis?.failedDeliveries || 0, icon: <AlertTriangle size={22} />, color: '#f97316', bg: 'rgba(249,115,22,0.12)' },
          { label: 'Return chờ xử lý', value: data?.kpis?.pendingReturns || 0, icon: <RotateCcw size={22} />, color: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
        ].map((s, i) => (
          <div key={i} className="card" style={{ padding: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: s.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: s.color }}>
                {s.icon}
              </div>
            </div>
            <p style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--text-primary)', marginBottom: 4 }}>{s.value}</p>
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Charts Layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 24, alignItems: 'start' }}>

        {/* Revenue Chart */}
        <div className="card" style={{ padding: '24px 24px 40px 24px', height: 450 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 24, color: 'var(--text-primary)' }}>
            {hasAppliedFilter ? 'Doanh thu theo khoảng lọc' : 'Doanh thu 7 ngày qua'}
          </h2>
          <ResponsiveContainer width="100%" height={350}>
            <AreaChart data={data?.revenueChart || []} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="date" tick={{ fill: '#FFFFFF', fontSize: 12, fontWeight: 600 }} tickLine={true} axisLine={true} dy={10} />
              <YAxis
                tick={{ fill: '#FFFFFF', fontSize: 12 }}
                tickLine={true}
                axisLine={true}
                tickFormatter={(value) => `${(value / 1000).toLocaleString('vi-VN')}k`}
                width={80}
              />
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
              <RechartsTooltip
                formatter={(value: any) => [formatPrice(Number(value || 0)), 'Doanh thu']}
                labelStyle={{ color: '#585863ff', fontWeight: 600, marginBottom: 4 }}
                contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 10px 25px -5px rgba(0,0,0,0)', padding: '12px 16px' }}
              />
              <Area type="monotone" dataKey="revenue" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorRevenue)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Order Status Pie Chart */}
        <div className="card" style={{ padding: 24, height: 450 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 24, color: 'var(--text-primary)' }}>Trạng thái Đơn hàng</h2>
          <ResponsiveContainer width="100%" height={350}>
            <PieChart>
              <Pie
                data={data?.orderStatusChart || []}
                cx="50%"
                cy="45%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={2}
                dataKey="count"
                nameKey="status"
              >
                {(data?.orderStatusChart || []).map((entry: any, index: number) => (
                  <Cell key={`cell-${index}`} fill={STATUS_COLOR[entry.status] || '#ccc'} />
                ))}
              </Pie>
              <RechartsTooltip
                formatter={(value: any, name: any) => [Number(value || 0), STATUS_LABEL[String(name)] || String(name)]}
                contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)' }}
              />
              <Legend
                formatter={(value) => <span style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 500 }}>{STATUS_LABEL[value] || value}</span>}
                layout="horizontal"
                verticalAlign="bottom"
                align="center"
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

      </div>

    </div>
  );
}
