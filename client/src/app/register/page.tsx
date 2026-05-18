'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Phone, Lock, User, BookOpen } from 'lucide-react';
import { authApi } from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import toast from 'react-hot-toast';

const CATEGORIES = ['Văn học VN', 'Văn học nước ngoài', 'Kinh tế', 'Self-help', 'Thiếu nhi', 'Manga'];

export default function RegisterPage() {
  const router = useRouter();
  const { setAuth } = useAuthStore();
  const [form, setForm] = useState({ phone: '', password: '', fullName: '' });
  const [prefs, setPrefs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const togglePref = (cat: string) =>
    setPrefs(p => p.includes(cat) ? p.filter(c => c !== cat) : p.length < 5 ? [...p, cat] : p);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password.length < 8) return toast.error('Mật khẩu ít nhất 8 ký tự');
    if (prefs.length === 0) return toast.error('Vui lòng chọn ít nhất 1 sở thích');
    setLoading(true);
    try {
      const { data } = await authApi.register({ ...form, preferences: prefs });
      setAuth(data.user, data.accessToken, data.refreshToken);
      toast.success('Đăng ký thành công! Chào mừng bạn đến BookStore 🎉');
      router.push('/');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Đăng ký thất bại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '90vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 24px' }}>
      <div style={{ width: '100%', maxWidth: 460 }}>
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 60, height: 60, borderRadius: 18, background: 'linear-gradient(135deg, var(--accent), #e040fb)', marginBottom: 16 }}>
            <BookOpen size={28} color="white" />
          </div>
          <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 28, color: 'var(--text-primary)', marginBottom: 8 }}>Tạo tài khoản</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 15 }}>Tham gia BookStore và nhận nhiều ưu đãi!</p>
        </div>

        <div className="card" style={{ padding: 32 }}>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div>
              <label className="label">Họ và tên</label>
              <div style={{ position: 'relative' }}>
                <User size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input className="input" placeholder="Nguyễn Văn A" value={form.fullName}
                  onChange={e => setForm({ ...form, fullName: e.target.value })}
                  style={{ paddingLeft: 42 }} required />
              </div>
            </div>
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
              <label className="label">Mật khẩu (ít nhất 8 ký tự)</label>
              <div style={{ position: 'relative' }}>
                <Lock size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input className="input" type="password" placeholder="••••••••" value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  style={{ paddingLeft: 42 }} required minLength={8} />
              </div>
            </div>

            <div>
              <label className="label">Sở thích thể loại sách (chọn 1-5)</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {CATEGORIES.map(cat => (
                  <button key={cat} type="button" onClick={() => togglePref(cat)}
                    style={{
                      padding: '8px 14px', borderRadius: 20, fontSize: 13, fontWeight: 600,
                      border: '1px solid', cursor: 'pointer', transition: 'all 0.2s',
                      background: prefs.includes(cat) ? 'var(--accent)' : 'var(--bg-secondary)',
                      borderColor: prefs.includes(cat) ? 'var(--accent)' : 'var(--border-hover)',
                      color: prefs.includes(cat) ? 'white' : 'var(--text-secondary)',
                    }}>
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}>
              {loading ? 'Đang tạo tài khoản...' : 'Đăng ký'}
            </button>
          </form>

          <div className="divider" />
          <p style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: 14 }}>
            Đã có tài khoản?{' '}
            <Link href="/login" style={{ color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}>Đăng nhập</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
