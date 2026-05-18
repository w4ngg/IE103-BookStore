'use client';
import { useState, useEffect } from 'react';
import { User, Mail, Phone, ShieldCheck } from 'lucide-react';
import { useAuthStore } from '@/lib/store';
import { userApi } from '@/lib/api';
import toast from 'react-hot-toast';

export default function ProfilePage() {
  const { user, setAuth, accessToken, refreshToken } = useAuthStore();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        fullName: user.fullName || '',
        email: user.email || '',
      });
    }
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await userApi.updateProfile(form);
      if (accessToken && refreshToken) {
        setAuth(data, accessToken, refreshToken);
      }
      toast.success('Cập nhật hồ sơ thành công!');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Cập nhật thất bại');
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  return (
    <div style={{ maxWidth: 600 }}>
      <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, marginBottom: 24 }}>Hồ sơ cá nhân</h1>

      <div className="card" style={{ padding: 32 }}>
        <div style={{ display: 'flex', gap: 24, alignItems: 'center', marginBottom: 32, paddingBottom: 24, borderBottom: '1px solid var(--border)' }}>
          <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'linear-gradient(135deg, var(--accent), #e040fb)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, fontWeight: 800, color: 'white' }}>
            {user.fullName[0]?.toUpperCase()}
          </div>
          <div>
            <p style={{ fontWeight: 700, fontSize: 20, color: 'var(--text-primary)', marginBottom: 4 }}>{user.fullName}</p>
            <p style={{ fontSize: 14, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={16} color="var(--green)" /> Tài khoản đã xác thực
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <label className="label">Số điện thoại</label>
            <div style={{ position: 'relative' }}>
              <Phone size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input className="input" value={user.phone} disabled style={{ paddingLeft: 42, background: 'var(--bg-secondary)', cursor: 'not-allowed', color: 'var(--text-muted)' }} />
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>Số điện thoại dùng để đăng nhập, không thể thay đổi.</p>
          </div>

          <div>
            <label className="label">Họ và tên</label>
            <div style={{ position: 'relative' }}>
              <User size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input className="input" value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} style={{ paddingLeft: 42 }} required />
            </div>
          </div>

          <div>
            <label className="label">Email (Tùy chọn)</label>
            <div style={{ position: 'relative' }}>
              <Mail size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input className="input" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} style={{ paddingLeft: 42 }} />
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>Dùng để nhận hóa đơn và thông báo đơn hàng.</p>
          </div>

          <button type="submit" disabled={loading} className="btn-primary" style={{ width: 140, marginTop: 12 }}>
            {loading ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </form>
      </div>
    </div>
  );
}
