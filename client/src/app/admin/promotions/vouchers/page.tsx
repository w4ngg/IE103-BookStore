'use client';
import { useEffect, useState } from 'react';
import { adminPromotionApi } from '@/lib/api';
import { formatPrice } from '@/lib/constants';
import { Plus, Trash2, Tag, Percent } from 'lucide-react';
import toast from 'react-hot-toast';

export default function VouchersPage() {
  const [vouchers, setVouchers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    code: '',
    name: '',
    description: '',
    type: 'product',
    discountType: 'percent',
    discountValue: '',
    maxDiscountAmount: '',
    minOrderValue: '',
    minMembershipTier: 'than_thiet',
    totalQuantity: '',
    maxUsesPerUser: '',
    validFrom: '',
    validTo: '',
  });

  const fetchVouchers = async () => {
    setLoading(true);
    try {
      const { data } = await adminPromotionApi.getVouchers();
      setVouchers(data || []);
    } catch (err) {
      toast.error('Lỗi tải danh sách voucher');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVouchers();
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm('Bạn có chắc muốn vô hiệu hóa voucher này?')) return;
    try {
      await adminPromotionApi.deleteVoucher(id);
      toast.success('Đã vô hiệu hóa');
      fetchVouchers();
    } catch (err) {
      toast.error('Lỗi khi xóa');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: any = {
        ...form,
        discountValue: Number(form.discountValue),
        minOrderValue: Number(form.minOrderValue) || 0,
        validFrom: new Date(form.validFrom),
        validTo: new Date(form.validTo),
      };
      if (form.maxDiscountAmount) payload.maxDiscountAmount = Number(form.maxDiscountAmount);
      if (form.totalQuantity) payload.totalQuantity = Number(form.totalQuantity);
      if (form.maxUsesPerUser) payload.maxUsesPerUser = Number(form.maxUsesPerUser);

      await adminPromotionApi.createVoucher(payload);
      toast.success('Tạo voucher thành công');
      setShowModal(false);
      fetchVouchers();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Lỗi tạo voucher');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--text-primary)', marginBottom: 4 }}>
            Quản lý Voucher
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Tạo và quản lý các mã giảm giá cho hệ thống</p>
        </div>
        <button className="btn-primary" onClick={() => setShowModal(true)} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Plus size={18} /> Thêm Voucher
        </button>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-secondary)', fontSize: 12, color: 'var(--text-muted)' }}>
              <th style={{ padding: '12px 16px', textAlign: 'left' }}>Mã / Tên</th>
              <th style={{ padding: '12px 16px', textAlign: 'left' }}>Loại</th>
              <th style={{ padding: '12px 16px', textAlign: 'left' }}>Mức giảm</th>
              <th style={{ padding: '12px 16px', textAlign: 'left' }}>Hạn sử dụng</th>
              <th style={{ padding: '12px 16px', textAlign: 'center' }}>Đã dùng</th>
              <th style={{ padding: '12px 16px', textAlign: 'center' }}>Trạng thái</th>
              <th style={{ padding: '12px 16px', textAlign: 'right' }}>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} style={{ padding: 40, textAlign: 'center' }}>Đang tải...</td></tr>
            ) : vouchers.length === 0 ? (
              <tr><td colSpan={7} style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Chưa có voucher nào</td></tr>
            ) : (
              vouchers.map(v => (
                <tr key={v._id} style={{ borderBottom: '1px solid var(--border)', opacity: v.isActive ? 1 : 0.5 }}>
                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ fontWeight: 700, color: 'var(--accent)' }}>{v.code}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{v.name}</div>
                  </td>
                  <td style={{ padding: '14px 16px', fontSize: 13 }}>
                    {v.type === 'product' ? 'Giảm sản phẩm' : v.type === 'shipping' ? 'Giảm phí ship' : 'Chiết khấu nạp ví'}
                  </td>
                  <td style={{ padding: '14px 16px', fontSize: 13, fontWeight: 600 }}>
                    {v.discountType === 'percent' ? `${v.discountValue}%` : formatPrice(v.discountValue)}
                  </td>
                  <td style={{ padding: '14px 16px', fontSize: 12, color: 'var(--text-muted)' }}>
                    {new Date(v.validFrom).toLocaleDateString()} - {new Date(v.validTo).toLocaleDateString()}
                  </td>
                  <td style={{ padding: '14px 16px', textAlign: 'center', fontSize: 13 }}>
                    {v.usedCount} {v.totalQuantity ? `/ ${v.totalQuantity}` : ''}
                  </td>
                  <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                    {v.isActive ? <span className="badge badge-new">Đang chạy</span> : <span className="badge" style={{ background: 'var(--bg-secondary)' }}>Đã tắt</span>}
                  </td>
                  <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                    {v.isActive && (
                      <button className="btn-outline" onClick={() => handleDelete(v._id)} style={{ padding: 6, color: 'var(--red)', borderColor: 'var(--red)' }}>
                        <Trash2 size={16} />
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ width: 600, maxHeight: '90vh', overflowY: 'auto', padding: 24 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 20 }}>Tạo Voucher mới</h2>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label className="label">Mã Code <span style={{ color: 'red' }}>*</span></label>
                  <input required className="input" placeholder="VD: SUMMER2025" value={form.code} onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })} />
                </div>
                <div>
                  <label className="label">Tên Voucher (hiển thị) <span style={{ color: 'red' }}>*</span></label>
                  <input required className="input" placeholder="Giảm 20% mùa hè" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label className="label">Loại Voucher</label>
                  <select className="input" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                    <option value="product">Giảm giá sản phẩm</option>
                    <option value="shipping">Giảm giá vận chuyển</option>
                    <option value="wallet_deposit">Chiết khấu khi nạp ví</option>
                  </select>
                </div>
                <div>
                  <label className="label">Hình thức giảm</label>
                  <select className="input" value={form.discountType} onChange={e => setForm({ ...form, discountType: e.target.value })}>
                    <option value="percent">Theo %</option>
                    <option value="fixed">Số tiền cố định</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label className="label">Mức giảm ({form.discountType === 'percent' ? '%' : 'VNĐ'}) <span style={{ color: 'red' }}>*</span></label>
                  <input required type="number" className="input" value={form.discountValue} onChange={e => setForm({ ...form, discountValue: e.target.value })} />
                </div>
                {form.discountType === 'percent' && (
                  <div>
                    <label className="label">Giảm tối đa (VNĐ)</label>
                    <input type="number" className="input" placeholder="Bỏ trống nếu không giới hạn" value={form.maxDiscountAmount} onChange={e => setForm({ ...form, maxDiscountAmount: e.target.value })} />
                  </div>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
                <div>
                  <label className="label">Đơn tối thiểu (VNĐ)</label>
                  <input type="number" className="input" value={form.minOrderValue} onChange={e => setForm({ ...form, minOrderValue: e.target.value })} />
                </div>
                <div>
                  <label className="label">Số lượng Voucher</label>
                  <input type="number" className="input" placeholder="Bỏ trống = Vô hạn" value={form.totalQuantity} onChange={e => setForm({ ...form, totalQuantity: e.target.value })} />
                </div>
                <div>
                  <label className="label">Mỗi user tối đa</label>
                  <input type="number" className="input" placeholder="Bỏ trống = Vô hạn" value={form.maxUsesPerUser} onChange={e => setForm({ ...form, maxUsesPerUser: e.target.value })} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label className="label">Từ ngày <span style={{ color: 'red' }}>*</span></label>
                  <input required type="datetime-local" className="input" value={form.validFrom} onChange={e => setForm({ ...form, validFrom: e.target.value })} />
                </div>
                <div>
                  <label className="label">Đến ngày <span style={{ color: 'red' }}>*</span></label>
                  <input required type="datetime-local" className="input" value={form.validTo} onChange={e => setForm({ ...form, validTo: e.target.value })} />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
                <button type="button" className="btn-outline" onClick={() => setShowModal(false)}>Hủy</button>
                <button type="submit" className="btn-primary">Tạo Voucher</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
