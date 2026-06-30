import axios from 'axios';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || '/api',
  timeout: 30000,
});

// Request interceptor - attach JWT
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Response interceptor - handle 401 refresh
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const refresh = localStorage.getItem('refreshToken');
        const { data } = await axios.post('/api/auth/refresh', { refreshToken: refresh });
        localStorage.setItem('accessToken', data.accessToken);
        original.headers.Authorization = `Bearer ${data.accessToken}`;
        return api(original);
      } catch {
        localStorage.clear();
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

// ── Auth ─────────────────────────────────────────────────────
export const login            = (data)   => api.post('/auth/login', data);
export const getMe            = ()       => api.get('/auth/me');
export const changePassword   = (data)   => api.put('/auth/change-password', data);

// ── Dashboard ────────────────────────────────────────────────
export const getDashboard     = ()       => api.get('/dashboard/summary');

// ── Products ─────────────────────────────────────────────────
export const getProducts      = (params) => api.get('/products', { params });
export const getProduct       = (id)     => api.get(`/products/${id}`);
export const createProduct    = (data)   => api.post('/products', data, { headers: { 'Content-Type': 'multipart/form-data' }});
export const updateProduct    = (id,data)=> api.put(`/products/${id}`, data, { headers: { 'Content-Type': 'multipart/form-data' }});
export const deleteProduct    = (id)     => api.delete(`/products/${id}`);
export const toggleProduct    = (id)     => api.patch(`/products/${id}/availability`);

// ── Categories ───────────────────────────────────────────────
export const getCategories    = ()       => api.get('/categories');
export const createCategory   = (data)   => api.post('/categories', data);

// ── Orders ───────────────────────────────────────────────────
export const getOrders        = (params) => api.get('/orders', { params });
export const getOrder         = (id)     => api.get(`/orders/${id}`);
export const getReceipt       = (id)     => api.get(`/orders/${id}/receipt`);
export const createOrder      = (data)   => api.post('/orders', data);
export const updateOrderStatus= (id,body)=> api.patch(`/orders/${id}/status`, body);

// ── Inventory ────────────────────────────────────────────────
export const getIngredients   = (params) => api.get('/inventory', { params });
export const getInventoryAlerts=()       => api.get('/inventory/alerts');
export const getInventoryTx   = (params) => api.get('/inventory/transactions', { params });
export const createIngredient = (data)   => api.post('/inventory', data);
export const updateIngredient = (id,data)=> api.put(`/inventory/${id}`, data);
export const adjustStock      = (id,data)=> api.post(`/inventory/${id}/adjust`, data);
export const getPurchaseOrders= ()       => api.get('/inventory/purchase-orders');
export const createPO         = (data)   => api.post('/inventory/purchase-orders', data);
export const receivePO        = (id,data)=> api.post(`/inventory/purchase-orders/${id}/receive`, data);

// ── Customers ────────────────────────────────────────────────
export const getCustomers     = (params) => api.get('/customers', { params });
export const getCustomer      = (id)     => api.get(`/customers/${id}`);
export const createCustomer   = (data)   => api.post('/customers', data);
export const updateCustomer   = (id,data)=> api.put(`/customers/${id}`, data);
export const redeemPoints     = (id,pts) => api.post(`/customers/${id}/redeem`, { points: pts });

// ── Employees ────────────────────────────────────────────────
export const getEmployees     = ()       => api.get('/employees');
export const getEmployeeSales = ()       => api.get('/employees/sales');
export const createEmployee   = (data)   => api.post('/employees', data);
export const updateEmployee   = (id,data)=> api.put(`/employees/${id}`, data);

// ── Kitchen ──────────────────────────────────────────────────
export const getKitchenOrders = ()       => api.get('/kitchen');
export const updateKitchenStatus=(id,status)=>api.patch(`/kitchen/${id}/status`, { status });

// ── Refunds ──────────────────────────────────────────────────
export const getRefunds       = ()       => api.get('/refunds');
export const requestRefund    = (data)   => api.post('/refunds', data);
export const approveRefund    = (id,action)=>api.patch(`/refunds/${id}`, { action });

// ── Reports ──────────────────────────────────────────────────
export const getSalesReport   = (params) => api.get('/reports/sales', { params });
export const getProfitReport  = (params) => api.get('/reports/profit', { params });

// ── Suppliers ────────────────────────────────────────────────
export const getSuppliers     = ()       => api.get('/suppliers');
export const createSupplier   = (data)   => api.post('/suppliers', data);
export const updateSupplier   = (id,data)=> api.put(`/suppliers/${id}`, data);

// ── Settings ─────────────────────────────────────────────────
export const getSettings      = ()       => api.get('/settings');
export const saveSettings     = (data)   => api.put('/settings', data);

export default api;
