import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const navItems = [
  { to: '/',          icon: '📊', label: 'Dashboard' },
  { to: '/pos',       icon: '🛒', label: 'POS',        perm: 'pos' },
  { to: '/orders',    icon: '📋', label: 'Orders' },
  { to: '/products',  icon: '🍔', label: 'Menu Items', perm: 'products' },
  { to: '/inventory', icon: '🏪', label: 'Inventory',  perm: 'inventory' },
  { to: '/customers', icon: '👥', label: 'Customers' },
  { to: '/employees', icon: '👤', label: 'Employees',  perm: 'employees' },
  { to: '/kitchen',   icon: '👨‍🍳', label: 'Kitchen' },
  { to: '/reports',   icon: '📈', label: 'Reports',    perm: 'reports' },
  { to: '/refunds',   icon: '↩️',  label: 'Refunds' },
  { to: '/settings',  icon: '⚙️',  label: 'Settings',  perm: 'settings' },
];

export default function Layout() {
  const { user, logout, can } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = () => { logout(); navigate('/login'); };
  const visible = navItems.filter(n => !n.perm || can(n.perm));

  return (
    <div className="app-layout">
      <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
        <div className="flex items-center gap-3 px-4 py-5 border-b border-gray-700">
          <div className="w-9 h-9 bg-amber-500 rounded-lg flex items-center justify-center text-xl flex-shrink-0">🍔</div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="font-bold text-sm truncate">MOS Burgers</div>
              <div className="text-xs text-gray-400">Enterprise POS</div>
            </div>
          )}
          <button onClick={() => setCollapsed(!collapsed)} className="text-gray-500 hover:text-gray-300 text-xs ml-auto">
            {collapsed ? '→' : '←'}
          </button>
        </div>
        <nav className="flex-1 py-3 overflow-y-auto">
          {visible.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="flex-shrink-0">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-gray-700 p-3">
          {!collapsed && (
            <div className="flex items-center gap-2 px-2 py-1 mb-2">
              <div className="w-8 h-8 rounded-full bg-amber-500 flex items-center justify-center text-black font-bold text-sm flex-shrink-0">
                {user?.firstName?.[0]}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{user?.firstName} {user?.lastName}</div>
                <div className="text-xs text-gray-400 capitalize">{user?.role}</div>
              </div>
            </div>
          )}
          <button onClick={handleLogout} className="nav-item w-full" style={{color:'#f87171'}}>
            <span>🚪</span><span className="nav-label">Logout</span>
          </button>
        </div>
      </aside>
      <div className="main-content flex flex-col">
        <header className="flex items-center justify-between px-6 py-3 border-b border-gray-800 sticky top-0 z-20" style={{background:'rgba(17,24,39,0.9)'}}>
          <div className="text-xs text-gray-400">{new Date().toLocaleDateString('en-LK',{weekday:'short',day:'numeric',month:'long',year:'numeric'})}</div>
          <div className="text-xs text-gray-500">MOS Burgers POS v2.0</div>
        </header>
        <main className="flex-1 p-6 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
