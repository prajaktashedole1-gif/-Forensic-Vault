import { useState, useEffect, useRef } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import {
  Menu, Search, Bell, Sun, Moon, CheckCheck, FolderOpen, HardDrive,
  AlertTriangle, Info, CheckCircle2, ShieldAlert, X,
} from 'lucide-react';
import Sidebar from './Sidebar';
import { useTheme } from '../contexts/ThemeContext';
import { useNotifications } from '../contexts/NotificationContext';
import { useAuth } from '../contexts/AuthContext';
import api from '../utils/api';
import { formatDate } from '../utils/formatters';

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifPriority, setNotifPriority] = useState('all');
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const notifRef = useRef(null);
  const searchRef = useRef(null);

  const { theme, toggleTheme } = useTheme();
  const { notifications, unreadCount, connected, markAsRead, markAsUnread, markAllRead } = useNotifications();
  const { user } = useAuth();
  const navigate = useNavigate();

  // Close dropdowns on outside click
  useEffect(() => {
    const onClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchResults(null);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  // Debounced global search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) { setSearchResults(null); return; }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const r = await api.get('/search', { params: { q: trimmed } });
        setSearchResults(r.data);
      } catch { /* ignore */ }
      finally { setSearching(false); }
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const handleNotifClick = async (n) => {
    if (!n.is_read) await markAsRead(n.id);
    setNotifOpen(false);
    if (n.link) navigate(n.link);
  };

  const severityIcon = (sev) => {
    if (sev === 'critical') return <ShieldAlert size={14} className="text-red-400 shrink-0 mt-0.5" />;
    if (sev === 'high' || sev === 'warning') return <AlertTriangle size={14} className="text-orange-400 shrink-0 mt-0.5" />;
    if (sev === 'medium') return <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />;
    if (sev === 'success') return <CheckCircle2 size={14} className="text-emerald-400 shrink-0 mt-0.5" />;
    return <Info size={14} className="text-cyan-400 shrink-0 mt-0.5" />;
  };

  const getPriorityBucket = (sev) => {
    if (sev === 'critical') return 'critical';
    if (sev === 'high' || sev === 'warning') return 'high';
    if (sev === 'medium') return 'medium';
    return 'low';
  };

  const filteredNotifs = notifPriority === 'all'
    ? notifications
    : notifications.filter(n => getPriorityBucket(n.severity) === notifPriority);

  return (
    <div className="flex h-screen bg-[#0a0e1a] bg-grid overflow-hidden">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <header className="h-16 px-4 sm:px-6 border-b border-[#1e293b] bg-[#0c1221]/90 backdrop-blur-md flex items-center justify-between gap-3 shrink-0 z-30">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-lg hover:bg-[#1e293b] text-slate-400 lg:hidden"
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>

            {/* Global Quick Search */}
            <div ref={searchRef} className="relative flex-1 max-w-md">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Quick search cases, hashes, files, tags..."
                className="input-field pl-9 pr-8 py-1.5 text-sm"
              />
              {query && (
                <button
                  onClick={() => { setQuery(''); setSearchResults(null); }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  <X size={14} />
                </button>
              )}

              {searchResults && (
                <div className="absolute left-0 right-0 mt-2 rounded-xl bg-[#0c1221] border border-[#1e293b] shadow-2xl p-2 z-50 max-h-96 overflow-y-auto">
                  {searching ? (
                    <p className="text-xs text-slate-400 p-3 text-center">Searching vault...</p>
                  ) : searchResults.cases.length === 0 && searchResults.evidence.length === 0 ? (
                    <p className="text-xs text-slate-500 p-3 text-center">No matching cases or evidence.</p>
                  ) : (
                    <div className="space-y-2">
                      {searchResults.cases.length > 0 && (
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-slate-500 px-2 py-1">Cases ({searchResults.cases.length})</p>
                          {searchResults.cases.map(c => (
                            <button
                              key={`c-${c.id}`}
                              onClick={() => { setSearchResults(null); setQuery(''); navigate(`/cases/${c.id}`); }}
                              className="w-full text-left flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-cyan-500/10 transition-colors"
                            >
                              <FolderOpen size={14} className="text-cyan-400 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-medium text-white truncate">{c.case_number} — {c.title}</p>
                                <p className="text-[10px] text-slate-500 uppercase">{c.status} · {c.priority}</p>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.evidence.length > 0 && (
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-slate-500 px-2 py-1">Evidence ({searchResults.evidence.length})</p>
                          {searchResults.evidence.map(e => (
                            <button
                              key={`e-${e.id}`}
                              onClick={() => { setSearchResults(null); setQuery(''); navigate(`/evidence/${e.id}`); }}
                              className="w-full text-left flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-cyan-500/10 transition-colors"
                            >
                              <HardDrive size={14} className="text-emerald-400 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-medium text-white truncate">{e.original_name}</p>
                                <p className="text-[10px] text-slate-500 font-mono truncate">{e.case_number} · {e.sha256_hash.slice(0, 16)}...</p>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Live Stream Indicator */}
            <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0f172a] border border-[#1e293b] text-[11px] text-slate-400">
              <span className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-500'}`} />
              <span>{connected ? 'Live Alerts' : 'Offline'}</span>
            </div>

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-[#1e293b] bg-[#0f172a] text-slate-400 hover:text-cyan-400 transition-colors"
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            {/* Notifications Dropdown */}
            <div ref={notifRef} className="relative">
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative p-2 rounded-lg border border-[#1e293b] bg-[#0f172a] text-slate-400 hover:text-cyan-400 transition-colors"
                aria-label="Notifications"
              >
                <Bell size={17} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-[#0c1221] border border-[#1e293b] shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#1e293b] flex items-center justify-between">
                    <span className="text-xs font-semibold text-white uppercase tracking-wider">
                      Alerts &amp; History ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 && (
                      <button onClick={markAllRead} className="text-[11px] text-cyan-400 hover:underline flex items-center gap-1">
                        <CheckCheck size={12} /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="px-3 py-2 border-b border-[#1e293b] flex gap-1.5 flex-wrap">
                    {['all', 'critical', 'high', 'medium', 'low'].map(p => (
                      <button
                        key={p}
                        onClick={() => setNotifPriority(p)}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                          notifPriority === p ? 'bg-cyan-500/20 text-cyan-400' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[#1e293b]">
                    {filteredNotifs.length === 0 ? (
                      <p className="text-xs text-slate-500 p-6 text-center">No notifications in this priority.</p>
                    ) : (
                      filteredNotifs.map(n => (
                        <div
                          key={n.id}
                          className={`px-4 py-3 hover:bg-cyan-500/5 transition-colors flex items-start gap-2.5 ${
                            !n.is_read ? 'bg-cyan-500/[0.04]' : 'opacity-75'
                          }`}
                        >
                          {severityIcon(n.severity)}
                          <div className="min-w-0 flex-1 cursor-pointer" onClick={() => handleNotifClick(n)}>
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-white truncate">{n.title}</p>
                              <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-[#1e293b] text-slate-400">
                                {getPriorityBucket(n.severity)}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{n.message}</p>
                            <p className="text-[10px] text-slate-500 mt-1">{formatDate(n.created_at)}</p>
                          </div>
                          <button
                            onClick={() => (n.is_read ? markAsUnread(n.id) : markAsRead(n.id))}
                            className="text-[10px] text-cyan-400 hover:underline shrink-0"
                            title={n.is_read ? 'Mark unread' : 'Mark read'}
                          >
                            {n.is_read ? 'Unread' : 'Read'}
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <span className="hidden sm:inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              {user?.role}
            </span>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
