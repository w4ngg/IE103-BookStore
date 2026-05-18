'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Wallet as WalletIcon, ArrowDownCircle, ArrowUpCircle, Gift, RotateCcw, Plus, AlertCircle } from 'lucide-react';
import api from '@/lib/api';
import { useAuthStore } from '@/lib/store';
import { formatPrice, formatDate } from '@/lib/constants';
import toast from 'react-hot-toast';

export default function WalletPage() {
  const { isLoggedIn, user } = useAuthStore();
  const router = useRouter();
  const [wallet, setWallet] = useState<any>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [depositAmount, setDepositAmount] = useState<number | ''>('');
  const [promoCode, setPromoCode] = useState('');
  const [depositing, setDepositing] = useState(false);

  const fetchWallet = async () => {
    try {
      const { data } = await api.get('/wallet');
      setWallet(data.wallet);
      setTransactions(data.transactions || []);
    } catch (err: any) {
      if (err?.response?.status === 404) {
        toast.error('Tài khoản chưa được kích hoạt ví');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isLoggedIn) { router.push('/login'); return; }
    fetchWallet();
  }, [isLoggedIn, router]);

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!depositAmount || depositAmount < 50000) return toast.error('Số tiền nạp tối thiểu 50.000đ');
    setDepositing(true);
    try {
      const { data } = await api.post('/wallet/deposit', { amount: depositAmount, promoCode });
      if (data.bonusAmount > 0) {
        toast.success(`Nạp thành công! Bạn nhận được ${formatPrice(data.bonusAmount)} tiền thưởng 🎉`);
      } else {
        toast.success('Nạp tiền thành công!');
      }
      setDepositAmount('');
      setPromoCode('');
      fetchWallet();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Lỗi nạp tiền');
    } finally {
      setDepositing(false);
    }
  };

  const getTxIcon = (type: string) => {
    switch (type) {
      case 'deposit': return <ArrowDownCircle size={20} color="#10b981" />;
      case 'spend_principal': return <ArrowUpCircle size={20} color="#ef4444" />;
      case 'spend_bonus': return <ArrowUpCircle size={20} color="#ef4444" />;
      case 'bonus': return <Gift size={20} color="#8b5cf6" />;
      case 'refund': return <RotateCcw size={20} color="#3b82f6" />;
      default: return <WalletIcon size={20} />;
    }
  };

  const QUICK_AMOUNTS = [50000, 100000, 200000, 500000, 1000000];

  return (
    <div className="container-main" style={{ paddingTop: 40, paddingBottom: 80, maxWidth: 860 }}>
      <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 26, color: 'var(--text-primary)', marginBottom: 24 }}>
        <WalletIcon size={22} style={{ display: 'inline', marginRight: 8, color: 'var(--accent)' }} />
        Ví BookStore
      </h1>

      {loading ? (
        <div>
          <div className="skeleton" style={{ height: 200, borderRadius: 24, marginBottom: 32 }} />
          <div className="skeleton" style={{ height: 300, borderRadius: 16 }} />
        </div>
      ) : !wallet ? (
        <div style={{ textAlign: 'center', padding: '80px 20px', background: 'var(--bg-secondary)', borderRadius: 16 }}>
          <AlertCircle size={48} color="var(--text-muted)" style={{ margin: '0 auto 16px' }} />
          <p style={{ fontWeight: 700, fontSize: 18, color: 'var(--text-primary)', marginBottom: 8 }}>Chưa có ví</p>
          <p style={{ color: 'var(--text-muted)' }}>Tính năng ví sẽ tự động kích hoạt khi bạn thực hiện giao dịch đầu tiên.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 24, alignItems: 'start' }}>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {/* Wallet Card */}
            <div style={{
              borderRadius: 24, padding: 32, position: 'relative', overflow: 'hidden',
              background: 'linear-gradient(135deg, #1e1e2e 0%, #0f0f1a 100%)',
              border: '1px solid rgba(255,255,255,0.05)',
              boxShadow: '0 20px 40px rgba(0,0,0,0.4)',
            }}>
              {/* Decorative elements */}
              <div style={{ position: 'absolute', top: -50, right: -50, width: 200, height: 200, borderRadius: '50%', background: 'radial-gradient(circle, rgba(108,99,255,0.2) 0%, transparent 70%)' }} />
              <div style={{ position: 'absolute', bottom: -50, left: -50, width: 150, height: 150, borderRadius: '50%', background: 'radial-gradient(circle, rgba(224,64,251,0.15) 0%, transparent 70%)' }} />

              <div style={{ position: 'relative', zIndex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 32 }}>
                  <div>
                    <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 4 }}>Tổng số dư</p>
                    <p style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 40, color: 'white' }}>
                      {formatPrice(wallet.principalBalance + (wallet.bonusBalance || 0))}
                    </p>
                  </div>
                  <div style={{ width: 48, height: 48, borderRadius: 12, background: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(10px)' }}>
                    <WalletIcon size={24} color="white" />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 24 }}>
                  <div>
                    <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', marginBottom: 2 }}>Số dư chính</p>
                    <p style={{ fontWeight: 600, fontSize: 18, color: 'rgba(255,255,255,0.9)' }}>{formatPrice(wallet.principalBalance)}</p>
                  </div>
                  <div style={{ width: 1, background: 'rgba(255,255,255,0.1)' }} />
                  <div>
                    <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', marginBottom: 2 }}>Số dư thưởng</p>
                    <p style={{ fontWeight: 600, fontSize: 18, color: 'var(--accent)' }}>{formatPrice(wallet.bonusBalance || 0)}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Transactions History */}
            <div className="card" style={{ padding: 24 }}>
              <p style={{ fontWeight: 700, fontSize: 18, color: 'var(--text-primary)', marginBottom: 20 }}>Lịch sử giao dịch</p>

              {transactions.length === 0 ? (
                <p style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>Chưa có giao dịch nào</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {transactions.map(tx => (
                    <div key={tx._id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 16, borderBottom: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          {getTxIcon(tx.type)}
                        </div>
                        <div>
                          <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 15 }}>{tx.description || tx.paymentStatus}</p>
                          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{formatDate(tx.createdAt)}</p>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        {(() => {
                          const isExpense = ['spend_principal', 'spend_bonus', 'withdraw'].includes(tx.type);
                          return (
                            <p style={{ fontWeight: 800, fontSize: 15, color: isExpense ? 'var(--red)' : 'var(--green)' }}>
                              {!isExpense ? '+' : ''}
                              {formatPrice(tx.amount)}
                            </p>
                          );
                        })()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Deposit Sidebar */}
          <div className="card" style={{ padding: 24, position: 'sticky', top: 88 }}>
            <p style={{ fontWeight: 700, fontSize: 16, color: 'var(--text-primary)', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Plus size={18} color="var(--accent)" /> Nạp tiền
            </p>

            <form onSubmit={handleDeposit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label className="label">Nhập số tiền</label>
                <div style={{ position: 'relative' }}>
                  <input className="input" type="number" placeholder="50000" min={50000} step={10000}
                    value={depositAmount} onChange={e => setDepositAmount(e.target.value ? Number(e.target.value) : '')}
                    style={{ paddingRight: 40, fontSize: 18, fontWeight: 700 }} required />
                  <span style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontWeight: 600 }}>đ</span>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {QUICK_AMOUNTS.map(amt => (
                  <button key={amt} type="button" onClick={() => setDepositAmount(amt)}
                    style={{
                      padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600,
                      background: depositAmount === amt ? 'rgba(108,99,255,0.15)' : 'var(--bg-secondary)',
                      border: `1px solid ${depositAmount === amt ? 'var(--accent)' : 'var(--border)'}`,
                      color: depositAmount === amt ? 'var(--accent)' : 'var(--text-secondary)',
                      cursor: 'pointer', transition: 'all 0.2s',
                    }}>
                    {formatPrice(amt)}
                  </button>
                ))}
              </div>

              <div style={{ marginTop: 8 }}>
                <label className="label">Mã khuyến mãi (Nếu có)</label>
                <input
                  className="input"
                  type="text"
                  placeholder="VD: NAPVIMUAHE"
                  value={promoCode}
                  onChange={e => setPromoCode(e.target.value)}
                  style={{ textTransform: 'uppercase' }}
                />
              </div>

              <div style={{ padding: 12, borderRadius: 10, background: 'rgba(255,107,53,0.1)', border: '1px dashed rgba(255,107,53,0.3)', marginTop: 8 }}>
                <p style={{ fontSize: 12, color: 'var(--orange)', display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                  <Gift size={14} /> Mẹo nạp tiền
                </p>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.4 }}>
                  Nạp tiền ngay hôm nay để nhận các ưu đãi Bonus. Tiền thưởng có thể dùng để thanh toán đơn hàng.
                </p>
              </div>

              <button type="submit" disabled={depositing} className="btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}>
                {depositing ? 'Đang xử lý...' : 'Nạp tiền ngay'}
              </button>
            </form>
          </div>

        </div>
      )}
    </div>
  );
}
