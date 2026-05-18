'use client';
import { useEffect, useState } from 'react';
import { adminSystemUsersApi } from '@/lib/api';
import toast from 'react-hot-toast';
import { ShieldAlert, ShieldCheck, UserPlus, Lock, Unlock, ArrowUpCircle, Phone, UserCircle } from 'lucide-react';
import { formatDate } from '@/lib/constants';
import { useAuthStore } from '@/lib/store';

export default function AdminUsersPage() {
  const { user: currentUser } = useAuthStore();
  const [admins, setAdmins] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ fullName: '', phone: '', password: '' });
  const [submitting, setSubmitting] = useState(false);

  const fetchAdmins = async () => {
    try {
      const { data } = await adminSystemUsersApi.getAll();
      setAdmins(data);
    } catch (err) {
      toast.error('Lỗi tải danh sách quản trị viên');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser?.role === 'super_admin') {
      fetchAdmins();
    }
  }, [currentUser]);

  const handleToggleStatus = async (id: string, currentStatus: boolean) => {
    if (id === currentUser?._id) {
      return toast.error('Bạn không thể tự khóa tài khoản của chính mình!');
    }
    if (!window.confirm(`Bạn có chắc muốn ${currentStatus ? 'Khóa' : 'Mở khóa'} quản trị viên này?`)) return;
    try {
      await adminSystemUsersApi.toggleStatus(id, !currentStatus);
      toast.success(currentStatus ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản');
      fetchAdmins();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Lỗi cập nhật trạng thái');
    }
  };

  const handleUpgradeRole = async (id: string) => {
    if (!window.confirm('Bạn có chắc muốn cấp quyền Super Admin cho tài khoản này? Hành động này không thể hoàn tác từ giao diện.')) return;
    try {
      await adminSystemUsersApi.upgradeRole(id);
      toast.success('Đã nâng cấp lên Super Admin');
      fetchAdmins();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Lỗi nâng cấp quyền');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await adminSystemUsersApi.create(formData);
      toast.success('Tạo quản trị viên thành công!');
      setShowModal(false);
      setFormData({ fullName: '', phone: '', password: '' });
      fetchAdmins();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Lỗi tạo quản trị viên');
    } finally {
      setSubmitting(false);
    }
  };

  // KHIÊN BẢO VỆ GIAO DIỆN NẾU KHÔNG PHẢI SUPER_ADMIN
  if (currentUser?.role !== 'super_admin') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '100px 20px', textAlign: 'center' }}>
        <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'rgba(239, 68, 68, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 24 }}>
          <ShieldAlert size={40} color="var(--red)" />
        </div>
        <h1 style={{ fontFamily: '"Inter", sans-serif', fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 12 }}>
          Bạn không có quyền truy cập
        </h1>
        <p style={{ color: 'var(--text-secondary)', maxWidth: 400, lineHeight: 1.6 }}>
          Khu vực này được bảo mật cấp cao nhất. Chỉ những tài khoản mang quyền <strong style={{ color: 'var(--blue)' }}>Super Admin</strong> (Chủ hệ thống) mới được phép xem và thao tác.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontFamily: '"Inter", sans-serif', fontWeight: 800, fontSize: 24, color: 'var(--text-primary)', marginBottom: 4 }}>
            Quản trị viên Hệ thống
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Tạo tài khoản và phân quyền cho nhân viên</p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <UserPlus size={18} /> Thêm Quản trị viên
        </button>
      </div>

      <div className="card" style={{ padding: 24 }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border)', color: 'var(--text-muted)', fontSize: 12, textTransform: 'uppercase' }}>
                <th style={{ padding: '16px', fontWeight: 600 }}>Tài khoản</th>
                <th style={{ padding: '16px', fontWeight: 600 }}>Chức vụ</th>
                <th style={{ padding: '16px', fontWeight: 600 }}>Ngày tham gia</th>
                <th style={{ padding: '16px', fontWeight: 600 }}>Trạng thái</th>
                <th style={{ padding: '16px', fontWeight: 600, textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} style={{ textAlign: 'center', padding: '40px 0' }}>Đang tải...</td></tr>
              ) : (
                admins.map(admin => (
                  <tr key={admin._id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <UserCircle size={24} color="var(--text-muted)" />
                        </div>
                        <div>
                          <p style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 2 }}>{admin.fullName || 'Chưa cập nhật'}</p>
                          <p style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                            <Phone size={12} /> {admin.phone}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '16px' }}>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', gap: 4,
                        padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                        background: admin.role === 'super_admin' ? 'rgba(59, 130, 246, 0.1)' : 'rgba(139, 92, 246, 0.1)',
                        color: admin.role === 'super_admin' ? 'var(--blue)' : 'var(--purple)'
                      }}>
                        <ShieldCheck size={14} />
                        {admin.role === 'super_admin' ? 'Super Admin' : 'Admin'}
                      </span>
                    </td>
                    <td style={{ padding: '16px', color: 'var(--text-secondary)', fontSize: 14 }}>
                      {formatDate(admin.createdAt)}
                    </td>
                    <td style={{ padding: '16px' }}>
                      <span style={{
                        padding: '4px 8px', borderRadius: 6, fontSize: 12, fontWeight: 600,
                        background: admin.isActive ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                        color: admin.isActive ? 'var(--green)' : 'var(--red)'
                      }}>
                        {admin.isActive ? 'Hoạt động' : 'Bị khóa'}
                      </span>
                    </td>
                    <td style={{ padding: '16px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                        {admin.role === 'admin' && (
                          <button
                            onClick={() => handleUpgradeRole(admin._id)}
                            className="btn-outline"
                            style={{ padding: '6px 10px', fontSize: 12, color: 'var(--blue)', gap: 4 }}
                            title="Nâng cấp lên Super Admin"
                          >
                            <ArrowUpCircle size={16} /> Nâng cấp
                          </button>
                        )}
                        {admin._id !== currentUser?._id && (
                          <button
                            onClick={() => handleToggleStatus(admin._id, admin.isActive)}
                            className="btn-outline"
                            style={{ padding: '6px', color: admin.isActive ? 'var(--red)' : 'var(--green)' }}
                            title={admin.isActive ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                          >
                            {admin.isActive ? <Lock size={16} /> : <Unlock size={16} />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Thêm Admin */}
      {showModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="card" style={{ width: 400, padding: 24 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 16 }}>Thêm Quản trị viên mới</h2>
            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label className="label">Họ và tên</label>
                <input required className="input" placeholder="VD: Nguyễn Văn A" value={formData.fullName} onChange={e => setFormData({ ...formData, fullName: e.target.value })} />
              </div>
              <div>
                <label className="label">Số điện thoại (Tài khoản)</label>
                <input required pattern="^0[3|5|7|8|9][0-9]{8}$" title="Số điện thoại hợp lệ phải bắt đầu bằng 03, 05, 07, 08, 09 và có 10 chữ số" className="input" placeholder="VD: 0987654321" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} />
              </div>
              <div>
                <label className="label">Mật khẩu khởi tạo</label>
                <input required minLength={6} type="password" className="input" placeholder="Tối thiểu 6 ký tự" value={formData.password} onChange={e => setFormData({ ...formData, password: e.target.value })} />
              </div>
              <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
                <button type="button" onClick={() => setShowModal(false)} className="btn-outline" style={{ flex: 1 }}>Hủy</button>
                <button type="submit" disabled={submitting} className="btn-primary" style={{ flex: 1 }}>
                  {submitting ? 'Đang tạo...' : 'Tạo tài khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
