'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Phone, Lock, Eye, EyeOff, BookOpen } from 'lucide-react';
import { authApi } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [form, setForm] = useState({ phone: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await authApi.login(form.phone, form.password);
      setAuth(data.user, data.accessToken, data.refreshToken);
      toast.success(`Chào mừng, ${data.user.fullName}! 👋`);
      router.push('/');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Đăng nhập thất bại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '90vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 24px' }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 60, height: 60, borderRadius: 18, background: 'linear-gradient(135deg, var(--accent), #e040fb)', marginBottom: 16 }}>
            <BookOpen size={28} color="white" />
          </div>
          <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 28, color: 'var(--text-primary)', marginBottom: 8 }}>Đăng nhập</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 15 }}>Chào mừng quay lại BookStore!</p>
        </div>

        <div className="card" style={{ padding: 32 }}>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div>
              <label className="label">Số điện thoại</label>
              <div style={{ position: 'relative' }}>
                <Phone size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input className="input" type="tel" placeholder="0912345678" value={form.phone}
                  onChange={e => setForm({ ...form, phone: e.target.value })}
                  style={{ paddingLeft: 42 }} required />
              </div>
            </div>

            <div>
              <label className="label">Mật khẩu</label>
              <div style={{ position: 'relative' }}>
                <Lock size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input className="input" type={showPass ? 'text' : 'password'} placeholder="••••••••" value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  style={{ paddingLeft: 42, paddingRight: 42 }} required />
                <button type="button" onClick={() => setShowPass(!showPass)}
                  style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}>
              {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </button>
          </form>

          <div className="divider" />

          <p style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: 14 }}>
            Chưa có tài khoản?{' '}
            <Link href="/register" style={{ color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}>Đăng ký ngay</Link>
          </p>

          {/* Test accounts */}
          <div style={{ marginTop: 20, padding: 16, background: 'var(--bg-secondary)', borderRadius: 12, fontSize: 12, color: 'var(--text-muted)' }}>
            <p style={{ fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>🧪 Tài khoản test:</p>
            {[
              { phone: '0910000001', label: 'Thân thiết' },
              { phone: '0910000003', label: 'Vàng (có ví)' },
              { phone: '0910000004', label: 'Kim Cương' },
              { phone: '0900000001', label: 'Admin (Lập phiếu)' },
              { phone: '0900000000', label: 'Super Admin (Duyệt)' },
            ].map(acc => (
              <button key={acc.phone} onClick={() => setForm({ phone: acc.phone, password: '123456' })}
                style={{ display: 'block', color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', marginBottom: 4, fontSize: 12 }}>
                {acc.phone} ({acc.label}) — pass: 123456
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
