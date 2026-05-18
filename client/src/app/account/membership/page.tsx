'use client';
import { useState, useEffect } from 'react';
import { Crown, Star, ShieldCheck, Gem } from 'lucide-react';
import { userApi } from '@/lib/api';
import toast from 'react-hot-toast';

export default function MembershipPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await userApi.getMembership();
        setData(res.data);
      } catch (error) {
        toast.error('Lỗi khi tải thông tin thành viên');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <div>Đang tải...</div>;
  if (!data) return null;

  const { points, currentTier, nextTier, pointsToNext } = data;

  const getTierIcon = (tierName: string) => {
    switch (tierName) {
      case 'than_thiet': return <Star size={40} color="#7f8c8d" />;
      case 'bac': return <ShieldCheck size={40} color="#bdc3c7" />;
      case 'vang': return <Crown size={40} color="#f1c40f" />;
      case 'kim_cuong': return <Gem size={40} color="#9b59b6" />;
      default: return <Star size={40} color="#7f8c8d" />;
    }
  };

  const getTierColor = (tierName: string) => {
    switch (tierName) {
      case 'than_thiet': return 'linear-gradient(135deg, #95a5a6, #7f8c8d)';
      case 'bac': return 'linear-gradient(135deg, #ecf0f1, #bdc3c7)';
      case 'vang': return 'linear-gradient(135deg, #f1c40f, #f39c12)';
      case 'kim_cuong': return 'linear-gradient(135deg, #9b59b6, #8e44ad)';
      default: return 'var(--bg-secondary)';
    }
  };

  const progressPercent = nextTier
    ? ((points - currentTier.min) / (nextTier.min - currentTier.min)) * 100
    : 100;

  return (
    <div>
      <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, marginBottom: 24 }}>Thành viên & Điểm thưởng</h1>

      {/* Current Tier Card */}
      <div className="card" style={{
        background: getTierColor(currentTier.name),
        color: currentTier.name === 'bac' ? '#2c3e50' : 'white',
        padding: '32px 40px',
        marginBottom: 32,
        boxShadow: '0 10px 30px rgba(0,0,0,0.1)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <p style={{ fontSize: 14, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1, opacity: 0.9 }}>Hạng hiện tại</p>
            <h2 style={{ fontFamily: '"Inter", sans-serif', fontSize: 36, fontWeight: 800, margin: '8px 0' }}>{currentTier.label}</h2>
            <p style={{ fontSize: 16, fontWeight: 500 }}>Điểm tích lũy: <span style={{ fontWeight: 800, fontSize: 20 }}>{points}</span></p>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.2)', padding: 20, borderRadius: '50%' }}>
            {getTierIcon(currentTier.name)}
          </div>
        </div>

        {nextTier && (
          <div style={{ marginTop: 32 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 14, fontWeight: 600 }}>
              <span>{currentTier.label}</span>
              <span>{nextTier.label}</span>
            </div>
            <div style={{ height: 8, background: 'rgba(255,255,255,0.3)', borderRadius: 4, overflow: 'hidden' }}>
              <div style={{ height: '100%', background: currentTier.name === 'bac' ? '#2c3e50' : 'white', width: `${Math.min(100, Math.max(0, progressPercent))}%`, borderRadius: 4 }} />
            </div>
            <p style={{ marginTop: 12, fontSize: 14, fontWeight: 500, textAlign: 'right' }}>
              Cần thêm <strong>{pointsToNext} điểm</strong> để lên hạng {nextTier.label}
            </p>
          </div>
        )}
      </div>

      {/* Benefits */}
      <h2 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 20, marginBottom: 16 }}>Đặc quyền hạng {currentTier.label}</h2>
      <div className="card" style={{ padding: 24, marginBottom: 32 }}>
        <ul style={{ display: 'flex', flexDirection: 'column', gap: 16, listStyle: 'none', padding: 0 }}>
          <li style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 24, height: 24, borderRadius: '50%', background: 'rgba(46,213,115,0.1)', color: '#2ed573' }}>✓</span>
            <span>Chiết khấu tự động <strong>{currentTier.discount}%</strong> trên tổng đơn hàng.</span>
          </li>
          <li style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 24, height: 24, borderRadius: '50%', background: 'rgba(46,213,115,0.1)', color: '#2ed573' }}>✓</span>
            <span>Tích lũy 1 điểm cho mỗi 100.000đ mua hàng.</span>
          </li>
          {currentTier.name === 'vang' || currentTier.name === 'kim_cuong' ? (
            <li style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 24, height: 24, borderRadius: '50%', background: 'rgba(46,213,115,0.1)', color: '#2ed573' }}>✓</span>
              <span>Ưu tiên xử lý đơn hàng và hỗ trợ khách hàng VIP.</span>
            </li>
          ) : null}
        </ul>
      </div>

      {/* Rules */}
      <h2 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 20, marginBottom: 16 }}>Chính sách xét hạng</h2>
      <div className="card" style={{ padding: 24 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 14 }}>
          <thead>
            <tr style={{ borderBottom: '2px solid var(--border)', color: 'var(--text-secondary)' }}>
              <th style={{ padding: '12px 0' }}>Hạng</th>
              <th style={{ padding: '12px 0' }}>Điểm yêu cầu</th>
              <th style={{ padding: '12px 0' }}>Chiết khấu</th>
            </tr>
          </thead>
          <tbody>
            <tr style={{ borderBottom: '1px solid var(--border)' }}>
              <td style={{ padding: '16px 0', fontWeight: 600 }}>Thân thiết</td>
              <td>0 - 99</td>
              <td>0%</td>
            </tr>
            <tr style={{ borderBottom: '1px solid var(--border)' }}>
              <td style={{ padding: '16px 0', fontWeight: 600, color: '#95a5a6' }}>Bạc</td>
              <td>100 - 499</td>
              <td>2%</td>
            </tr>
            <tr style={{ borderBottom: '1px solid var(--border)' }}>
              <td style={{ padding: '16px 0', fontWeight: 600, color: '#f39c12' }}>Vàng</td>
              <td>500 - 1,999</td>
              <td>5%</td>
            </tr>
            <tr>
              <td style={{ padding: '16px 0', fontWeight: 600, color: '#9b59b6' }}>Kim Cương</td>
              <td>2,000+</td>
              <td>10%</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
