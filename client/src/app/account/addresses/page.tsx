'use client';
import { useState, useEffect } from 'react';
import { MapPin, Plus, Trash2, Edit2, Star } from 'lucide-react';
import { userApi } from '@/lib/api';
import toast from 'react-hot-toast';

export default function AddressesPage() {
  const [addresses, setAddresses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const initialForm = {
    recipientName: '',
    phone: '',
    province: '',
    district: '',
    ward: '',
    streetAddress: '',
    label: 'Nhà riêng',
    isDefault: false
  };
  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchAddresses();
  }, []);

  const fetchAddresses = async () => {
    try {
      const { data } = await userApi.getAddresses();
      setAddresses(data);
    } catch (error) {
      toast.error('Lỗi khi tải danh sách địa chỉ');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (address?: any) => {
    if (address) {
      setEditingId(address._id);
      setForm({
        recipientName: address.recipientName,
        phone: address.phone,
        province: address.province,
        district: address.district,
        ward: address.ward,
        streetAddress: address.streetAddress,
        label: address.label || '',
        isDefault: address.isDefault
      });
    } else {
      setEditingId(null);
      setForm(initialForm);
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingId) {
        await userApi.updateAddress(editingId, form);
        toast.success('Cập nhật địa chỉ thành công');
      } else {
        await userApi.createAddress(form);
        toast.success('Thêm địa chỉ mới thành công');
      }
      setIsModalOpen(false);
      fetchAddresses();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Có lỗi xảy ra');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Bạn có chắc muốn xóa địa chỉ này?')) return;
    try {
      await userApi.deleteAddress(id);
      toast.success('Xóa địa chỉ thành công');
      fetchAddresses();
    } catch (error) {
      toast.error('Lỗi khi xóa địa chỉ');
    }
  };

  const handleSetDefault = async (address: any) => {
    try {
      await userApi.updateAddress(address._id, { ...address, isDefault: true });
      toast.success('Đã đặt làm địa chỉ mặc định');
      fetchAddresses();
    } catch (error) {
      toast.error('Lỗi khi cập nhật');
    }
  };

  if (loading) return <div>Đang tải...</div>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24 }}>Sổ địa chỉ</h1>
        <button onClick={() => handleOpenModal()} className="btn-primary" style={{ padding: '8px 16px', fontSize: 14 }}>
          <Plus size={16} style={{ marginRight: 6 }} /> Thêm địa chỉ mới
        </button>
      </div>

      <div style={{ display: 'grid', gap: 16 }}>
        {addresses.length === 0 ? (
          <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
            <MapPin size={48} style={{ margin: '0 auto 16px', opacity: 0.2 }} />
            <p>Bạn chưa lưu địa chỉ nào</p>
          </div>
        ) : (
          addresses.map((addr) => (
            <div key={addr._id} className="card" style={{ padding: 20, display: 'flex', gap: 20, border: addr.isDefault ? '1px solid var(--accent)' : '1px solid var(--border)' }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                  <span style={{ fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>{addr.recipientName}</span>
                  <span style={{ color: 'var(--text-muted)' }}>|</span>
                  <span style={{ color: 'var(--text-secondary)' }}>{addr.phone}</span>
                  {addr.isDefault && (
                    <span style={{ background: 'var(--accent)', color: 'white', padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Star size={10} fill="currentColor" /> Mặc định
                    </span>
                  )}
                  {addr.label && (
                    <span style={{ background: 'var(--bg-hover)', color: 'var(--text-secondary)', padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 600 }}>
                      {addr.label}
                    </span>
                  )}
                </div>
                <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.5 }}>
                  {addr.streetAddress}<br />
                  {addr.ward}, {addr.district}, {addr.province}
                </p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={() => handleOpenModal(addr)} style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 600 }}>
                    <Edit2 size={14} /> Sửa
                  </button>
                  <button onClick={() => handleDelete(addr._id)} style={{ background: 'none', border: 'none', color: 'var(--red)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 600 }}>
                    <Trash2 size={14} /> Xóa
                  </button>
                </div>
                {!addr.isDefault && (
                  <button onClick={() => handleSetDefault(addr)} className="btn-outline" style={{ padding: '4px 10px', fontSize: 12, marginTop: 'auto' }}>
                    Thiết lập mặc định
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {isModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="card fade-in" style={{ width: '100%', maxWidth: 500, padding: 32, maxHeight: '90vh', overflowY: 'auto' }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>
              {editingId ? 'Cập nhật địa chỉ' : 'Thêm địa chỉ mới'}
            </h2>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label className="label">Họ tên người nhận</label>
                  <input className="input" value={form.recipientName} onChange={e => setForm({ ...form, recipientName: e.target.value })} required />
                </div>
                <div>
                  <label className="label">Số điện thoại</label>
                  <input className="input" type="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} required />
                </div>
              </div>

              <div>
                <label className="label">Tỉnh / Thành phố</label>
                <input className="input" value={form.province} onChange={e => setForm({ ...form, province: e.target.value })} placeholder="VD: Hồ Chí Minh" required />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label className="label">Quận / Huyện</label>
                  <input className="input" value={form.district} onChange={e => setForm({ ...form, district: e.target.value })} placeholder="VD: Quận 1" required />
                </div>
                <div>
                  <label className="label">Phường / Xã</label>
                  <input className="input" value={form.ward} onChange={e => setForm({ ...form, ward: e.target.value })} placeholder="VD: Phường Bến Nghé" required />
                </div>
              </div>

              <div>
                <label className="label">Địa chỉ cụ thể (Số nhà, tên đường)</label>
                <input className="input" value={form.streetAddress} onChange={e => setForm({ ...form, streetAddress: e.target.value })} placeholder="VD: 123 Đường Lê Lợi" required />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label className="label">Loại địa chỉ</label>
                  <select className="input" value={form.label} onChange={e => setForm({ ...form, label: e.target.value })}>
                    <option value="Nhà riêng">Nhà riêng</option>
                    <option value="Công ty">Công ty</option>
                    <option value="Khác">Khác</option>
                  </select>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', paddingTop: 24 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 14 }}>
                    <input type="checkbox" checked={form.isDefault} onChange={e => setForm({ ...form, isDefault: e.target.checked })} style={{ width: 16, height: 16 }} />
                    Đặt làm mặc định
                  </label>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn-outline" style={{ background: 'none' }}>Hủy</button>
                <button type="submit" disabled={submitting} className="btn-primary">
                  {submitting ? 'Đang lưu...' : 'Lưu địa chỉ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
