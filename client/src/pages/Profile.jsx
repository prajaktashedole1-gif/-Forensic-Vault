import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { User, Shield, Mail, Clock, Lock, Monitor, Bell, Trash2 } from 'lucide-react';
import { formatDate } from '../utils/formatters';
import api from '../utils/api';
import toast from 'react-hot-toast';

export default function Profile() {
  const { user, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const [sessions, setSessions] = useState([]);
  const [currentJti, setCurrentJti] = useState(null);
  const [prefs, setPrefs] = useState({
    critical_alerts: 1, high_alerts: 1, medium_alerts: 1, low_alerts: 1, email_enabled: 1, sse_enabled: 1,
  });
  const [savingPrefs, setSavingPrefs] = useState(false);

  const loadAccountSecurity = async () => {
    try {
      const [sRes, pRes] = await Promise.all([
        api.get('/auth/sessions'),
        api.get('/notifications/preferences'),
      ]);
      setSessions(sRes.data.sessions || []);
      setCurrentJti(sRes.data.current_jti);
      if (pRes.data.preferences) setPrefs(pRes.data.preferences);
    } catch { /* ignore */ }
  };

  useEffect(() => { loadAccountSecurity(); }, []);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) { toast.error('Passwords do not match'); return; }
    if (newPassword.length < 6) { toast.error('Password must be at least 6 characters'); return; }
    setLoading(true);
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      toast.success('Password changed successfully');
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  };

  const handleRevokeSession = async (jti) => {
    try {
      await api.delete(`/auth/sessions/${jti}`);
      toast.success('Session revoked');
      if (jti === currentJti) {
        await logout();
        return;
      }
      await loadAccountSecurity();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to revoke session');
    }
  };

  const handleSavePrefs = async (e) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const r = await api.put('/notifications/preferences', prefs);
      setPrefs(r.data.preferences);
      toast.success('Notification preferences updated');
    } catch {
      toast.error('Failed to save preferences');
    } finally {
      setSavingPrefs(false);
    }
  };

  const roleColors = { admin: 'from-red-500 to-red-700', investigator: 'from-cyan-500 to-cyan-700', viewer: 'from-emerald-500 to-emerald-700', auditor: 'from-amber-500 to-amber-700' };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      <h1 className="text-2xl font-bold text-white">Profile, Sessions &amp; Preferences</h1>

      <div className="glass-card p-6">
        <div className="flex items-center gap-4 mb-6">
          <div className={`w-16 h-16 rounded-full bg-gradient-to-br ${roleColors[user?.role] || 'from-cyan-500 to-cyan-700'} flex items-center justify-center`}>
            <User size={28} className="text-white" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">{user?.full_name}</h2>
            <p className="text-sm text-slate-400 capitalize">{user?.role}</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            [User, 'Username', user?.username],
            [Mail, 'Email', user?.email],
            [Shield, 'Role', user?.role],
            [Clock, 'Member Since', formatDate(user?.created_at)],
          ].map(([Icon, label, value]) => (
            <div key={label} className="flex items-center gap-3 p-3 rounded-lg bg-[#0a0e1a] border border-[#1e293b]">
              <Icon size={16} className="text-cyan-500 shrink-0" />
              <div>
                <p className="text-xs text-slate-500">{label}</p>
                <p className="text-sm text-white capitalize">{value}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Change Password */}
        <div className="glass-card p-6">
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2"><Lock size={16} className="text-cyan-500" /> Change Password</h3>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5 uppercase tracking-wider">Current Password</label>
              <input type="password" className="input-field" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5 uppercase tracking-wider">New Password</label>
              <input type="password" className="input-field" value={newPassword} onChange={e => setNewPassword(e.target.value)} required minLength={6} />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5 uppercase tracking-wider">Confirm New Password</label>
              <input type="password" className="input-field" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
            </div>
            <button type="submit" disabled={loading} className="btn-primary flex items-center gap-2">
              {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Lock size={16} />}
              {loading ? 'Changing...' : 'Change Password'}
            </button>
          </form>
        </div>

        {/* Notification Preferences */}
        <div className="glass-card p-6">
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2"><Bell size={16} className="text-cyan-500" /> Notification Preferences</h3>
          <form onSubmit={handleSavePrefs} className="space-y-3 text-sm">
            {[
              ['critical_alerts', 'Critical Priority Alerts (Integrity / Intrusion)'],
              ['high_alerts', 'High Priority Alerts (Phishing / Duplicates)'],
              ['medium_alerts', 'Medium Priority Alerts (Custody Transfers)'],
              ['low_alerts', 'Low Priority Updates (Case Activity)'],
              ['sse_enabled', 'Real-Time Browser Stream (SSE)'],
              ['email_enabled', 'Email Alert Delivery'],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center justify-between p-2.5 rounded-lg bg-[#0a0e1a] border border-[#1e293b] cursor-pointer">
                <span className="text-xs text-slate-200">{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(prefs[key])}
                  onChange={e => setPrefs({ ...prefs, [key]: e.target.checked ? 1 : 0 })}
                  className="w-4 h-4 accent-cyan-500"
                />
              </label>
            ))}
            <button type="submit" disabled={savingPrefs} className="btn-primary text-sm w-full mt-2">
              {savingPrefs ? 'Saving...' : 'Save Preferences'}
            </button>
          </form>
        </div>
      </div>

      {/* Session Management */}
      <div className="glass-card p-6">
        <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
          <Monitor size={16} className="text-cyan-500" /> Active &amp; Recent Sessions ({sessions.length})
        </h3>
        {sessions.length === 0 ? (
          <p className="text-xs text-slate-500">No session history recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {sessions.map(s => (
              <div key={s.jti} className="p-3 rounded-lg bg-[#0a0e1a] border border-[#1e293b] flex items-center justify-between gap-3 flex-wrap text-xs">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-cyan-400">{s.jti.slice(0, 12)}...</span>
                    {s.jti === currentJti && <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">CURRENT</span>}
                    {s.revoked ? (
                      <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 text-[10px] font-bold">REVOKED</span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-400 text-[10px] font-bold">ACTIVE</span>
                    )}
                  </div>
                  <p className="text-slate-400 mt-1 truncate">IP: {s.ip_address || 'local'} · {s.user_agent || 'Browser'}</p>
                  <p className="text-[11px] text-slate-500">Started: {formatDate(s.created_at)}</p>
                </div>
                {!s.revoked && (
                  <button onClick={() => handleRevokeSession(s.jti)} className="btn-danger text-xs px-3 py-1.5 flex items-center gap-1">
                    <Trash2 size={13} /> Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
