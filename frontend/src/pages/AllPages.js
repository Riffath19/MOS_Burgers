// ─── ALL PAGE COMPONENTS ────────────────────────────────────────────────────
// Single file exporting all remaining page components to avoid circular imports.

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { Eye, Search, RefreshCw, Plus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import {
  getOrders, updateOrderStatus, getOrder,
  getCustomers, createCustomer,
  getEmployees, getEmployeeSales, createEmployee,
  getSalesReport, getProfitReport,
  getRefunds, requestRefund, approveRefund,
  getSettings, saveSettings,
} from '../services/api';

// ─────────────────────────────────────────────────────────────────────────────
// ORDERS
// ─────────────────────────────────────────────────────────────────────────────
export function Orders() {
  const qc = useQueryClient();
  const navigate  = useNavigate();
  const [status,   setStatus]   = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo,   setDateTo]   = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['orders', status, dateFrom, dateTo],
    queryFn:  () => getOrders({
      status:    status    || undefined,
      date_from: dateFrom  || undefined,
      date_to:   dateTo    || undefined,
    }),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, status, reason }) => updateOrderStatus(id, { status, reason }),
    onSuccess:  () => { toast.success('Order updated'); qc.invalidateQueries(['orders']); },
    onError:    (e) => toast.error(e.response?.data?.message || 'Failed'),
  });

  const orders = data?.data?.data || [];

  const statusBadge = (s) => ({
    completed: 'badge-green', cancelled: 'badge-red',
    pending:   'badge-yellow', preparing: 'badge-blue',
    ready:     'badge-green',  refunded:  'badge-gray',
  }[s] || 'badge-gray');

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Orders</h1>
          <p className="page-subtitle">{orders.length} orders loaded</p>
        </div>
        <button onClick={() => refetch()} className="btn btn-secondary btn-sm">
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-5">
        <select className="select w-44" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">All Statuses</option>
          {['pending','preparing','ready','completed','cancelled','refunded'].map(s => (
            <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
          ))}
        </select>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500">From</span>
          <input type="date" className="input w-40" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500">To</span>
          <input type="date" className="input w-40" value={dateTo} onChange={e => setDateTo(e.target.value)} />
        </div>
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order No.</th><th>Customer</th><th>Type</th>
                <th>Total</th><th>Payment</th><th>Status</th>
                <th>Cashier</th><th>Time</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan="9" className="text-center py-12">
                  <div className="loading-spinner mx-auto" />
                </td></tr>
              ) : orders.length === 0 ? (
                <tr><td colSpan="9" className="text-center py-12 text-gray-500">No orders found</td></tr>
              ) : orders.map(o => (
                <tr key={o.id}>
                  <td>
                    <code className="text-xs bg-gray-800 px-1.5 py-0.5 rounded font-mono">{o.order_no}</code>
                  </td>
                  <td className="text-sm">{o.customer_name?.trim() || 'Walk-in'}</td>
                  <td>
                    <span className="badge badge-blue capitalize">{o.order_type?.replace('_', ' ')}</span>
                  </td>
                  <td className="font-semibold text-amber-400">
                    LKR {Number(o.total).toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                  </td>
                  <td>
                    <span className="badge badge-gray capitalize">{o.payment_method}</span>
                  </td>
                  <td>
                    <span className={`badge ${statusBadge(o.status)}`}>{o.status}</span>
                  </td>
                  <td className="text-xs text-gray-400">{o.cashier_name}</td>
                  <td className="text-xs text-gray-400">
                    {new Date(o.created_at).toLocaleString('en-LK', { dateStyle: 'short', timeStyle: 'short' })}
                  </td>
                  <td>
                    <div className="flex gap-1">
                      <button onClick={() => navigate(`/orders/${o.id}`)} className="btn btn-ghost btn-sm" title="View">
                        <Eye size={13} />
                      </button>
                      {o.status === 'pending' && (
                        <button
                          onClick={() => { if (window.confirm('Cancel this order?')) updateMut.mutate({ id: o.id, status: 'cancelled' }); }}
                          className="btn btn-ghost btn-sm text-red-400 text-xs"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ORDER DETAIL
// ─────────────────────────────────────────────────────────────────────────────
export function OrderDetail() {
  const { id }    = useParams();
  const navigate  = useNavigate();
  const { data, isLoading } = useQuery({
    queryKey: ['order', id],
    queryFn:  () => getOrder(id),
  });
  const order = data?.data?.data;
  const fmt   = (n) => Number(n || 0).toLocaleString('en-LK', { minimumFractionDigits: 2 });

  if (isLoading) return (
    <div className="flex justify-center py-20"><div className="loading-spinner w-8 h-8" /></div>
  );
  if (!order) return (
    <div className="text-center py-20 text-gray-400">Order not found</div>
  );

  const statusBadge = (s) => ({
    completed: 'badge-green', cancelled: 'badge-red', pending: 'badge-yellow',
    preparing: 'badge-blue',  ready: 'badge-green',   refunded: 'badge-gray',
  }[s] || 'badge-gray');

  return (
    <div className="fade-in max-w-2xl mx-auto">
      <button onClick={() => navigate('/orders')} className="btn btn-ghost btn-sm mb-5">
        ← Back to Orders
      </button>

      <div className="card mb-4">
        <div className="flex items-start justify-between mb-5">
          <div>
            <h1 className="font-syne font-bold text-xl">{order.order_no}</h1>
            <p className="text-gray-400 text-sm mt-0.5">
              {new Date(order.created_at).toLocaleString('en-LK', { dateStyle: 'full', timeStyle: 'short' })}
            </p>
          </div>
          <span className={`badge text-sm ${statusBadge(order.status)}`}>{order.status}</span>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm mb-5 p-4 bg-gray-800/50 rounded-xl">
          <div><span className="text-gray-400 block text-xs mb-0.5">Cashier</span><span className="font-medium">{order.cashier_name}</span></div>
          <div><span className="text-gray-400 block text-xs mb-0.5">Customer</span><span className="font-medium">{order.customer_name?.trim() || 'Walk-in'}</span></div>
          <div><span className="text-gray-400 block text-xs mb-0.5">Order Type</span><span className="font-medium capitalize">{order.order_type?.replace('_', ' ')}</span></div>
          <div><span className="text-gray-400 block text-xs mb-0.5">Payment</span><span className="font-medium capitalize">{order.payment_method}</span></div>
          {order.table_no && <div><span className="text-gray-400 block text-xs mb-0.5">Table</span><span className="font-medium">{order.table_no}</span></div>}
          {order.notes   && <div className="col-span-2"><span className="text-gray-400 block text-xs mb-0.5">Notes</span><span className="italic text-sm">{order.notes}</span></div>}
        </div>

        {/* Items */}
        <div className="space-y-2 mb-5">
          {(order.items || []).map((item, i) => (
            <div key={i} className="flex justify-between items-center py-2 border-b border-gray-800 last:border-0">
              <div>
                <span className="text-amber-400 font-bold mr-2">×{item.quantity}</span>
                <span className="text-sm font-medium">{item.product_name}</span>
                {item.notes && <span className="text-xs text-gray-500 ml-2 italic">{item.notes}</span>}
              </div>
              <div className="font-semibold text-sm">LKR {fmt(item.line_total)}</div>
            </div>
          ))}
        </div>

        {/* Totals */}
        <div className="space-y-1.5 text-sm p-4 bg-gray-800/30 rounded-xl">
          <div className="flex justify-between text-gray-400">
            <span>Subtotal</span><span>LKR {fmt(order.subtotal)}</span>
          </div>
          {parseFloat(order.discount_amt) > 0 && (
            <div className="flex justify-between text-green-400">
              <span>Discount ({order.discount_pct}%)</span>
              <span>− LKR {fmt(order.discount_amt)}</span>
            </div>
          )}
          <div className="flex justify-between text-gray-400">
            <span>Tax / VAT</span><span>LKR {fmt(order.tax_amt)}</span>
          </div>
          <div className="flex justify-between font-bold text-base text-white border-t border-gray-700 pt-2 mt-1">
            <span>TOTAL</span>
            <span className="text-amber-400">LKR {fmt(order.total)}</span>
          </div>
          {parseFloat(order.paid_amount) > 0 && (
            <>
              <div className="flex justify-between text-gray-400 text-xs">
                <span>Paid Amount</span><span>LKR {fmt(order.paid_amount)}</span>
              </div>
              <div className="flex justify-between text-green-400 text-xs">
                <span>Change</span><span>LKR {fmt(order.change_amount)}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CUSTOMERS
// ─────────────────────────────────────────────────────────────────────────────
const CUST_EMPTY = { first_name: '', last_name: '', phone: '', email: '', address: '', dob: '' };

export function Customers() {
  const qc = useQueryClient();
  const [modal,  setModal]  = useState(false);
  const [search, setSearch] = useState('');
  const [form,   setForm]   = useState(CUST_EMPTY);

  const { data, isLoading } = useQuery({
    queryKey: ['customers', search],
    queryFn:  () => getCustomers({ search: search || undefined }),
  });

  const createMut = useMutation({
    mutationFn: createCustomer,
    onSuccess:  () => { toast.success('Customer added'); setModal(false); setForm(CUST_EMPTY); qc.invalidateQueries(['customers']); },
    onError:    (e) => toast.error(e.response?.data?.message || 'Failed to save'),
  });

  const customers = data?.data?.data || [];

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Customers</h1>
          <p className="page-subtitle">{customers.length} registered customers</p>
        </div>
        <button onClick={() => setModal(true)} className="btn btn-primary">
          <Plus size={15} /> Add Customer
        </button>
      </div>

      <div className="search-bar mb-5 max-w-sm">
        <Search size={14} className="text-gray-500 flex-shrink-0" />
        <input
          placeholder="Search by name or phone…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>No.</th><th>Name</th><th>Phone</th><th>Email</th><th>Loyalty Pts</th><th>Total Spent</th><th>Visits</th><th>Joined</th></tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan="8" className="text-center py-12"><div className="loading-spinner mx-auto" /></td></tr>
              ) : customers.length === 0 ? (
                <tr><td colSpan="8" className="text-center py-12 text-gray-500">No customers found</td></tr>
              ) : customers.map(c => (
                <tr key={c.id}>
                  <td><code className="text-xs bg-gray-800 px-1.5 py-0.5 rounded">{c.customer_no}</code></td>
                  <td className="font-medium">{c.first_name} {c.last_name}</td>
                  <td className="text-gray-400">{c.phone}</td>
                  <td className="text-gray-400 text-xs">{c.email || '—'}</td>
                  <td>
                    <span className="badge badge-yellow">🌟 {c.loyalty_points} pts</span>
                  </td>
                  <td className="font-semibold text-amber-400">
                    LKR {Number(c.total_spent).toLocaleString()}
                  </td>
                  <td className="text-gray-400">{c.visit_count}</td>
                  <td className="text-xs text-gray-400">
                    {new Date(c.created_at).toLocaleDateString('en-LK')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3 className="font-syne font-bold">Add New Customer</h3>
              <button onClick={() => setModal(false)} className="btn btn-ghost btn-sm"><X size={16} /></button>
            </div>
            <div className="modal-body grid grid-cols-2 gap-3">
              <div>
                <label className="label">First Name *</label>
                <input required className="input" value={form.first_name} onChange={e => setForm({ ...form, first_name: e.target.value })} />
              </div>
              <div>
                <label className="label">Last Name</label>
                <input className="input" value={form.last_name} onChange={e => setForm({ ...form, last_name: e.target.value })} />
              </div>
              <div>
                <label className="label">Phone *</label>
                <input required className="input" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="07XXXXXXXX" />
              </div>
              <div>
                <label className="label">Email</label>
                <input type="email" className="input" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="col-span-2">
                <label className="label">Address</label>
                <textarea className="textarea" rows={2} value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} />
              </div>
              <div>
                <label className="label">Date of Birth</label>
                <input type="date" className="input" value={form.dob} onChange={e => setForm({ ...form, dob: e.target.value })} />
              </div>
            </div>
            <div className="modal-footer">
              <button onClick={() => setModal(false)} className="btn btn-secondary">Cancel</button>
              <button
                onClick={() => createMut.mutate(form)}
                disabled={createMut.isPending || !form.first_name || !form.phone}
                className="btn btn-primary"
              >
                {createMut.isPending && <div className="loading-spinner w-4 h-4" />}
                Add Customer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// EMPLOYEES
// ─────────────────────────────────────────────────────────────────────────────
const EMP_EMPTY = { first_name: '', last_name: '', email: '', phone: '', role_id: '3', password: '' };
const ROLES = [{ id: 1, name: 'Admin' }, { id: 2, name: 'Manager' }, { id: 3, name: 'Cashier' }, { id: 4, name: 'Kitchen' }];

export function Employees() {
  const qc = useQueryClient();
  const [modal, setModal] = useState(false);
  const [form,  setForm]  = useState(EMP_EMPTY);

  const { data }       = useQuery({ queryKey: ['employees'],  queryFn: getEmployees });
  const { data: sData } = useQuery({ queryKey: ['emp-sales'], queryFn: getEmployeeSales });

  const createMut = useMutation({
    mutationFn: createEmployee,
    onSuccess:  () => { toast.success('Employee added'); setModal(false); setForm(EMP_EMPTY); qc.invalidateQueries(['employees']); },
    onError:    (e) => toast.error(e.response?.data?.message || 'Failed'),
  });

  const employees = data?.data?.data  || [];
  const sales     = sData?.data?.data || [];
  const salesMap  = Object.fromEntries(sales.map(s => [s.id, s]));

  const roleBadge = (r) => ({ admin: 'badge-red', manager: 'badge-blue', cashier: 'badge-green', kitchen: 'badge-yellow' }[r] || 'badge-gray');

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Employees</h1>
          <p className="page-subtitle">{employees.length} staff members</p>
        </div>
        <button onClick={() => setModal(true)} className="btn btn-primary">
          <Plus size={15} /> Add Employee
        </button>
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Employee ID</th><th>Name</th><th>Email</th><th>Role</th><th>Orders</th><th>Revenue</th><th>Status</th><th>Last Login</th></tr>
            </thead>
            <tbody>
              {employees.map(e => {
                const s = salesMap[e.id] || {};
                return (
                  <tr key={e.id}>
                    <td><code className="text-xs bg-gray-800 px-1.5 py-0.5 rounded">{e.employee_id}</code></td>
                    <td className="font-medium">{e.first_name} {e.last_name}</td>
                    <td className="text-gray-400 text-xs">{e.email}</td>
                    <td><span className={`badge ${roleBadge(e.role_name)}`}>{e.role_name}</span></td>
                    <td className="text-gray-400">{s.total_orders || 0}</td>
                    <td className="text-amber-400 font-semibold">
                      {s.total_sales ? `LKR ${Number(s.total_sales).toLocaleString()}` : '—'}
                    </td>
                    <td>
                      <span className={`badge ${e.is_active ? 'badge-green' : 'badge-red'}`}>
                        {e.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="text-xs text-gray-400">
                      {e.last_login ? new Date(e.last_login).toLocaleDateString('en-LK') : 'Never'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3 className="font-syne font-bold">Add Employee</h3>
              <button onClick={() => setModal(false)} className="btn btn-ghost btn-sm"><X size={16} /></button>
            </div>
            <div className="modal-body grid grid-cols-2 gap-3">
              <div>
                <label className="label">First Name *</label>
                <input required className="input" value={form.first_name} onChange={e => setForm({ ...form, first_name: e.target.value })} />
              </div>
              <div>
                <label className="label">Last Name</label>
                <input className="input" value={form.last_name} onChange={e => setForm({ ...form, last_name: e.target.value })} />
              </div>
              <div>
                <label className="label">Email *</label>
                <input required type="email" className="input" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </div>
              <div>
                <label className="label">Phone</label>
                <input className="input" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div>
                <label className="label">Role *</label>
                <select className="select" value={form.role_id} onChange={e => setForm({ ...form, role_id: e.target.value })}>
                  {ROLES.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Password *</label>
                <input
                  required type="password" className="input"
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  placeholder="Min 8 characters"
                />
              </div>
            </div>
            <div className="modal-footer">
              <button onClick={() => setModal(false)} className="btn btn-secondary">Cancel</button>
              <button
                onClick={() => createMut.mutate(form)}
                disabled={createMut.isPending || !form.first_name || !form.email || !form.password}
                className="btn btn-primary"
              >
                {createMut.isPending && <div className="loading-spinner w-4 h-4" />}
                Add Employee
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// REPORTS
// ─────────────────────────────────────────────────────────────────────────────
export function Reports() {
  const [period,   setPeriod]  = useState('daily');
  const [dateFrom, setFrom]    = useState(() => { const d = new Date(); d.setDate(1); return d.toISOString().split('T')[0]; });
  const [dateTo,   setTo]      = useState(new Date().toISOString().split('T')[0]);

  const { data, isLoading } = useQuery({
    queryKey: ['report', period, dateFrom, dateTo],
    queryFn:  () => getSalesReport({ period, date_from: dateFrom, date_to: dateTo }),
  });

  const { data: profitData } = useQuery({
    queryKey: ['profit', dateFrom, dateTo],
    queryFn:  () => getProfitReport({ date_from: dateFrom, date_to: dateTo }),
  });

  const report  = data?.data?.data;
  const profits = profitData?.data?.data || [];
  const fmt     = (n) => Number(n || 0).toLocaleString('en-LK', { minimumFractionDigits: 2 });

  const totalProfit      = profits.reduce((s, r) => s + parseFloat(r.gross_profit || 0), 0);
  const totalCOGS        = profits.reduce((s, r) => s + parseFloat(r.cogs || 0), 0);
  const profitMarginPct  = report?.summary?.total_revenue > 0
    ? ((totalProfit / report.summary.total_revenue) * 100).toFixed(1) : 0;

  const exportCSV = () => {
    if (!report) return;
    const rows = [['Period', 'Orders', 'Revenue', 'Discounts', 'Tax', 'Cash', 'Card']];
    (report.daily || []).forEach(d => rows.push([d.period, d.total_orders, d.revenue, d.discounts, d.taxes, d.cash, d.card]));
    const csv = rows.map(r => r.join(',')).join('\n');
    const a   = document.createElement('a');
    a.href    = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `sales-report-${dateFrom}-to-${dateTo}.csv`;
    a.click();
  };

  return (
    <div className="fade-in">
      <div className="page-header">
        <div><h1 className="page-title">Sales & Reports</h1></div>
        <button onClick={exportCSV} disabled={!report} className="btn btn-secondary btn-sm">⬇ Export CSV</button>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap gap-3 mb-5 items-center">
        <div className="flex rounded-lg overflow-hidden border border-gray-700">
          {['daily', 'weekly', 'monthly'].map(p => (
            <button key={p} onClick={() => setPeriod(p)}
              className={`px-4 py-2 text-sm font-semibold capitalize ${period === p ? 'bg-amber-500 text-black' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'}`}>
              {p}
            </button>
          ))}
        </div>
        <input type="date" className="input w-40" value={dateFrom} onChange={e => setFrom(e.target.value)} />
        <span className="text-gray-500 text-sm">to</span>
        <input type="date" className="input w-40" value={dateTo} onChange={e => setTo(e.target.value)} />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20"><div className="loading-spinner w-8 h-8" /></div>
      ) : report && (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
            {[
              { label: 'Total Orders',    value: report.summary.total_orders,                        color: 'text-white' },
              { label: 'Gross Revenue',   value: `LKR ${fmt(report.summary.total_revenue)}`,         color: 'text-amber-400' },
              { label: 'Total Discounts', value: `LKR ${fmt(report.summary.total_discounts)}`,       color: 'text-green-400' },
              { label: 'Tax Collected',   value: `LKR ${fmt(report.summary.total_tax)}`,             color: 'text-blue-400' },
              { label: 'Gross Profit',    value: `LKR ${fmt(totalProfit)} (${profitMarginPct}%)`,    color: 'text-purple-400' },
            ].map((s, i) => (
              <div key={i} className="stat-card">
                <div className="text-xs text-gray-400 mb-1 uppercase tracking-wider">{s.label}</div>
                <div className={`text-lg font-syne font-bold ${s.color}`}>{s.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* Period Breakdown */}
            <div className="card p-0 overflow-hidden">
              <div className="p-4 border-b border-gray-800 flex items-center justify-between">
                <div className="font-semibold text-sm">Period Breakdown</div>
                <span className="badge badge-gray">{report.daily?.length} periods</span>
              </div>
              <div className="table-wrap max-h-80 overflow-y-auto">
                <table>
                  <thead><tr><th>Period</th><th>Orders</th><th>Revenue</th><th>Cash</th><th>Card</th></tr></thead>
                  <tbody>
                    {(report.daily || []).map((d, i) => (
                      <tr key={i}>
                        <td className="font-mono text-xs">{d.period}</td>
                        <td className="font-semibold">{d.total_orders}</td>
                        <td className="text-amber-400 font-semibold">LKR {Number(d.revenue).toLocaleString()}</td>
                        <td className="text-green-400">LKR {Number(d.cash).toLocaleString()}</td>
                        <td className="text-blue-400">LKR {Number(d.card).toLocaleString()}</td>
                      </tr>
                    ))}
                    {(report.daily || []).length === 0 && (
                      <tr><td colSpan="5" className="text-center py-8 text-gray-500">No data for this period</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Top Products */}
            <div className="card p-0 overflow-hidden">
              <div className="p-4 border-b border-gray-800">
                <div className="font-semibold text-sm">Top 20 Products</div>
              </div>
              <div className="table-wrap max-h-80 overflow-y-auto">
                <table>
                  <thead><tr><th>#</th><th>Product</th><th>Category</th><th>Qty</th><th>Revenue</th></tr></thead>
                  <tbody>
                    {(report.topProducts || []).map((p, i) => (
                      <tr key={i}>
                        <td className="text-gray-500 font-bold">{i + 1}</td>
                        <td className="font-medium text-sm">{p.name}</td>
                        <td><span className="badge badge-blue text-xs">{p.category}</span></td>
                        <td className="font-semibold">{p.qty}</td>
                        <td className="text-amber-400 font-semibold">LKR {Number(p.revenue).toLocaleString()}</td>
                      </tr>
                    ))}
                    {(report.topProducts || []).length === 0 && (
                      <tr><td colSpan="5" className="text-center py-8 text-gray-500">No sales data</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Profit Analysis */}
            {profits.length > 0 && (
              <div className="card p-0 overflow-hidden xl:col-span-2">
                <div className="p-4 border-b border-gray-800">
                  <div className="font-semibold text-sm">Daily Profit Analysis</div>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Date</th><th>Revenue</th><th>COGS</th><th>Gross Profit</th><th>Margin %</th></tr></thead>
                    <tbody>
                      {profits.map((p, i) => {
                        const margin = p.revenue > 0 ? ((p.gross_profit / p.revenue) * 100).toFixed(1) : 0;
                        return (
                          <tr key={i}>
                            <td className="font-mono text-xs">{p.date}</td>
                            <td className="text-amber-400">LKR {Number(p.revenue).toLocaleString()}</td>
                            <td className="text-red-400">LKR {Number(p.cogs).toLocaleString()}</td>
                            <td className="text-green-400 font-bold">LKR {Number(p.gross_profit).toLocaleString()}</td>
                            <td>
                              <span className={`badge ${parseFloat(margin) > 30 ? 'badge-green' : 'badge-yellow'}`}>
                                {margin}%
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// REFUNDS
// ─────────────────────────────────────────────────────────────────────────────
const REF_EMPTY = { order_id: '', amount: '', reason: '', method: 'cash' };

export function Refunds() {
  const qc = useQueryClient();
  const { user }           = useAuth();
  const [modal, setModal]  = useState(false);
  const [form,  setForm]   = useState(REF_EMPTY);

  const { data } = useQuery({ queryKey: ['refunds'], queryFn: getRefunds });

  const requestMut = useMutation({
    mutationFn: requestRefund,
    onSuccess:  () => { toast.success('Refund requested'); setModal(false); setForm(REF_EMPTY); qc.invalidateQueries(['refunds']); },
    onError:    (e) => toast.error(e.response?.data?.message || 'Failed'),
  });
  const approveMut = useMutation({
    mutationFn: ({ id, action }) => approveRefund(id, action),
    onSuccess:  (_, { action }) => { toast.success(`Refund ${action}d`); qc.invalidateQueries(['refunds']); },
    onError:    (e) => toast.error(e.response?.data?.message || 'Failed'),
  });

  const refunds    = data?.data?.data || [];
  const canApprove = user?.permissions?.all || user?.permissions?.refunds;
  const pending    = refunds.filter(r => r.status === 'pending').length;

  const statusBadge = (s) => ({
    approved: 'badge-green', processed: 'badge-green',
    rejected: 'badge-red',   pending:   'badge-yellow',
  }[s] || 'badge-gray');

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Refunds</h1>
          <p className="page-subtitle">{pending} pending approval</p>
        </div>
        <button onClick={() => setModal(true)} className="btn btn-primary">
          <Plus size={15} /> Request Refund
        </button>
      </div>

      {pending > 0 && canApprove && (
        <div className="flex items-center gap-3 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl mb-5 text-sm">
          <span className="text-yellow-400 font-semibold">⚠ {pending} refund{pending > 1 ? 's' : ''} awaiting your approval</span>
        </div>
      )}

      <div className="card p-0 overflow-hidden">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Refund No.</th><th>Order</th><th>Amount</th><th>Reason</th><th>Method</th><th>Status</th><th>Requested By</th><th>Date</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {refunds.length === 0 ? (
                <tr><td colSpan="9" className="text-center py-12 text-gray-500">No refunds found</td></tr>
              ) : refunds.map(r => (
                <tr key={r.id}>
                  <td><code className="text-xs bg-gray-800 px-1.5 py-0.5 rounded">{r.refund_no}</code></td>
                  <td><code className="text-xs">{r.order_no}</code></td>
                  <td className="font-semibold text-red-400">
                    LKR {Number(r.amount).toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="text-gray-400 text-xs max-w-xs truncate">{r.reason}</td>
                  <td><span className="badge badge-gray capitalize">{r.method}</span></td>
                  <td><span className={`badge ${statusBadge(r.status)}`}>{r.status}</span></td>
                  <td className="text-gray-400 text-xs">{r.requested_by_name}</td>
                  <td className="text-xs text-gray-400">
                    {new Date(r.created_at).toLocaleDateString('en-LK')}
                  </td>
                  <td>
                    {r.status === 'pending' && canApprove && (
                      <div className="flex gap-1">
                        <button
                          onClick={() => approveMut.mutate({ id: r.id, action: 'approve' })}
                          className="btn btn-success btn-sm text-xs"
                        >
                          ✓ Approve
                        </button>
                        <button
                          onClick={() => approveMut.mutate({ id: r.id, action: 'reject' })}
                          className="btn btn-danger btn-sm text-xs"
                        >
                          ✗ Reject
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3 className="font-syne font-bold">Request Refund</h3>
              <button onClick={() => setModal(false)} className="btn btn-ghost btn-sm"><X size={16} /></button>
            </div>
            <div className="modal-body space-y-4">
              <div>
                <label className="label">Order ID *</label>
                <input required className="input" value={form.order_id} placeholder="Enter the order database ID"
                  onChange={e => setForm({ ...form, order_id: e.target.value })} />
                <p className="text-xs text-gray-500 mt-1">Find the order ID from the Orders page</p>
              </div>
              <div>
                <label className="label">Refund Amount (LKR) *</label>
                <input required type="number" step="0.01" className="input" value={form.amount}
                  onChange={e => setForm({ ...form, amount: e.target.value })} />
              </div>
              <div>
                <label className="label">Reason *</label>
                <textarea required className="textarea" rows={3} value={form.reason}
                  onChange={e => setForm({ ...form, reason: e.target.value })}
                  placeholder="Explain why this refund is being requested…" />
              </div>
              <div>
                <label className="label">Refund Method</label>
                <select className="select" value={form.method} onChange={e => setForm({ ...form, method: e.target.value })}>
                  {['cash', 'card', 'credit'].map(m => <option key={m} value={m}>{m.charAt(0).toUpperCase() + m.slice(1)}</option>)}
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button onClick={() => setModal(false)} className="btn btn-secondary">Cancel</button>
              <button
                onClick={() => requestMut.mutate(form)}
                disabled={requestMut.isPending || !form.order_id || !form.amount || !form.reason}
                className="btn btn-primary"
              >
                {requestMut.isPending && <div className="loading-spinner w-4 h-4" />}
                Submit Request
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SETTINGS
// ─────────────────────────────────────────────────────────────────────────────
export function Settings() {
  const qc = useQueryClient();
  const [form,  setForm]  = useState({});
  const [saved, setSaved] = useState(false);

  const { data, isLoading } = useQuery({ queryKey: ['settings'], queryFn: getSettings });
  useEffect(() => { if (data?.data?.data) setForm(data.data.data); }, [data]);

  const saveMut = useMutation({
    mutationFn: saveSettings,
    onSuccess:  () => {
      toast.success('Settings saved successfully');
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
      qc.invalidateQueries(['settings']);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Save failed'),
  });

  const FIELDS = [
    { section: 'Restaurant Info', items: [
      { key: 'restaurant_name',    label: 'Restaurant Name' },
      { key: 'restaurant_address', label: 'Address' },
      { key: 'restaurant_phone',   label: 'Contact Phone' },
    ]},
    { section: 'Financial Settings', items: [
      { key: 'tax_rate',     label: 'Tax / VAT Rate (%)',                type: 'number' },
      { key: 'currency',     label: 'Currency Code (e.g. LKR)' },
    ]},
    { section: 'Loyalty Program', items: [
      { key: 'loyalty_rate',  label: 'Points earned per LKR 100 spent', type: 'number' },
      { key: 'loyalty_redeem',label: 'LKR value per redeemed point',    type: 'number' },
    ]},
    { section: 'System Config', items: [
      { key: 'low_stock_alert', label: 'Low Stock Alert Threshold',     type: 'number' },
      { key: 'order_prefix',    label: 'Order Number Prefix (e.g. ORD)' },
      { key: 'timezone',        label: 'Timezone (e.g. Asia/Colombo)' },
      { key: 'receipt_footer',  label: 'Receipt Footer Message' },
    ]},
  ];

  return (
    <div className="fade-in max-w-2xl">
      <div className="page-header">
        <div>
          <h1 className="page-title">System Settings</h1>
          <p className="page-subtitle">Configure your restaurant POS system</p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10"><div className="loading-spinner w-6 h-6" /></div>
      ) : (
        <div className="space-y-5">
          {FIELDS.map(section => (
            <div key={section.section} className="card">
              <h3 className="font-syne font-bold text-sm text-amber-400 uppercase tracking-wider mb-4">
                {section.section}
              </h3>
              <div className="space-y-3">
                {section.items.map(f => (
                  <div key={f.key}>
                    <label className="label">{f.label}</label>
                    <input
                      type={f.type || 'text'}
                      className="input"
                      value={form[f.key] || ''}
                      onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                      step={f.type === 'number' ? '0.01' : undefined}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}

          <div className="flex items-center gap-4">
            <button
              onClick={() => saveMut.mutate(form)}
              disabled={saveMut.isPending}
              className="btn btn-primary btn-lg"
            >
              {saveMut.isPending && <div className="loading-spinner w-4 h-4" />}
              Save All Settings
            </button>
            {saved && <span className="text-green-400 text-sm font-semibold">✓ Saved successfully!</span>}
          </div>
        </div>
      )}
    </div>
  );
}
