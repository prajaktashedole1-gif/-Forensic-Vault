import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Download, ShieldCheck, CheckCircle, XCircle, Lock, FileText, AlertTriangle } from 'lucide-react';
import api from '../utils/api';
import { formatDate, truncateHash } from '../utils/formatters';
import toast from 'react-hot-toast';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [users, setUsers] = useState([]);
  const [securityCounts, setSecurityCounts] = useState({ failed_logins: 0, unauthorized_attempts: 0 });
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [filters, setFilters] = useState({ user_id: '', action: '', entity_type: '', start_date: '', end_date: '' });
  const [loading, setLoading] = useState(true);
  const [verifyingChain, setVerifyingChain] = useState(false);
  const [chainStatus, setChainStatus] = useState(null);

  useEffect(() => {
    api.get('/users/list').then(r => setUsers(r.data.users || [])).catch(() => {});
  }, []);

  const fetchLogs = (page = 1) => {
    setLoading(true);
    api.get('/audit', { params: { page, limit: 15, ...filters } })
      .then(r => {
        setLogs(r.data.audit_logs);
        setPagination(r.data.pagination);
        if (r.data.security_counts) setSecurityCounts(r.data.security_counts);
      })
      .catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { fetchLogs(1); }, [filters]);

  const handleVerifyChain = async () => {
    setVerifyingChain(true);
    try {
      const r = await api.get('/audit/verify-chain');
      setChainStatus(r.data);
      toast[r.data.valid ? 'success' : 'error'](r.data.message);
    } catch {
      toast.error('Failed to verify audit hash chain');
    } finally {
      setVerifyingChain(false);
    }
  };

  const handleExport = async (type) => {
    try {
      const endpoint = type === 'pdf' ? '/reports/audit/pdf' : '/reports/audit/csv';
      const response = await api.get(endpoint, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = type === 'pdf' ? 'audit_ledger_report.pdf' : 'audit_logs_export.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Audit logs ${type.toUpperCase()} downloaded`);
    } catch {
      toast.error(`Failed to export ${type.toUpperCase()}`);
    }
  };

  const actionColors = {
    LOGIN: 'text-emerald-400', LOGOUT: 'text-slate-400', CREATE: 'text-cyan-400',
    UPDATE: 'text-amber-400', DELETE: 'text-red-400', UPLOAD: 'text-violet-400',
    DOWNLOAD: 'text-blue-400', VERIFY: 'text-emerald-400', ANALYZE: 'text-violet-300',
    EXPORT: 'text-cyan-300', VIEW: 'text-slate-300', FAILED_LOGIN: 'text-red-400', UNAUTHORIZED: 'text-orange-400',
  };

  const verifiedMap = new Map((chainStatus?.entries || []).map(e => [e.id, e]));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Lock size={22} className="text-cyan-400" /> Tamper-Evident Audit Logs
          </h1>
          <p className="text-sm text-slate-400 mt-1">Cryptographic SHA-256 hash-chained activity ledger · {pagination.total} entries</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={handleVerifyChain} disabled={verifyingChain} className="btn-primary flex items-center gap-2 text-sm">
            <ShieldCheck size={16} /> {verifyingChain ? 'Verifying Ledger...' : 'Verify Audit Hash Chain'}
          </button>
          <button onClick={() => handleExport('pdf')} className="btn-secondary flex items-center gap-2 text-sm">
            <FileText size={16} /> Export PDF
          </button>
          <button onClick={() => handleExport('csv')} className="btn-secondary flex items-center gap-2 text-sm">
            <Download size={16} /> Export CSV
          </button>
        </div>
      </div>

      {/* Security Monitoring Strip */}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => setFilters({ ...filters, action: filters.action === 'FAILED_LOGIN' ? '' : 'FAILED_LOGIN' })}
          className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 transition-colors ${
            filters.action === 'FAILED_LOGIN' ? 'border-red-500 bg-red-500/15 text-red-400' : 'border-[#1e293b] bg-[#0f172a] text-slate-300'
          }`}
        >
          <AlertTriangle size={14} className="text-red-400" />
          Failed Login Attempts: <strong className="font-mono">{securityCounts.failed_logins}</strong>
        </button>
        <button
          onClick={() => setFilters({ ...filters, action: filters.action === 'UNAUTHORIZED' ? '' : 'UNAUTHORIZED' })}
          className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 transition-colors ${
            filters.action === 'UNAUTHORIZED' ? 'border-orange-500 bg-orange-500/15 text-orange-400' : 'border-[#1e293b] bg-[#0f172a] text-slate-300'
          }`}
        >
          <ShieldCheck size={14} className="text-orange-400" />
          Unauthorized Attempts: <strong className="font-mono">{securityCounts.unauthorized_attempts}</strong>
        </button>
      </div>

      {chainStatus && (
        <div className={`p-4 rounded-xl border text-xs flex items-center justify-between flex-wrap gap-2 ${
          chainStatus.valid
            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
            : 'border-red-500/30 bg-red-500/10 text-red-400'
        }`}>
          <div>
            <span className="font-semibold flex items-center gap-2">
              {chainStatus.valid ? <CheckCircle size={16} /> : <XCircle size={16} />}
              {chainStatus.valid ? 'AUDIT LEDGER INTACT' : 'TAMPER ALERT'} — {chainStatus.message}
            </span>
            {chainStatus.tamper_summary && !chainStatus.valid && (
              <p className="mt-1 opacity-90">
                Modified: {chainStatus.tamper_summary.modified_count} · Broken/Deleted Links: {chainStatus.tamper_summary.deleted_or_broken_count} · Reordered: {chainStatus.tamper_summary.reordered_count}
              </p>
            )}
          </div>
          {chainStatus.latest_hash && (
            <span className="font-mono text-[11px] opacity-80">Head Hash: {truncateHash(chainStatus.latest_hash)}</span>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <select className="input-field w-auto text-sm" value={filters.user_id} onChange={e => setFilters({ ...filters, user_id: e.target.value })}>
          <option value="">All Users</option>
          <option value="system">System / Unauthenticated</option>
          {users.map(u => <option key={u.id} value={u.id}>{u.full_name} ({u.role})</option>)}
        </select>
        <select className="input-field w-auto text-sm" value={filters.action} onChange={e => setFilters({ ...filters, action: e.target.value })}>
          <option value="">All Actions</option>
          {['LOGIN','FAILED_LOGIN','UNAUTHORIZED','LOGOUT','CREATE','UPDATE','DELETE','UPLOAD','DOWNLOAD','VERIFY','ANALYZE','EXPORT','VIEW'].map(a => <option key={a} value={a}>{a}</option>)}
        </select>
        <select className="input-field w-auto text-sm" value={filters.entity_type} onChange={e => setFilters({ ...filters, entity_type: e.target.value })}>
          <option value="">All Entities</option>
          {['case','evidence','user','custody','relationship','backup','system'].map(e => <option key={e} value={e}>{e}</option>)}
        </select>
        <input type="date" className="input-field w-auto text-sm" value={filters.start_date} onChange={e => setFilters({ ...filters, start_date: e.target.value })} title="From Date" />
        <input type="date" className="input-field w-auto text-sm" value={filters.end_date} onChange={e => setFilters({ ...filters, end_date: e.target.value })} title="To Date" />
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : logs.length === 0 ? (
        <div className="glass-card p-12 text-center"><p className="text-slate-400">No audit logs found.</p></div>
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr><th>#</th><th>Timestamp</th><th>User</th><th>Action</th><th>Entity</th><th>Details</th><th>Entry Hash</th><th>Status</th></tr>
              </thead>
              <tbody>
                {logs.map(l => {
                  const v = verifiedMap.get(l.id);
                  return (
                    <tr key={l.id} className="!cursor-default">
                      <td className="font-mono text-xs text-slate-500">#{l.id}</td>
                      <td className="text-xs text-slate-400 font-mono whitespace-nowrap">{formatDate(l.created_at)}</td>
                      <td className="text-sm text-white">{l.user_full_name || l.username || 'System'}</td>
                      <td><span className={`text-xs font-semibold ${actionColors[l.action] || 'text-slate-400'}`}>{l.action}</span></td>
                      <td className="text-xs text-slate-400">{l.entity_type} {l.entity_id ? `#${l.entity_id}` : ''}</td>
                      <td className="text-sm max-w-[280px] truncate" title={l.details}>{l.details}</td>
                      <td><code className="text-[11px] font-mono text-cyan-400">{truncateHash(l.entry_hash)}</code></td>
                      <td>
                        {v ? (
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${v.valid ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
                            {v.valid ? 'VALID' : 'TAMPERED'}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-500 font-mono">LINKED</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between p-4 border-t border-[#1e293b]">
              <p className="text-xs text-slate-500">Page {pagination.page} of {pagination.totalPages}</p>
              <div className="flex gap-2">
                <button disabled={pagination.page <= 1} onClick={() => fetchLogs(pagination.page - 1)} className="btn-secondary px-3 py-1.5 text-xs"><ChevronLeft size={14} /></button>
                <button disabled={pagination.page >= pagination.totalPages} onClick={() => fetchLogs(pagination.page + 1)} className="btn-secondary px-3 py-1.5 text-xs"><ChevronRight size={14} /></button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
