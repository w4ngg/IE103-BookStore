'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore, useCartStore } from '@/lib/store';
import { cartApi, orderApi, voucherApi, userApi, walletApi } from '@/lib/api';
import { formatPrice } from '@/lib/constants';
import { Truck, MapPin, CreditCard, Wallet as WalletIcon, CheckCircle2, ChevronRight, Tags } from 'lucide-react';
import toast from 'react-hot-toast';

export default function CheckoutPage() {
  const router = useRouter();
  const { user, isLoggedIn } = useAuthStore();
  const { setCount } = useCartStore();

  const [cart, setCart] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [placingOrder, setPlacingOrder] = useState(false);

  const [form, setForm] = useState({
    recipientName: user?.fullName || '',
    recipientPhone: user?.phone || '',
    recipientEmail: user?.email || '',
    province: '',
    district: '',
    ward: '',
    streetAddress: '',
    customerNote: '',
  });

  const [addresses, setAddresses] = useState<any[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('new');
  const [saveAddress, setSaveAddress] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'vnpay' | 'wallet'>('cod');
  const [wallet, setWallet] = useState<any>(null);
  const [walletLoading, setWalletLoading] = useState(false);

  // Vouchers
  const [vouchers, setVouchers] = useState<any[]>([]);
  const [selectedProductVoucher, setSelectedProductVoucher] = useState<any>(null);
  const [selectedShippingVoucher, setSelectedShippingVoucher] = useState<any>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [cartRes, voucherRes] = await Promise.all([
        cartApi.get(),
        voucherApi.available(),
      ]);
      const cartData = cartRes.data;
      if (!cartData || !cartData.items || cartData.items.length === 0) {
        toast('Giỏ hàng trống!');
        router.push('/cart');
        return;
      }
      setCart(cartData);
      setVouchers(voucherRes.data || []);

      const loggedIn = useAuthStore.getState().isLoggedIn;
      if (loggedIn) {
        try {
          const [addrRes, walletRes] = await Promise.all([
            userApi.getAddresses(),
            walletApi.get().catch(() => null),
          ]);
          setAddresses(addrRes.data);
          if (walletRes?.data?.wallet) setWallet(walletRes.data.wallet);
          const defaultAddr = addrRes.data.find((a: any) => a.isDefault) || addrRes.data[0];
          if (defaultAddr) {
            setSelectedAddressId(defaultAddr._id);
            setForm(prev => ({
              ...prev,
              recipientName: defaultAddr.recipientName,
              recipientPhone: defaultAddr.phone,
              province: defaultAddr.province,
              district: defaultAddr.district,
              ward: defaultAddr.ward,
              streetAddress: defaultAddr.streetAddress,
            }));
          }
        } catch (e) {
          console.error("Lỗi lấy địa chỉ", e);
        }
      }

      setLoading(false);
    } catch (err) {
      toast.error('Lỗi khi tải dữ liệu thanh toán');
      router.push('/cart');
    }
  };

  const refreshWallet = async () => {
    if (!isLoggedIn) return;
    setWalletLoading(true);
    try {
      const { data } = await walletApi.get();
      setWallet(data.wallet);
    } catch (err) {
      console.error('Lỗi lấy ví', err);
      setWallet(null);
    } finally {
      setWalletLoading(false);
    }
  };

  const handleAddressChange = (id: string) => {
    setSelectedAddressId(id);
    if (id === 'new') {
      setForm({ ...form, recipientName: user?.fullName || '', recipientPhone: user?.phone || '', province: '', district: '', ward: '', streetAddress: '' });
    } else {
      const addr = addresses.find(a => a._id === id);
      if (addr) {
        setForm({
          ...form,
          recipientName: addr.recipientName,
          recipientPhone: addr.phone,
          province: addr.province,
          district: addr.district,
          ward: addr.ward,
          streetAddress: addr.streetAddress,
        });
      }
    }
  };

  const handlePlaceOrder = async () => {
    const fullAddress = `${form.streetAddress}, ${form.ward}, ${form.district}, ${form.province}`;
    if (!form.recipientName || !form.recipientPhone || !form.province || !form.district || !form.ward || !form.streetAddress) {
      return toast.error('Vui lòng nhập đầy đủ thông tin giao hàng');
    }
    if (!isLoggedIn && paymentMethod === 'vnpay' && !form.recipientEmail) {
      return toast.error('Khách vãng lai thanh toán qua VNPAY cần nhập email để nhận hóa đơn/hoàn tiền');
    }
    if (paymentMethod === 'wallet') {
      if (!wallet) return toast.error('Không thể tải thông tin ví. Vui lòng thử lại.');
      if (walletTotalBalance < totalAmount) return toast.error('Số dư ví không đủ để thanh toán đơn hàng này');
    }

    setPlacingOrder(true);
    try {
      // Save address if requested
      if (isLoggedIn && selectedAddressId === 'new' && saveAddress) {
        try {
          await userApi.createAddress({
            recipientName: form.recipientName,
            phone: form.recipientPhone,
            province: form.province,
            district: form.district,
            ward: form.ward,
            streetAddress: form.streetAddress,
            label: 'Địa chỉ giao hàng',
          });
        } catch (addrErr) {
          console.error('Không thể lưu địa chỉ:', addrErr);
        }
      }
      const payload = {
        ...form,
        recipientAddress: fullAddress,
        paymentMethod,
        productVoucherCode: selectedProductVoucher?.code || undefined,
        shippingVoucherCode: selectedShippingVoucher?.code || undefined,
      };
      const res = await orderApi.checkout(payload);

      setCount(0); // Clear cart badge

      if (paymentMethod === 'vnpay') {
        // Simulate VNPAY success
        toast.success('Đang chuyển hướng đến VNPAY...');
        setTimeout(() => {
          toast.success('Thanh toán VNPAY thành công (Mô phỏng)!');
          router.push(`/checkout/success?orderCode=${res.data.order.orderCode}`);
        }, 1500);
      } else {
        toast.success(res.data.message || 'Đặt hàng thành công!');
        router.push(`/checkout/success?orderCode=${res.data.order.orderCode}`);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Lỗi khi đặt hàng');
    } finally {
      setPlacingOrder(false);
    }
  };

  if (loading) return <div className="container-main" style={{ paddingTop: 40, textAlign: 'center' }}>Đang tải thông tin...</div>;

  // Calculate totals
  let subtotal = 0;
  cart.items.forEach((item: any) => {
    subtotal += (item.bookId?.finalPrice || 0) * item.quantity;
  });

  let productDiscount = 0;
  if (selectedProductVoucher) {
    if (selectedProductVoucher.discountType === 'percent') {
      productDiscount = Math.round((subtotal * selectedProductVoucher.discountValue) / 100);
      if (selectedProductVoucher.maxDiscountAmount) {
        productDiscount = Math.min(productDiscount, selectedProductVoucher.maxDiscountAmount);
      }
    } else {
      productDiscount = selectedProductVoucher.discountValue;
    }
  }

  const shippingFee = 30000;
  let shippingDiscount = 0;
  if (selectedShippingVoucher) {
    if (selectedShippingVoucher.discountType === 'percent') {
      shippingDiscount = Math.round((shippingFee * selectedShippingVoucher.discountValue) / 100);
      if (selectedShippingVoucher.maxDiscountAmount) {
        shippingDiscount = Math.min(shippingDiscount, selectedShippingVoucher.maxDiscountAmount);
      }
    } else {
      shippingDiscount = Math.min(shippingFee, selectedShippingVoucher.discountValue);
    }
  }

  const A = subtotal - productDiscount;
  let membershipDiscount = 0;
  if (isLoggedIn && user) {
    const tier = user.membershipTier;
    const p = tier === 'kim_cuong' ? 10 : tier === 'vang' ? 5 : tier === 'bac' ? 2 : 0;
    membershipDiscount = Math.round((A * p) / 100);
  }

  const totalAmount = A - membershipDiscount + (shippingFee - shippingDiscount);
  const walletPrincipalBalance = wallet?.principalBalance || 0;
  const walletBonusBalance = wallet?.bonusBalance || 0;
  const walletTotalBalance = walletPrincipalBalance + walletBonusBalance;
  const walletInsufficient = paymentMethod === 'wallet' && wallet && walletTotalBalance < totalAmount;

  return (
    <div className="container-main" style={{ paddingTop: 40, paddingBottom: 80 }}>
      <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 32, marginBottom: 32 }}>Thanh toán</h1>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 32, alignItems: 'start' }}>

        {/* Left Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

          {/* Shipping Info */}
          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
              <MapPin color="var(--accent)" />
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>Thông tin giao hàng</h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {isLoggedIn && (
                <div style={{ marginBottom: 8 }}>
                  <label className="label" style={{ fontWeight: 700, marginBottom: 12 }}>Chọn địa chỉ nhận hàng</label>
                  <div className="hide-scrollbar" style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 8, scrollSnapType: 'x mandatory' }}>
                    
                    {/* New Address Card */}
                    <div 
                      onClick={() => handleAddressChange('new')}
                      style={{
                        minWidth: 180,
                        padding: 16,
                        borderRadius: 12,
                        border: selectedAddressId === 'new' ? '2px solid var(--accent)' : '1px solid var(--border)',
                        background: selectedAddressId === 'new' ? 'rgba(100,108,255,0.05)' : 'var(--bg-secondary)',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        alignItems: 'center',
                        textAlign: 'center',
                        gap: 8,
                        transition: 'all 0.2s'
                      }}
                      className="hover:border-[var(--accent)]"
                    >
                      <span style={{ fontSize: 24 }}>➕</span>
                      <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-primary)' }}>Địa chỉ mới</span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Tự nhập thông tin giao hàng</span>
                    </div>

                    {/* Saved Address Cards */}
                    {addresses.map(addr => (
                      <div
                        key={addr._id}
                        onClick={() => handleAddressChange(addr._id)}
                        style={{
                          minWidth: 240,
                          maxWidth: 240,
                          padding: 16,
                          borderRadius: 12,
                          border: selectedAddressId === addr._id ? '2px solid var(--accent)' : '1px solid var(--border)',
                          background: selectedAddressId === addr._id ? 'rgba(100,108,255,0.05)' : 'var(--bg-secondary)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                          position: 'relative',
                          transition: 'all 0.2s'
                        }}
                        className="hover:border-[var(--accent)]"
                      >
                        {selectedAddressId === addr._id && (
                          <div style={{ position: 'absolute', top: 12, right: 12, color: 'var(--accent)' }}>
                            <CheckCircle2 size={16} fill="var(--accent)" color="white" />
                          </div>
                        )}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 100 }}>
                            {addr.recipientName}
                          </span>
                          {addr.label && (
                            <span style={{ fontSize: 10, background: 'var(--accent)', color: 'white', padding: '2px 6px', borderRadius: 4, fontWeight: 700, textTransform: 'uppercase' }}>
                              {addr.label}
                            </span>
                          )}
                          {addr.isDefault && (
                            <span style={{ fontSize: 10, background: 'rgba(16,185,129,0.15)', color: '#10b981', padding: '2px 6px', borderRadius: 4, fontWeight: 700 }}>
                              Mặc định
                            </span>
                          )}
                        </div>
                        <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: 0, fontWeight: 600 }}>📞 {addr.phone}</p>
                        <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: 0, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', lineHeight: 1.4 }}>
                          {addr.streetAddress}, {addr.ward}, {addr.district}, {addr.province}
                        </p>
                      </div>
                    ))}

                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label className="label">Họ tên người nhận <span style={{ color: 'red' }}>*</span></label>
                  <input className="input" disabled={selectedAddressId !== 'new'} value={form.recipientName} onChange={e => setForm({ ...form, recipientName: e.target.value })} placeholder="Nguyễn Văn A" />
                </div>
                <div>
                  <label className="label">Số điện thoại <span style={{ color: 'red' }}>*</span></label>
                  <input className="input" disabled={selectedAddressId !== 'new'} value={form.recipientPhone} onChange={e => setForm({ ...form, recipientPhone: e.target.value })} placeholder="0912345678" />
                </div>
              </div>

              <div>
                <label className="label">Email {!isLoggedIn && <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>(Bắt buộc nếu chọn VNPAY)</span>}</label>
                <input className="input" type="email" value={form.recipientEmail} onChange={e => setForm({ ...form, recipientEmail: e.target.value })} placeholder="email@example.com" />
              </div>

              <div>
                <label className="label">Tỉnh / Thành phố <span style={{ color: 'red' }}>*</span></label>
                <input className="input" disabled={selectedAddressId !== 'new'} value={form.province} onChange={e => setForm({ ...form, province: e.target.value })} placeholder="VD: Hồ Chí Minh" />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label className="label">Quận / Huyện <span style={{ color: 'red' }}>*</span></label>
                  <input className="input" disabled={selectedAddressId !== 'new'} value={form.district} onChange={e => setForm({ ...form, district: e.target.value })} placeholder="VD: Quận 1" />
                </div>
                <div>
                  <label className="label">Phường / Xã <span style={{ color: 'red' }}>*</span></label>
                  <input className="input" disabled={selectedAddressId !== 'new'} value={form.ward} onChange={e => setForm({ ...form, ward: e.target.value })} placeholder="VD: Phường Bến Nghé" />
                </div>
              </div>

              <div>
                <label className="label">Địa chỉ cụ thể (Số nhà, tên đường) <span style={{ color: 'red' }}>*</span></label>
                <input className="input" disabled={selectedAddressId !== 'new'} value={form.streetAddress} onChange={e => setForm({ ...form, streetAddress: e.target.value })} placeholder="VD: 123 Đường Lê Lợi" />
              </div>

              {isLoggedIn && selectedAddressId === 'new' && (
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, cursor: 'pointer', userSelect: 'none' }}>
                  <input type="checkbox" checked={saveAddress} onChange={e => setSaveAddress(e.target.checked)} style={{ width: 16, height: 16 }} />
                  <span style={{ fontSize: 14, color: 'var(--text-secondary)', fontWeight: 500 }}>Lưu địa chỉ này vào sổ địa chỉ cho lần mua hàng sau</span>
                </label>
              )}

              <div>
                <label className="label">Ghi chú cho đơn hàng (không bắt buộc)</label>
                <textarea className="input" value={form.customerNote} onChange={e => setForm({ ...form, customerNote: e.target.value })} rows={2} placeholder="Ví dụ: Giao giờ hành chính" />
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
              <CreditCard color="var(--accent)" />
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>Phương thức thanh toán</h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 16, border: paymentMethod === 'cod' ? '2px solid var(--accent)' : '1px solid var(--border)', borderRadius: 12, cursor: 'pointer', background: paymentMethod === 'cod' ? 'rgba(100,108,255,0.05)' : 'var(--bg-secondary)' }}>
                <input type="radio" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')} style={{ width: 18, height: 18 }} />
                <Truck size={20} color="var(--text-secondary)" />
                <div style={{ flex: 1 }}>
                  <p style={{ fontWeight: 600 }}>Thanh toán khi nhận hàng (COD)</p>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Thanh toán bằng tiền mặt khi giao hàng</p>
                </div>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 16, border: paymentMethod === 'vnpay' ? '2px solid var(--accent)' : '1px solid var(--border)', borderRadius: 12, cursor: 'pointer', background: paymentMethod === 'vnpay' ? 'rgba(100,108,255,0.05)' : 'var(--bg-secondary)' }}>
                <input type="radio" checked={paymentMethod === 'vnpay'} onChange={() => setPaymentMethod('vnpay')} style={{ width: 18, height: 18 }} />
                <CreditCard size={20} color="#005BAA" />
                <div style={{ flex: 1 }}>
                  <p style={{ fontWeight: 600 }}>Thanh toán qua VNPAY</p>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Hỗ trợ thẻ ATM, Visa, MasterCard, QR Pay</p>
                </div>
              </label>

              {isLoggedIn && (
                <label style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 16, border: paymentMethod === 'wallet' ? '2px solid var(--accent)' : '1px solid var(--border)', borderRadius: 12, cursor: 'pointer', background: paymentMethod === 'wallet' ? 'rgba(100,108,255,0.05)' : 'var(--bg-secondary)' }}>
                  <input type="radio" checked={paymentMethod === 'wallet'} onChange={() => { setPaymentMethod('wallet'); refreshWallet(); }} style={{ width: 18, height: 18 }} />
                  <WalletIcon size={20} color="#e040fb" />
                  <div style={{ flex: 1 }}>
                    <p style={{ fontWeight: 600 }}>Thanh toán bằng Ví BookStore</p>
                    <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Ưu tiên trừ số dư thưởng trước</p>
                    {paymentMethod === 'wallet' && (
                      <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
                        <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
                          <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Tổng ví</p>
                          <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                            {walletLoading ? 'Đang tải...' : wallet ? formatPrice(walletTotalBalance) : 'Chưa có ví'}
                          </p>
                        </div>
                        <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
                          <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Tiền gốc</p>
                          <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{walletLoading ? '...' : formatPrice(walletPrincipalBalance)}</p>
                        </div>
                        <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-primary)', border: '1px solid var(--border)' }}>
                          <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Tiền thưởng</p>
                          <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)' }}>{walletLoading ? '...' : formatPrice(walletBonusBalance)}</p>
                        </div>
                        {walletInsufficient && (
                          <p style={{ gridColumn: '1 / -1', fontSize: 12, color: 'var(--red)', fontWeight: 600 }}>
                            Số dư ví không đủ để thanh toán đơn hàng này.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </label>
              )}
            </div>
          </div>

        </div>

        {/* Right Column: Summary */}
        <div style={{ position: 'sticky', top: 90 }}>
          <div className="card" style={{ padding: 24, marginBottom: 24 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 20 }}>Sản phẩm ({cart.items.length})</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxHeight: 300, overflowY: 'auto', paddingRight: 8 }}>
              {cart.items.map((item: any) => (
                <div key={item._id} style={{ display: 'flex', gap: 12 }}>
                  {item.bookId?.coverImageUrl ? (
                    <img src={item.bookId.coverImageUrl} alt={item.bookId.title} style={{ width: 60, height: 80, objectFit: 'cover', borderRadius: 8 }} />
                  ) : (
                    <div style={{ width: 60, height: 80, background: 'var(--bg-secondary)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 }}>📚</div>
                  )}
                  <div style={{ flex: 1 }}>
                    <p style={{ fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                      {item.bookId?.title || 'Sản phẩm đã bị xóa khỏi hệ thống'}
                    </p>
                    <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>SL: {item.quantity}</p>
                    <p style={{ fontWeight: 700, color: 'var(--accent)', marginTop: 4 }}>{formatPrice(item.bookId?.finalPrice || 0)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card" style={{ padding: 24 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 20 }}>Chi tiết thanh toán</h2>

            {/* Vouchers Select */}
            <div style={{ marginBottom: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text-secondary)' }}>Voucher Sản Phẩm</p>
                <select className="input" value={selectedProductVoucher?.code || ''} onChange={e => setSelectedProductVoucher(vouchers.find(v => v.code === e.target.value) || null)}>
                  <option value="">Không sử dụng voucher</option>
                  {vouchers.filter(v => v.type === 'product' && subtotal >= v.minOrderValue).map(v => (
                    <option key={v._id} value={v.code}>{v.code} - Giảm {v.discountType === 'percent' ? `${v.discountValue}%` : formatPrice(v.discountValue)}</option>
                  ))}
                </select>
              </div>

              <div>
                <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text-secondary)' }}>Voucher Vận Chuyển</p>
                <select className="input" value={selectedShippingVoucher?.code || ''} onChange={e => setSelectedShippingVoucher(vouchers.find(v => v.code === e.target.value) || null)}>
                  <option value="">Không sử dụng voucher</option>
                  {vouchers.filter(v => v.type === 'shipping' && subtotal >= v.minOrderValue).map(v => (
                    <option key={v._id} value={v.code}>{v.code} - Giảm {v.discountType === 'percent' ? `${v.discountValue}%` : formatPrice(v.discountValue)}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 16, borderBottom: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                <span>Tổng tiền hàng:</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              {productDiscount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--green)' }}>
                  <span>Giảm giá voucher:</span>
                  <span>-{formatPrice(productDiscount)}</span>
                </div>
              )}
              {membershipDiscount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--orange)' }}>
                  <span>Chiết khấu hạng TV:</span>
                  <span>-{formatPrice(membershipDiscount)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                <span>Phí vận chuyển:</span>
                <span>{formatPrice(shippingFee)}</span>
              </div>
              {shippingDiscount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--green)' }}>
                  <span>Miễn phí vận chuyển:</span>
                  <span>-{formatPrice(shippingDiscount)}</span>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, marginBottom: 24 }}>
              <span style={{ fontWeight: 700 }}>Tổng thanh toán:</span>
              <span style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--accent)' }}>
                {formatPrice(totalAmount)}
              </span>
            </div>

            <button
              onClick={handlePlaceOrder}
              disabled={placingOrder}
              className="btn-primary"
              style={{ width: '100%', height: 48, fontSize: 16, justifyContent: 'center' }}>
              {placingOrder ? 'Đang xử lý...' : 'ĐẶT HÀNG'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
