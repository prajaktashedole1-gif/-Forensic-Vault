import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  LayoutDashboard, FolderOpen, HardDrive, Network, Sparkles,
  ScrollText, FileBarChart, Users, DatabaseBackup, Shield, LogOut, User, X,
} from 'lucide-react';

export default function Sidebar({ isOpen = false, onClose = () => {} }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => { await logout(); navigate('/login'); };

  const links = [
    { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/cases', icon: FolderOpen, label: 'Cases' },
    { to: '/case-map', icon: Network, label: 'Case Map' },
    { to: '/evidence', icon: HardDrive, label: 'Evidence' },
    { to: '/assistant', icon: Sparkles, label: 'AI Assistant' },
    { to: '/audit', icon: ScrollText, label: 'Audit Logs' },
    { to: '/reports', icon: FileBarChart, label: 'Reports' },
  ];
  if (user?.role === 'admin') {
    links.push({ to: '/users', icon: Users, label: 'Users' });
    links.push({ to: '/backup', icon: DatabaseBackup, label: 'Backup & Recovery' });
  }

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 h-screen flex flex-col border-r border-[#1e293b] bg-[#0c1221] shrink-0 transition-transform duration-200 lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Logo */}
        <div className="p-5 flex items-center justify-between border-b border-[#1e293b]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-cyan-500 to-cyan-700 flex items-center justify-center shrink-0">
              <Shield size={20} className="text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-white tracking-wide">Forensic Vault</h1>
              <p className="text-[10px] text-cyan-500 font-medium tracking-widest uppercase">Enterprise v3.0</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#1e293b] text-slate-400 lg:hidden">
            <X size={18} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {links.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={onClose}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* User section */}
        <div className="p-4 border-t border-[#1e293b]">
          <NavLink to="/profile" onClick={onClose} className="flex items-center gap-3 mb-3 hover:opacity-80 transition-opacity">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-600 to-emerald-600 flex items-center justify-center shrink-0">
              <User size={14} className="text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-white truncate">{user?.full_name}</p>
              <p className="text-[11px] text-cyan-400 capitalize">
                {user?.role === 'auditor' ? 'Viewer (Auditor)' : user?.role}
              </p>
            </div>
          </NavLink>
          <button onClick={handleLogout} className="flex items-center gap-2 text-sm text-slate-400 hover:text-red-400 transition-colors w-full">
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}
