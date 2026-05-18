'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { adminCustomerApi } from '@/lib/api';
import toast from 'react-hot-toast';
import { ChevronLeft, UserCircle, Phone, Lock, Unlock, Mail, Calendar, CreditCard, ShoppingBag, TrendingUp } from 'lucide-react';
import { formatPrice, formatDate } from '@/lib/constants';
import Link from 'next/link';

export default function AdminCustomerDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchUser = async () => {
    try {
      const { data } = await adminCustomerApi.getById(id as string);
      setUser(data);
    } catch (err) {
      toast.error('Lỗi tải thông tin khách hàng');
      router.push('/admin/customers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) fetchUser();
  }, [id]);

  const handleToggleStatus = async () => {
    if (!window.confirm(`Bạn có chắc muốn ${user.isActive ? 'Khóa' : 'Mở khóa'} tài khoản này?`)) return;
    try {
      await adminCustomerApi.updateStatus(user._id, !user.isActive);
      toast.success(user.isActive ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản');
      fetchUser();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Lỗi cập nhật trạng thái');
    }
  };

  const getTierName = (tier: string) => {
    switch (tier) {
      case 'kim_cuong': return 'Kim Cương';
      case 'vang': return 'Vàng';
      case 'bac': return 'Bạc';
      default: return 'Thành viên';
    }
  };

  if (loading) return <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Đang tải thông tin...</div>;
  if (!user) return null;

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
        <Link href="/admin/customers">
          <button className="btn-outline" style={{ padding: 8 }}>
            <ChevronLeft size={20} />
          </button>
        </Link>
        <div>
          <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--text-primary)' }}>
            Hồ sơ Khách hàng
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>ID: {user._id}</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 24, alignItems: 'start' }}>
        {/* Main Info */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Header Card */}
          <div className="card" style={{ padding: 32, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
              <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <UserCircle size={48} color="var(--text-muted)" />
              </div>
              <div>
                <h2 style={{ fontSize: 24, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
                  {user.fullName || 'Chưa cập nhật tên'}
                </h2>
                <div style={{ display: 'flex', gap: 16, color: 'var(--text-secondary)', fontSize: 14 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Phone size={14} /> {user.phone}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Mail size={14} /> {user.email || 'Chưa có email'}</span>
                </div>
                <div style={{ marginTop: 12 }}>
                  <span style={{
                    padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                    background: user.isActive ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                    color: user.isActive ? 'var(--green)' : 'var(--red)'
                  }}>
                    {user.isActive ? 'Đang hoạt động' : 'Đã bị khóa'}
                  </span>
                  <span style={{ padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600, background: 'var(--bg-secondary)', color: 'var(--text-primary)', marginLeft: 8 }}>
                    Hạng: {getTierName(user.membershipTier)} ({user.membershipPoints} điểm)
                  </span>
                </div>
              </div>
            </div>

            <div>
              <button
                onClick={handleToggleStatus}
                className={user.isActive ? "btn-outline" : "btn-primary"}
                style={{ display: 'flex', alignItems: 'center', gap: 8, borderColor: user.isActive ? 'var(--red)' : '', color: user.isActive ? 'var(--red)' : '' }}
              >
                {user.isActive ? <Lock size={16} /> : <Unlock size={16} />}
                {user.isActive ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
              </button>
            </div>
          </div>

          {/* Stats Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
            <div className="card" style={{ padding: 24 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(59, 130, 246, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                <ShoppingBag size={20} color="var(--blue)" />
              </div>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>Tổng số đơn hàng</p>
              <p style={{ fontSize: 24, fontWeight: 700, color: 'var(--text-primary)' }}>{user.totalOrders}</p>
            </div>

            <div className="card" style={{ padding: 24 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(16, 185, 129, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                <TrendingUp size={20} color="var(--green)" />
              </div>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>Tổng chi tiêu (LTV)</p>
              <p style={{ fontSize: 24, fontWeight: 700, color: 'var(--text-primary)' }}>{formatPrice(user.totalSpent)}</p>
            </div>

            <div className="card" style={{ padding: 24 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(139, 92, 246, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                <CreditCard size={20} color="var(--purple)" />
              </div>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4 }}>Số dư Ví hiện tại</p>
              <p style={{ fontSize: 24, fontWeight: 700, color: 'var(--text-primary)' }}>{formatPrice(user.walletBalance)}</p>
            </div>
          </div>
        </div>

        {/* Sidebar Info */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div className="card" style={{ padding: 24 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 16 }}>Thông tin bổ sung</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>Ngày đăng ký</p>
                <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Calendar size={14} color="var(--text-muted)" /> {formatDate(user.createdAt)}
                </p>
              </div>
              <div>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>Sở thích đọc sách</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                  {user.preferences && user.preferences.length > 0 ? (
                    user.preferences.map((p: string, i: number) => (
                      <span key={i} style={{ padding: '4px 10px', background: 'var(--bg-secondary)', borderRadius: 20, fontSize: 12, color: 'var(--text-secondary)' }}>
                        {p}
                      </span>
                    ))
                  ) : (
                    <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Chưa cập nhật</span>
                  )}
                </div>
              </div>
              <div>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>Cập nhật lần cuối</p>
                <p style={{ fontSize: 14, fontWeight: 500, color: 'var(--text-primary)' }}>{formatDate(user.updatedAt)}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
