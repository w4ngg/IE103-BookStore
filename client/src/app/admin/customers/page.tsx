'use client';
import { useEffect, useState, useCallback } from 'react';
import { adminCustomerApi } from '@/lib/api';
import toast from 'react-hot-toast';
import { Users, Search, ChevronLeft, ChevronRight, UserCircle, Phone, Lock, Unlock, ArrowRight } from 'lucide-react';
import { formatDate } from '@/lib/constants';
import Link from 'next/link';

export default function AdminCustomersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');

  const fetchUsers = async (page: number, searchQuery: string) => {
    setLoading(true);
    try {
      const { data } = await adminCustomerApi.getAll(page, searchQuery);
      setUsers(data.users || []);
      if (data.pagination) setPagination(data.pagination);
    } catch (err) {
      toast.error('Lỗi tải danh sách khách hàng');
    } finally {
      setLoading(false);
    }
  };

  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPagination(prev => ({ ...prev, page: 1 })); // Reset to page 1 on new search
    }, 500);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    fetchUsers(pagination.page, debouncedSearch);
  }, [debouncedSearch, pagination.page]);

  const handleToggleStatus = async (id: string, currentStatus: boolean) => {
    if (!window.confirm(`Bạn có chắc muốn ${currentStatus ? 'Khóa' : 'Mở khóa'} tài khoản này?`)) return;
    try {
      await adminCustomerApi.updateStatus(id, !currentStatus);
      toast.success(currentStatus ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản');
      fetchUsers(pagination.page, search);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Lỗi cập nhật trạng thái');
    }
  };

  const getTierColor = (tier: string) => {
    switch (tier) {
      case 'kim_cuong': return { bg: '#e0f2fe', text: '#0284c7', label: 'Kim Cương' };
      case 'vang': return { bg: '#fef08a', text: '#a16207', label: 'Vàng' };
      case 'bac': return { bg: '#e5e7eb', text: '#4b5563', label: 'Bạc' };
      default: return { bg: '#f3f4f6', text: '#6b7280', label: 'Thành viên' };
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--text-primary)', marginBottom: 4 }}>
            Quản lý Khách hàng
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Tìm kiếm và quản lý tài khoản người dùng</p>
        </div>
      </div>

      <div className="card" style={{ padding: 24 }}>
        {/* Filter Bar */}
        <div style={{ display: 'flex', gap: 16, marginBottom: 24 }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: 400 }}>
            <Search size={18} color="var(--text-muted)" style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder="Tìm kiếm theo Tên hoặc Số điện thoại..."
              className="input"
              style={{ paddingLeft: 44 }}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Table */}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border)', color: 'var(--text-muted)', fontSize: 12, textTransform: 'uppercase' }}>
                <th style={{ padding: '16px', fontWeight: 600 }}>Khách hàng</th>
                <th style={{ padding: '16px', fontWeight: 600 }}>Hạng thành viên</th>
                <th style={{ padding: '16px', fontWeight: 600 }}>Ngày đăng ký</th>
                <th style={{ padding: '16px', fontWeight: 600 }}>Trạng thái</th>
                <th style={{ padding: '16px', fontWeight: 600, textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>Đang tải dữ liệu...</td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>Không tìm thấy khách hàng nào.</td>
                </tr>
              ) : (
                users.map(user => {
                  const tier = getTierColor(user.membershipTier);
                  return (
                    <tr key={user._id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <UserCircle size={24} color="var(--text-muted)" />
                          </div>
                          <div>
                            <p style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 2 }}>{user.fullName || 'Chưa cập nhật'}</p>
                            <p style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                              <Phone size={12} /> {user.phone}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '16px' }}>
                        <span style={{ padding: '4px 8px', borderRadius: 6, fontSize: 12, fontWeight: 600, background: tier.bg, color: tier.text }}>
                          {tier.label}
                        </span>
                      </td>
                      <td style={{ padding: '16px', color: 'var(--text-secondary)', fontSize: 14 }}>
                        {formatDate(user.createdAt)}
                      </td>
                      <td style={{ padding: '16px' }}>
                        <span style={{
                          padding: '4px 8px', borderRadius: 6, fontSize: 12, fontWeight: 600,
                          background: user.isActive ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                          color: user.isActive ? 'var(--green)' : 'var(--red)'
                        }}>
                          {user.isActive ? 'Hoạt động' : 'Bị khóa'}
                        </span>
                      </td>
                      <td style={{ padding: '16px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                          <button
                            onClick={() => handleToggleStatus(user._id, user.isActive)}
                            className="btn-outline"
                            style={{ padding: '6px', color: user.isActive ? 'var(--red)' : 'var(--green)' }}
                            title={user.isActive ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                          >
                            {user.isActive ? <Lock size={16} /> : <Unlock size={16} />}
                          </button>
                          <Link href={`/admin/customers/${user._id}`}>
                            <button className="btn-outline" style={{ padding: '6px 12px', fontSize: 13, gap: 6, color: 'var(--blue)' }}>
                              Chi tiết <ArrowRight size={14} />
                            </button>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, marginTop: 24 }}>
            <button
              className="btn-outline"
              disabled={pagination.page <= 1}
              onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
              style={{ padding: 8 }}
            >
              <ChevronLeft size={16} />
            </button>
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>
              Trang {pagination.page} / {pagination.totalPages}
            </span>
            <button
              className="btn-outline"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
              style={{ padding: 8 }}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
