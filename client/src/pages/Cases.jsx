import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Search, ChevronLeft, ChevronRight, SlidersHorizontal, X } from 'lucide-react';
import api from '../utils/api';
import { formatDate, getStatusColor, getPriorityColor } from '../utils/formatters';
import { useAuth } from '../contexts/AuthContext';

export default function Cases() {
  const [searchParams] = useSearchParams();
  const [cases, setCases] = useState([]);
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [priority, setPriority] = useState(searchParams.get('priority') || '');
  const [assignedTo, setAssignedTo] = useState('');
  const [hasEvidence, setHasEvidence] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sort, setSort] = useState('created_at');
  const [order, setOrder] = useState('DESC');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/users/list').then(r => setUsers(r.data.users || [])).catch(() => {});
  }, []);

  const fetchCases = (page = 1) => {
    setLoading(true);
    api.get('/cases', {
      params: {
        page, limit: 10, search, status, priority,
        assigned_to: assignedTo, has_evidence: hasEvidence,
        date_from: dateFrom, date_to: dateTo, sort, order,
      },
    })
      .then(r => { setCases(r.data.cases); setPagination(r.data.pagination); })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchCases(1); }, [search, status, priority, assignedTo, hasEvidence, dateFrom, dateTo, sort, order]);

  const clearFilters = () => {
    setSearch(''); setStatus(''); setPriority(''); setAssignedTo('');
    setHasEvidence(''); setDateFrom(''); setDateTo('');
    setSort('created_at'); setOrder('DESC');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Cases</h1>
          <p className="text-sm text-slate-400 mt-1">{pagination.total} matching case(s)</p>
        </div>
        {user?.role !== 'auditor' && user?.role !== 'viewer' && (
          <Link to="/cases/new" className="btn-primary flex items-center gap-2"><Plus size={16} /> New Case</Link>
        )}
      </div>

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input className="input-field pl-9" placeholder="Search case #, title, description..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="input-field w-auto" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="closed">Closed</option>
            <option value="archived">Archived</option>
          </select>
          <select className="input-field w-auto" value={priority} onChange={e => setPriority(e.target.value)}>
            <option value="">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <button onClick={() => setShowAdvanced(!showAdvanced)} className="btn-secondary flex items-center gap-2 text-sm">
            <SlidersHorizontal size={15} /> {showAdvanced ? 'Hide Filters' : 'More Filters'}
          </button>
          {(search || status || priority || assignedTo || hasEvidence || dateFrom || dateTo) && (
            <button onClick={clearFilters} className="btn-secondary flex items-center gap-1.5 text-sm text-red-400">
              <X size={14} /> Reset
            </button>
          )}
        </div>

        {showAdvanced && (
          <div className="glass-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[10px] text-slate-400 mb-1 uppercase">Assigned Investigator</label>
              <select className="input-field text-xs" value={assignedTo} onChange={e => setAssignedTo(e.target.value)}>
                <option value="">Anyone</option>
                <option value="unassigned">Unassigned</option>
                {users.map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1 uppercase">Evidence Attached</label>
              <select className="input-field text-xs" value={hasEvidence} onChange={e => setHasEvidence(e.target.value)}>
                <option value="">Any</option>
                <option value="yes">Has Evidence (&gt;0)</option>
                <option value="no">No Evidence (0)</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1 uppercase">From Date</label>
              <input type="date" className="input-field text-xs" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1 uppercase">To Date</label>
              <input type="date" className="input-field text-xs" value={dateTo} onChange={e => setDateTo(e.target.value)} />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1 uppercase">Sort By</label>
              <select className="input-field text-xs" value={`${sort}:${order}`} onChange={e => { const [s, o] = e.target.value.split(':'); setSort(s); setOrder(o); }}>
                <option value="created_at:DESC">Newest Created</option>
                <option value="created_at:ASC">Oldest Created</option>
                <option value="updated_at:DESC">Recently Updated</option>
                <option value="priority:ASC">Priority</option>
                <option value="title:ASC">Title (A-Z)</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex justify-center py-12"><div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : cases.length === 0 ? (
        <div className="glass-card p-12 text-center"><p className="text-slate-400">No cases found.</p></div>
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr><th>Case #</th><th>Title</th><th>Status</th><th>Priority</th><th>Assigned To</th><th>Evidence</th><th>Created</th></tr>
              </thead>
              <tbody>
                {cases.map(c => (
                  <tr key={c.id} onClick={() => navigate(`/cases/${c.id}`)}>
                    <td><span className="font-mono text-cyan-400 text-xs">{c.case_number}</span></td>
                    <td className="max-w-[250px] truncate font-medium text-white">{c.title}</td>
                    <td><span className={`badge ${getStatusColor(c.status)}`}>{c.status?.replace('_', ' ')}</span></td>
                    <td><span className={`badge ${getPriorityColor(c.priority)}`}>{c.priority}</span></td>
                    <td className="text-sm">{c.assigned_to_name || <span className="text-slate-600">Unassigned</span>}</td>
                    <td><span className="font-mono text-sm">{c.evidence_count}</span></td>
                    <td className="text-xs text-slate-500">{formatDate(c.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between p-4 border-t border-[#1e293b]">
              <p className="text-xs text-slate-500">Page {pagination.page} of {pagination.totalPages}</p>
              <div className="flex gap-2">
                <button disabled={pagination.page <= 1} onClick={() => fetchCases(pagination.page - 1)} className="btn-secondary px-3 py-1.5 text-xs flex items-center gap-1"><ChevronLeft size={14} /> Prev</button>
                <button disabled={pagination.page >= pagination.totalPages} onClick={() => fetchCases(pagination.page + 1)} className="btn-secondary px-3 py-1.5 text-xs flex items-center gap-1">Next <ChevronRight size={14} /></button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
