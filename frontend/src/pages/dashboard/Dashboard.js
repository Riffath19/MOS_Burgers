import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { getDashboard } from '../../services/api';
import { ShoppingBag, TrendingUp, Users, AlertTriangle, Clock, DollarSign } from 'lucide-react';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, ArcElement, Title, Tooltip, Legend, Filler
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, ArcElement, Title, Tooltip, Legend, Filler);

const fmt = (n) => `LKR ${Number(n || 0).toLocaleString('en-LK', { minimumFractionDigits: 2 })}`;
const fmtShort = (n) => {
  if (n >= 1000000) return `LKR ${(n/1000000).toFixed(1)}M`;
  if (n >= 1000)    return `LKR ${(n/1000).toFixed(1)}K`;
  return `LKR ${n}`;
};

const STATUS_COLORS = {
  pending:    '#f59e0b',
  preparing:  '#3b82f6',
  ready:      '#10b981',
  completed:  '#6b7280',
  cancelled:  '#ef4444',
};

export default function Dashboard() {
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: getDashboard, refetchInterval: 30000 });
  const d = data?.data?.data;

  if (isLoading) return (
    <div className="flex items-center justify-center h-64">
      <div className="loading-spinner w-8 h-8" />
    </div>
  );

  const weeklyLabels  = (d?.weeklyChart || []).map(w => w.date?.slice(5));
  const weeklyRevenue = (d?.weeklyChart || []).map(w => parseFloat(w.revenue));
  const weeklyOrders  = (d?.weeklyChart || []).map(w => parseInt(w.orders));

  const hourlyLabels  = Array.from({length: 24}, (_,i) => `${i}:00`);
  const hourlyData    = hourlyLabels.map((_, i) => {
    const h = (d?.hourlyChart || []).find(x => parseInt(x.hour) === i);
    return h ? parseFloat(h.revenue) : 0;
  });

  const catLabels  = (d?.categorySales || []).map(c => c.name);
  const catRevenue = (d?.categorySales || []).map(c => parseFloat(c.revenue));

  const chartBase = {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { color: '#1f2937' }, ticks: { color: '#6b7280', font: { size: 11 } } },
      y: { grid: { color: '#1f2937' }, ticks: { color: '#6b7280', font: { size: 11 } } },
    }
  };

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Welcome back — here's what's happening today</p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPICard icon={<DollarSign size={20}/>} color="amber" label="Today's Revenue"
          value={fmtShort(d?.today?.revenue || 0)}
          sub={`${d?.today?.growth >= 0 ? '+' : ''}${d?.today?.growth}% vs yesterday`}
          subColor={d?.today?.growth >= 0 ? 'text-green-400' : 'text-red-400'} />
        <KPICard icon={<ShoppingBag size={20}/>} color="blue" label="Today's Orders"
          value={d?.today?.orders || 0} sub="Completed orders today" />
        <KPICard icon={<TrendingUp size={20}/>} color="green" label="Monthly Revenue"
          value={fmtShort(d?.month?.revenue || 0)} sub={`${d?.month?.orders} orders this month`} />
        <KPICard icon={<Clock size={20}/>} color="orange" label="Active Orders"
          value={d?.activeOrders || 0} sub="Pending & preparing" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPICard icon={<Users size={20}/>} color="purple" label="Total Customers"
          value={d?.totalCustomers || 0} sub="Registered customers" />
        <KPICard icon={<AlertTriangle size={20}/>} color="red" label="Low Stock Alerts"
          value={d?.lowStockItems || 0} sub="Items need restocking"
          subColor={d?.lowStockItems > 0 ? 'text-red-400' : 'text-green-400'} />
        <div className="stat-card col-span-2">
          <div className="text-xs text-gray-400 mb-3 font-semibold uppercase tracking-wider">Sales by Category — Today</div>
          {catLabels.length ? (
            <div className="space-y-2">
              {catLabels.map((label, i) => {
                const max = Math.max(...catRevenue);
                const pct = max > 0 ? (catRevenue[i] / max) * 100 : 0;
                return (
                  <div key={label} className="flex items-center gap-3">
                    <div className="text-xs text-gray-400 w-20 truncate">{label}</div>
                    <div className="flex-1 h-1.5 bg-gray-700 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-500 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="text-xs font-semibold w-20 text-right">{fmtShort(catRevenue[i])}</div>
                  </div>
                );
              })}
            </div>
          ) : <div className="text-gray-500 text-sm">No sales today</div>}
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="card lg:col-span-2">
          <div className="text-sm font-semibold mb-4">Weekly Revenue</div>
          <div className="h-48">
            <Line data={{
              labels: weeklyLabels,
              datasets: [{
                data: weeklyRevenue, fill: true,
                borderColor: '#f59e0b', backgroundColor: 'rgba(245,158,11,0.08)',
                tension: 0.4, pointRadius: 3, pointBackgroundColor: '#f59e0b',
              }]
            }} options={chartBase} />
          </div>
        </div>
        <div className="card">
          <div className="text-sm font-semibold mb-4">Today — Hourly Sales</div>
          <div className="h-48">
            <Bar data={{
              labels: hourlyLabels.filter((_,i) => i >= 8 && i <= 22),
              datasets: [{
                data: hourlyData.slice(8, 23),
                backgroundColor: 'rgba(59,130,246,0.6)', borderRadius: 4,
              }]
            }} options={{ ...chartBase, scales: { ...chartBase.scales, x: { ...chartBase.scales.x, ticks: { ...chartBase.scales.x.ticks, maxTicksLimit: 6 } } } }} />
          </div>
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top Products */}
        <div className="card">
          <div className="text-sm font-semibold mb-4">Top Selling Items — Today</div>
          {(d?.topProducts || []).length ? (
            <div className="space-y-3">
              {d.topProducts.map((p, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 text-xs font-bold flex items-center justify-center flex-shrink-0">
                    {i + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{p.name}</div>
                    <div className="text-xs text-gray-400">{p.qty} sold</div>
                  </div>
                  <div className="text-sm font-semibold text-amber-400">{fmtShort(p.revenue)}</div>
                </div>
              ))}
            </div>
          ) : <div className="text-gray-500 text-sm">No sales data today</div>}
        </div>

        {/* Recent Orders */}
        <div className="card">
          <div className="text-sm font-semibold mb-4">Recent Transactions</div>
          <div className="space-y-2">
            {(d?.recentOrders || []).slice(0, 6).map((o, i) => (
              <div key={i} className="flex items-center gap-3 py-1.5">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium">{o.order_no}</div>
                  <div className="text-xs text-gray-400">{o.customer_name || 'Walk-in'}</div>
                </div>
                <span className={`badge text-xs ${
                  o.status === 'completed' ? 'badge-green' :
                  o.status === 'cancelled' ? 'badge-red' : 'badge-yellow'
                }`}>{o.status}</span>
                <div className="text-sm font-semibold">{fmtShort(o.total)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function KPICard({ icon, color, label, value, sub, subColor = 'text-gray-400' }) {
  const colors = {
    amber:  'text-amber-400 bg-amber-400/10',
    blue:   'text-blue-400 bg-blue-400/10',
    green:  'text-green-400 bg-green-400/10',
    orange: 'text-orange-400 bg-orange-400/10',
    purple: 'text-purple-400 bg-purple-400/10',
    red:    'text-red-400 bg-red-400/10',
  };
  return (
    <div className="stat-card">
      <div className={`inline-flex p-2 rounded-lg ${colors[color]} mb-3`}>{icon}</div>
      <div className="text-2xl font-syne font-bold mb-0.5">{value}</div>
      <div className="text-xs text-gray-400 mb-1">{label}</div>
      <div className={`text-xs ${subColor}`}>{sub}</div>
    </div>
  );
}
