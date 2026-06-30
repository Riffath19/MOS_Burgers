import React, { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getKitchenOrders, updateKitchenStatus } from '../../services/api';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import { Clock, CheckCircle, ChefHat, Bell } from 'lucide-react';

const STATUS_FLOW = { pending: 'preparing', preparing: 'ready', ready: 'completed' };
const STATUS_LABELS = { pending: 'New Order', preparing: 'Preparing', ready: 'Ready to Serve' };
const STATUS_COLORS = {
  pending:   'border-amber-500 bg-amber-500/5',
  preparing: 'border-blue-500 bg-blue-500/5',
  ready:     'border-green-500 bg-green-500/5',
};

function elapsed(created) {
  const diff = Math.floor((Date.now() - new Date(created).getTime()) / 1000);
  if (diff < 60) return `${diff}s`;
  return `${Math.floor(diff / 60)}m ${diff % 60}s`;
}

export default function Kitchen() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['kitchen-orders'],
    queryFn: getKitchenOrders,
    refetchInterval: 15000,
  });

  const updateMut = useMutation({
    mutationFn: ({ id, status }) => updateKitchenStatus(id, status),
    onSuccess: () => qc.invalidateQueries(['kitchen-orders']),
    onError: () => toast.error('Failed to update status'),
  });

  // Socket.IO real-time
  useEffect(() => {
    const socket = io(process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000');
    socket.emit('join_kitchen');
    socket.on('new_order', () => {
      qc.invalidateQueries(['kitchen-orders']);
      toast('🔔 New order received!', { icon: '🍔', duration: 4000 });
    });
    socket.on('order_status', () => qc.invalidateQueries(['kitchen-orders']));
    return () => socket.disconnect();
  }, [qc]);

  const orders = data?.data?.data || [];
  const pending    = orders.filter(o => o.status === 'pending');
  const preparing  = orders.filter(o => o.status === 'preparing');
  const ready      = orders.filter(o => o.status === 'ready');

  const columns = [
    { label: 'New Orders',   icon: <Bell size={16}/>,        color: 'text-amber-400', items: pending },
    { label: 'Preparing',    icon: <ChefHat size={16}/>,     color: 'text-blue-400',  items: preparing },
    { label: 'Ready',        icon: <CheckCircle size={16}/>, color: 'text-green-400', items: ready },
  ];

  return (
    <div className="kitchen-layout p-4 min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="text-3xl">🍔</div>
          <div>
            <h1 className="font-syne text-2xl font-bold text-white">Kitchen Display</h1>
            <p className="text-gray-500 text-sm">{orders.length} active orders</p>
          </div>
        </div>
        <div className="text-gray-400 text-sm">{new Date().toLocaleTimeString()}</div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20"><div className="loading-spinner w-10 h-10"/></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {columns.map(col => (
            <div key={col.label}>
              <div className={`flex items-center gap-2 mb-3 ${col.color}`}>
                {col.icon}
                <span className="font-syne font-bold">{col.label}</span>
                <span className="ml-auto bg-gray-800 text-white text-xs rounded-full px-2 py-0.5">{col.items.length}</span>
              </div>
              <div className="space-y-3">
                {col.items.length === 0 && (
                  <div className="kitchen-card p-6 text-center text-gray-600 text-sm">No orders</div>
                )}
                {col.items.map(order => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    onAdvance={() => {
                      const next = STATUS_FLOW[order.status];
                      if (next) updateMut.mutate({ id: order.id, status: next });
                    }}
                    loading={updateMut.isPending}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function OrderCard({ order, onAdvance, loading }) {
  const colorClass = STATUS_COLORS[order.status] || '';
  const nextLabel = { pending: '▶ Start Cooking', preparing: '✓ Mark Ready', ready: '✔ Served' };

  return (
    <div className={`kitchen-card border-l-4 ${colorClass} fade-in`}>
      <div className="p-3 border-b border-gray-800">
        <div className="flex items-center justify-between">
          <span className="font-syne font-bold text-white">{order.order_no}</span>
          <span className="text-xs text-gray-500 flex items-center gap-1">
            <Clock size={11}/> {elapsed(order.created_at)}
          </span>
        </div>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-xs text-gray-400">{order.customer_name}</span>
          <span className={`badge text-xs ${
            order.order_type === 'dine_in' ? 'badge-blue' :
            order.order_type === 'takeaway' ? 'badge-yellow' : 'badge-green'
          }`}>{order.order_type.replace('_', ' ')}</span>
          {order.table_no && <span className="text-xs text-gray-400">Table {order.table_no}</span>}
        </div>
        {order.notes && <div className="text-xs text-amber-400 mt-1 italic">📝 {order.notes}</div>}
      </div>

      <div className="p-3 space-y-1.5">
        {(order.items || []).map((item, i) => (
          <div key={i} className="flex items-start gap-2">
            <span className="text-amber-400 font-bold text-sm w-5 text-center flex-shrink-0">×{item.quantity}</span>
            <div>
              <div className="text-sm text-white">{item.product_name}</div>
              {item.notes && <div className="text-xs text-gray-500 italic">{item.notes}</div>}
            </div>
            <div className="ml-auto">
              <span className="text-xs text-gray-500">{item.prep_time_mins}min</span>
            </div>
          </div>
        ))}
      </div>

      <div className="p-3 pt-0">
        <button onClick={onAdvance} disabled={loading || order.status === 'completed'}
          className={`btn w-full justify-center text-xs ${
            order.status === 'pending'   ? 'btn-primary' :
            order.status === 'preparing' ? 'btn-success' : 'btn-secondary'
          }`}>
          {nextLabel[order.status] || '✔ Done'}
        </button>
      </div>
    </div>
  );
}
