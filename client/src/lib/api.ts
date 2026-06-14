import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Attach token from localStorage
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('accessToken');
    let sessionToken = localStorage.getItem('sessionToken');
    
    // Auto-generate session token for guest if not exists
    if (!sessionToken) {
      sessionToken = 'guest_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
      localStorage.setItem('sessionToken', sessionToken);
    }
    
    if (token) config.headers.Authorization = `Bearer ${token}`;
    if (sessionToken) config.headers['x-session-token'] = sessionToken;
  }
  return config;
});

// Auto-refresh on 401
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        try {
          const { data } = await axios.post(`${API_URL}/auth/refresh`, { refreshToken });
          localStorage.setItem('accessToken', data.accessToken);
          localStorage.setItem('refreshToken', data.refreshToken);
          error.config.headers.Authorization = `Bearer ${data.accessToken}`;
          return api.request(error.config);
        } catch {
          localStorage.clear();
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;

// Typed API helpers
export const authApi = {
  login: (phone: string, password: string) => api.post('/auth/login', { phone, password }),
  register: (data: any) => api.post('/auth/register', data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
};

export const bookApi = {
  list: (params?: any) => api.get('/books', { params }),
  detail: (slug: string) => api.get(`/books/${slug}`),
  search: (q: string, params?: any) => api.get('/books/search', { params: { q, ...params } }),
  bestsellers: () => api.get('/books/bestsellers'),
  newArrivals: () => api.get('/books/new-arrivals'),
  flashSale: (page = 1, limit = 20) => api.get('/books/flash-sale', { params: { page, limit } }),
  dealHot: (page = 1, limit = 20) => api.get('/books/deal-hot', { params: { page, limit } }),
  click: (id: string) => api.post(`/books/${id}/click`),
  recommendations: (params?: { page?: number; limit?: number }) =>
    api.get('/books/recommendations', { params }),
};

export const categoryApi = {
  tree: () => api.get('/categories'),
  bySlug: (slug: string) => api.get(`/categories/${slug}`),
};

export const adminCategoryApi = {
  getAll: () => api.get('/admin/categories'),
  create: (data: any) => api.post('/admin/categories', data),
  update: (id: string, data: any) => api.put(`/admin/categories/${id}`, data),
  delete: (id: string) => api.delete(`/admin/categories/${id}`),
};

export const cartApi = {
  get: () => api.get('/cart'),
  add: (bookId: string, quantity: number) => api.post('/cart/items', { bookId, quantity }),
  update: (bookId: string, quantity: number) => api.patch(`/cart/items/${bookId}`, { quantity }),
  remove: (bookId: string) => api.delete(`/cart/items/${bookId}`),
};

export const orderApi = {
  checkout: (data: any) => api.post('/orders/checkout', data),
  list: (params?: any) => api.get('/orders', { params }),
  detail: (id: string) => api.get(`/orders/${id}`),
  cancel: (id: string) => api.post(`/orders/${id}/cancel`),
  track: (orderCode: string, recipientPhone: string) =>
    api.post('/orders/track', { orderCode, recipientPhone }),
  createReturn: (id: string, data: any) => api.post(`/orders/${id}/return`, data),
};

export const voucherApi = {
  available: (params?: any) => api.get('/vouchers/available', { params }),
  validate: (code: string, subtotal: number) => api.post('/vouchers/validate', { code, subtotal }),
};

export const walletApi = {
  get: () => api.get('/wallet'),
  deposit: (amount: number) => api.post('/wallet/deposit', { amount }),
};

export const reviewApi = {
  list: (bookId: string, params?: any) => api.get(`/reviews/${bookId}`, { params }),
  create: (bookId: string, data: any) => api.post(`/reviews/${bookId}`, data),
};

export const userApi = {
  updateProfile: (data: any) => api.put('/user/profile', data),
  getAddresses: () => api.get('/user/addresses'),
  createAddress: (data: any) => api.post('/user/addresses', data),
  updateAddress: (id: string, data: any) => api.put(`/user/addresses/${id}`, data),
  deleteAddress: (id: string) => api.delete(`/user/addresses/${id}`),
  getMembership: () => api.get('/user/membership'),
};

export const adminApi = {
  getReturns: (params?: any) => api.get('/admin/returns', { params }),
  updateReturnStatus: (id: string, data: any) => api.patch(`/admin/returns/${id}`, data),
};

export const adminBookApi = {
  create: (data: any) => api.post('/admin/books', data),
  createBulk: (data: any[]) => api.post('/admin/books/bulk', data),
  getById: (id: string) => api.get(`/admin/books/${id}`),
  update: (id: string, data: any) => api.put(`/admin/books/${id}`, data),
};

export const adminInventoryApi = {
  list: (params?: any) => api.get('/admin/inventory', { params }),
  detail: (id: string) => api.get(`/admin/inventory/${id}`),
  create: (data: any) => api.post('/admin/inventory', data),
  approve: (id: string) => api.put(`/admin/inventory/${id}/approve`),
  reject: (id: string) => api.put(`/admin/inventory/${id}/reject`),
};

export const adminPromotionApi = {
  getVouchers: () => api.get('/admin/promotions/vouchers'),
  createVoucher: (data: any) => api.post('/admin/promotions/vouchers', data),
  updateVoucher: (id: string, data: any) => api.put(`/admin/promotions/vouchers/${id}`, data),
  deleteVoucher: (id: string) => api.delete(`/admin/promotions/vouchers/${id}`),

  getDealHot: () => api.get('/admin/promotions/deal-hot'),
  createDealHot: (data: any) => api.post('/admin/promotions/deal-hot', data),
  deleteDealHot: (id: string) => api.delete(`/admin/promotions/deal-hot/${id}`),

  getFlashSales: () => api.get('/admin/promotions/flash-sales'),
  createFlashSale: (data: any) => api.post('/admin/promotions/flash-sales', data),
  updateFlashSale: (id: string, data: any) => api.put(`/admin/promotions/flash-sales/${id}`, data),
  deleteFlashSale: (id: string) => api.delete(`/admin/promotions/flash-sales/${id}`),
};

export const adminLogApi = {
  getLogs: (params: any) => api.get('/admin/logs', { params }),
};

export const adminCustomerApi = {
  getAll: (page: number, search: string) => api.get('/admin/customers/users', { params: { page, limit: 10, search } }),
  getById: (id: string) => api.get(`/admin/customers/users/${id}`),
  updateStatus: (id: string, isActive: boolean) => api.put(`/admin/customers/users/${id}/status`, { isActive }),
};

export const adminSystemUsersApi = {
  getAll: () => api.get('/admin/users'),
  create: (data: any) => api.post('/admin/users', data),
  toggleStatus: (id: string, isActive: boolean) => api.patch(`/admin/users/${id}`, { isActive }),
  upgradeRole: (id: string) => api.patch(`/admin/users/${id}/role`),
};

export const adminDashboardApi = {
  getOverview: (params?: any) => api.get('/admin/dashboard', { params }),
};
