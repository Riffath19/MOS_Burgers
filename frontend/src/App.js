import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/layout/Layout';

// Pages
import Login       from './pages/auth/Login';
import Dashboard   from './pages/dashboard/Dashboard';
import POS         from './pages/pos/POS';
import Orders      from './pages/orders/Orders';
import OrderDetail from './pages/orders/OrderDetail';
import Products    from './pages/products/Products';
import Inventory   from './pages/inventory/Inventory';
import Customers   from './pages/customers/Customers';
import Employees   from './pages/employees/Employees';
import Kitchen     from './pages/kitchen/Kitchen';
import Reports     from './pages/reports/Reports';
import Refunds     from './pages/refunds/Refunds';
import Settings    from './pages/settings/Settings';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30000 } } });

function PrivateRoute({ children, permission }) {
  const { user, loading, can } = useAuth();
  if (loading) return <div className="flex items-center justify-center h-screen bg-gray-950"><div className="animate-spin w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full"/></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (permission && !can(permission)) return <Navigate to="/" replace />;
  return children;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Toaster position="top-right" toastOptions={{ duration: 3000, style: { background: '#1f2937', color: '#f9fafb', border: '1px solid #374151' } }} />
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/kitchen" element={<PrivateRoute><Kitchen /></PrivateRoute>} />
            <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
              <Route index element={<Dashboard />} />
              <Route path="pos"        element={<PrivateRoute permission="pos"><POS /></PrivateRoute>} />
              <Route path="orders"     element={<Orders />} />
              <Route path="orders/:id" element={<OrderDetail />} />
              <Route path="products"   element={<PrivateRoute permission="products"><Products /></PrivateRoute>} />
              <Route path="inventory"  element={<PrivateRoute permission="inventory"><Inventory /></PrivateRoute>} />
              <Route path="customers"  element={<Customers />} />
              <Route path="employees"  element={<PrivateRoute permission="employees"><Employees /></PrivateRoute>} />
              <Route path="reports"    element={<PrivateRoute permission="reports"><Reports /></PrivateRoute>} />
              <Route path="refunds"    element={<Refunds />} />
              <Route path="settings"   element={<PrivateRoute permission="settings"><Settings /></PrivateRoute>} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
