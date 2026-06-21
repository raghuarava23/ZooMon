import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  LayoutDashboard, PawPrint, Home, Stethoscope, UtensilsCrossed,
  Users, Wrench, Package, AlertTriangle, BarChart3, LogOut, Shield,
  Activity, Radio
} from 'lucide-react';

const navItems = [
  { to: '/',           label: 'Dashboard',   icon: LayoutDashboard, roles: ['ADMIN', 'VETERINARIAN', 'ZOOKEEPER'] },
  { to: '/digital-twin', label: 'Digital Twin', icon: Radio, roles: ['ADMIN', 'VETERINARIAN', 'ZOOKEEPER'] },
  { to: '/animals',    label: 'Animals',      icon: PawPrint, roles: ['ADMIN', 'VETERINARIAN', 'ZOOKEEPER'] },
  { to: '/enclosures', label: 'Enclosures',   icon: Home, roles: ['ADMIN', 'VETERINARIAN', 'ZOOKEEPER'] },
  { to: '/veterinary', label: 'Veterinary',   icon: Stethoscope, roles: ['ADMIN', 'VETERINARIAN'] },
  { to: '/feeding',    label: 'Feeding',      icon: UtensilsCrossed, roles: ['ADMIN', 'ZOOKEEPER'] },
  { to: '/incidents',  label: 'Incidents',    icon: AlertTriangle, roles: ['ADMIN', 'VETERINARIAN', 'ZOOKEEPER'] },
  { to: '/analytics',  label: 'Analytics',    icon: Activity, roles: ['ADMIN', 'VETERINARIAN'] },
  { to: '/staff',      label: 'Staff',        icon: Users, roles: ['ADMIN'] },
  { to: '/assets',     label: 'Assets',       icon: Wrench, roles: ['ADMIN'] },
  { to: '/inventory',  label: 'Inventory',    icon: Package, roles: ['ADMIN'] },
  { to: '/reports',    label: 'Reports',      icon: BarChart3, roles: ['ADMIN'] },
];

export default function Sidebar() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside className="fixed inset-y-0 left-0 w-60 bg-surface-card border-r border-surface-border flex flex-col z-30">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-surface-border">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-brand-600 flex items-center justify-center shadow-lg shadow-brand-900/50">
            <PawPrint className="w-5 h-5 text-slate-900" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 leading-tight">SZMP</p>
            <p className="text-[10px] text-slate-500 leading-tight">Zoo Management</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {navItems.map(({ to, label, icon: Icon, roles }) => {
          if (roles && !roles.includes(user?.role)) return null;
          return (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-brand-600/20 text-brand-400 border border-brand-600/30'
                    : 'text-slate-600 hover:text-slate-100 hover:bg-surface-border/60'
                }`
              }
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {label}
            </NavLink>
          );
        })}
      </nav>

      {/* User footer */}
      <div className="px-3 py-4 border-t border-surface-border space-y-2">
        <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-surface/60">
          <div className="w-7 h-7 rounded-full bg-brand-700 flex items-center justify-center flex-shrink-0">
            <span className="text-xs font-bold text-brand-200">
              {user?.name?.charAt(0) ?? 'U'}
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-800 truncate">{user?.name}</p>
            <p className="text-[10px] text-slate-500">{user?.role}</p>
          </div>
          {isAdmin && <Shield className="w-3 h-3 text-brand-400 flex-shrink-0 ml-auto" />}
        </div>
        <button onClick={handleLogout} className="btn-ghost w-full justify-start text-red-400 hover:text-red-300 hover:bg-red-900/20">
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
