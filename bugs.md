## Bugs
- Lỗi 1: Khi admin click vào admin/custormers thì báo "Lỗi tải thông tin khách hàng" nhưng vẫn trả về giao diện 1 list customers. Có thể do đoạn code này:
 '''const fetchUsers = async (page: number, searchQuery: string) => {
    setLoading(true);
    try {
      const { data } = await adminCustomerApi.getAll(page, searchQuery);
      setUsers(data.users || []);
      if (data.pagination) setPagination(data.pagination);
    } catch (err) {
      toast.error('Lỗi tải danh sách khách hàng');
    } finally {
      setLoading(false);
    }
  }; '''

