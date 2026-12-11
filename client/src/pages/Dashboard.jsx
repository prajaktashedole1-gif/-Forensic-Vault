import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart, Bar, PieChart, Pie, Cell, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import {
  Briefcase, FolderOpen, HardDrive, Users, ArrowRight,
  ShieldCheck, AlertTriangle, Copy, Database, Sparkles,
} from 'lucide-react';
import api from '../utils/api';
import { formatDate, formatFileSize } from '../utils/formatters';

const COLORS = ['#06b6d4', '#10b981', '#64748b', '#475569'];
const RISK_COLORS = { critical: '#ef4444', high: '#f97316', medium: '#eab308', low: '#10b981' };
const PRIORITY_COLORS = { critical: '#ef4444', high: '#f97316', medium: '#eab308', low: '#64748b' };

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [days, setDays] = useState(180);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    setLoading(true);
    api.get('/dashboard/stats', { params: { days } })
      .then(r => setStats(r.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [days]);

  if (loading && !stats) {
    return <div className="flex items-center justify-center h-64"><div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" /></div>;
  }
  if (!stats) return <p className="text-slate-400">Failed to load dashboard.</p>;

  const integrityPct = stats.totalEvidence > 0
    ? Math.round((stats.verifiedCount / stats.totalEvidence) * 100)
    : 100;

  const statCards = [
    { label: 'Total Cases', value: stats.totalCases, icon: Briefcase, color: 'from-cyan-500 to-cyan-700', to: '/cases' },
    { label: 'Active Cases', value: stats.openCases, icon: FolderOpen, color: 'from-emerald-500 to-emerald-700', to: '/cases?status=in_progress' },
    { label: 'Evidence Files', value: stats.totalEvidence, icon: HardDrive, color: 'from-violet-500 to-violet-700', to: '/evidence' },
    { label: 'Active Users', value: stats.totalUsers, icon: Users, color: 'from-amber-500 to-amber-700', to: null },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Forensic Command Dashboard</h1>
          <p className="text-sm text-slate-400 mt-1">Real-time case intelligence, integrity posture &amp; evidence analytics</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-400 uppercase tracking-wider">Range:</label>
          <select className="input-field w-auto text-xs py-1.5" value={days} onChange={e => setDays(Number(e.target.value))}>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
            <option value={180}>Last 6 Months</option>
            <option value={365}>Last 12 Months</option>
          </select>
        </div>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(({ label, value, icon: Icon, color, to }) => (
          <div
            key={label}
            onClick={() => to && navigate(to)}
            className={`glass-card glass-card-hover p-5 ${to ? 'cursor-pointer' : ''}`}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">{label}</p>
                <p className="text-3xl font-bold text-white mt-2 font-mono">{value}</p>
              </div>
              <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center opacity-85`}>
                <Icon size={22} className="text-white" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Security & Forensics Health Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-4 flex items-center gap-3">
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${stats.tamperedCount > 0 ? 'bg-red-500/15 text-red-400' : 'bg-emerald-500/15 text-emerald-400'}`}>
            {stats.tamperedCount > 0 ? <AlertTriangle size={20} /> : <ShieldCheck size={20} />}
          </div>
          <div>
            <p className="text-[11px] text-slate-400 uppercase">Integrity Health</p>
            <p className="text-lg font-bold font-mono text-white">{integrityPct}% ({stats.verifiedCount}/{stats.totalEvidence})</p>
          </div>
        </div>
        <div onClick={() => navigate('/evidence?duplicates_only=true')} className="glass-card glass-card-hover p-4 flex items-center gap-3 cursor-pointer">
          <div className="w-10 h-10 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center">
            <Copy size={19} />
          </div>
          <div>
            <p className="text-[11px] text-slate-400 uppercase">Duplicate SHA-256 Groups</p>
            <p className="text-lg font-bold font-mono text-white">{stats.duplicateCount}</p>
          </div>
        </div>
        <div className="glass-card p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-cyan-500/15 text-cyan-400 flex items-center justify-center">
            <Database size={19} />
          </div>
          <div>
            <p className="text-[11px] text-slate-400 uppercase">Vault Storage Used</p>
            <p className="text-lg font-bold font-mono text-white">{formatFileSize(stats.totalStorageBytes)}</p>
          </div>
        </div>
        <div onClick={() => navigate('/case-map')} className="glass-card glass-card-hover p-4 flex items-center gap-3 cursor-pointer">
          <div className="w-10 h-10 rounded-lg bg-violet-500/15 text-violet-400 flex items-center justify-center">
            <Sparkles size={19} />
          </div>
          <div>
            <p className="text-[11px] text-slate-400 uppercase">Linked Case Edges</p>
            <p className="text-lg font-bold font-mono text-white">{stats.relationshipsCount}</p>
          </div>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Audit &amp; Investigation Activity (Last 14 Days)</h3>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={stats.activityByDay || []}>
              <defs>
                <linearGradient id="actGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="day" tick={{ fill: '#64748b', fontSize: 11 }} />
              <YAxis tick={{ fill: '#64748b', fontSize: 11 }} allowDecimals={false} />
              <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8, color: '#e2e8f0' }} />
              <Area type="monotone" dataKey="count" stroke="#06b6d4" fillOpacity={1} fill="url(#actGrad)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Cases by Status (Click slice to filter)</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={stats.casesByStatus}
                cx="50%" cy="50%" innerRadius={50} outerRadius={80}
                dataKey="count" nameKey="status"
                label={({ status, count }) => `${status} (${count})`}
                onClick={(entry) => entry?.status && navigate(`/cases?status=${entry.status}`)}
                style={{ cursor: 'pointer' }}
              >
                {stats.casesByStatus.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8, color: '#e2e8f0' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Evidence Uploaded by Month</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={stats.evidenceByMonth}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 11 }} />
              <YAxis tick={{ fill: '#64748b', fontSize: 11 }} allowDecimals={false} />
              <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8, color: '#e2e8f0' }} />
              <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Evidence Categories &amp; AI Threat Risk</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-slate-400 uppercase mb-2">By File Category</p>
              {stats.evidenceByType?.length ? (
                <div className="space-y-2">
                  {stats.evidenceByType.map(item => (
                    <div key={item.category} className="flex items-center justify-between p-2.5 rounded-lg bg-[#0a0e1a] border border-[#1e293b] text-xs">
                      <span className="text-slate-300">{item.category}</span>
                      <span className="font-mono font-bold text-cyan-400">{item.count}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="text-xs text-slate-500 py-4">No evidence uploaded yet.</p>}
            </div>

            <div>
              <p className="text-xs text-slate-400 uppercase mb-2">AI Threat Scans</p>
              {stats.analysisByRisk?.length ? (
                <div className="space-y-2">
                  {stats.analysisByRisk.map(item => (
                    <div key={item.risk_level} className="flex items-center justify-between p-2.5 rounded-lg bg-[#0a0e1a] border border-[#1e293b] text-xs">
                      <span className="capitalize flex items-center gap-2 text-slate-300">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ background: RISK_COLORS[item.risk_level] || '#64748b' }} />
                        {item.risk_level}
                      </span>
                      <span className="font-mono font-bold text-white">{item.count}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="text-xs text-slate-500 py-4">No AI scans run yet.</p>}
            </div>
          </div>
        </div>
      </div>

      {/* Priority Cards + Investigator Workload */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Cases by Priority &amp; Resolution</h3>
            <span className="text-xs font-mono text-cyan-400">
              {stats.totalCases > 0 ? Math.round(((stats.closedCases || 0) / stats.totalCases) * 100) : 0}% Resolved
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#0a0e1a] border border-[#1e293b] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all"
              style={{ width: `${stats.totalCases > 0 ? Math.round(((stats.closedCases || 0) / stats.totalCases) * 100) : 0}%` }}
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {stats.casesByPriority.map(({ priority, count }) => (
              <div
                key={priority}
                onClick={() => navigate(`/cases?priority=${priority}`)}
                className="rounded-lg border border-[#1e293b] p-4 text-center cursor-pointer hover:border-cyan-500/40 transition-colors"
              >
                <div className="w-3 h-3 rounded-full mx-auto mb-2" style={{ background: PRIORITY_COLORS[priority] || '#64748b' }} />
                <p className="text-2xl font-bold text-white font-mono">{count}</p>
                <p className="text-xs text-slate-400 capitalize mt-1">{priority}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Investigator Workload</h3>
          <div className="space-y-2">
            {(stats.topInvestigators || []).map(inv => (
              <div key={inv.id} className="flex items-center justify-between p-2.5 rounded-lg bg-[#0a0e1a] border border-[#1e293b] text-xs">
                <div>
                  <span className="font-medium text-white">{inv.full_name}</span>
                  <span className="text-[10px] text-cyan-400 uppercase ml-2">({inv.role})</span>
                </div>
                <div className="flex items-center gap-3 font-mono text-slate-300">
                  <span>{inv.assigned_cases} cases</span>
                  <span>{inv.uploaded_evidence} files</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Security Activities & Audit Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Security &amp; Access Monitoring (24h)</h3>
            <div className="flex gap-2 text-[11px] font-mono">
              <span className="px-2 py-0.5 rounded bg-red-500/15 text-red-400">
                {stats.securitySummary?.failedLogins24h || 0} Failed Logins
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-400">
                {stats.securitySummary?.unauthorized24h || 0} Unauthorized
              </span>
            </div>
          </div>
          <div className="space-y-2">
            {(stats.securitySummary?.recentSecurityEvents || []).length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">No failed logins or unauthorized access events recorded.</p>
            ) : (
              stats.securitySummary.recentSecurityEvents.map(ev => (
                <div key={ev.id} className="p-2.5 rounded-lg bg-[#0a0e1a] border border-[#1e293b] text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-semibold ${ev.action === 'FAILED_LOGIN' || ev.action === 'UNAUTHORIZED' ? 'text-red-400' : 'text-cyan-400'}`}>
                      {ev.action}
                    </span>
                    <span className="text-[10px] text-slate-500">{formatDate(ev.created_at)}</span>
                  </div>
                  <p className="text-slate-300 mt-1 truncate">{ev.details}</p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Recent Activity</h3>
            <Link to="/audit" className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1">View All <ArrowRight size={12} /></Link>
          </div>
          <div className="space-y-2">
            {stats.recentActivity.slice(0, 6).map(a => (
              <div key={a.id} className="flex items-start gap-3 p-2.5 rounded-lg hover:bg-white/[0.02] transition-colors">
                <div className="w-2 h-2 rounded-full bg-cyan-500 mt-1.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-300 truncate">
                    <span className="text-cyan-400 font-medium">{a.user_full_name || a.username || 'System'}</span>{' '}
                    <span className="text-slate-500">{a.action}</span>{' '}
                    {a.details}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{formatDate(a.created_at)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
