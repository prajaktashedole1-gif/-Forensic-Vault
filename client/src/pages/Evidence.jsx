import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Upload, ChevronLeft, ChevronRight, CheckCircle, XCircle, SlidersHorizontal, Copy, X } from 'lucide-react';
import api from '../utils/api';
import { formatDate, formatFileSize, truncateHash } from '../utils/formatters';
import { useAuth } from '../contexts/AuthContext';

export default function Evidence() {
  const [searchParams] = useSearchParams();
  const [evidence, setEvidence] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [caseFilter, setCaseFilter] = useState(searchParams.get('case_id') || '');
  const [fileType, setFileType] = useState('');
  const [verified, setVerified] = useState('');
  const [tag, setTag] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [duplicatesOnly, setDuplicatesOnly] = useState(searchParams.get('duplicates_only') === 'true');
  const [sort, setSort] = useState('created_at');
  const [order, setOrder] = useState('DESC');
  const [showAdvanced, setShowAdvanced] = useState(searchParams.get('duplicates_only') === 'true');
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => { api.get('/cases', { params: { limit: 100 } }).then(r => setCases(r.data.cases || [])).catch(() => {}); }, []);

  const fetchEvidence = (page = 1) => {
    setLoading(true);
    api.get('/evidence', {
      params: {
        page, limit: 10, search, case_id: caseFilter,
        file_type: fileType, verified, tag,
        date_from: dateFrom, date_to: dateTo,
        duplicates_only: duplicatesOnly ? 'true' : '',
        sort, order,
      },
    })
      .then(r => { setEvidence(r.data.evidence); setPagination(r.data.pagination); })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchEvidence(1); }, [search, caseFilter, fileType, verified, tag, dateFrom, dateTo, duplicatesOnly, sort, order]);

  const clearFilters = () => {
    setSearch(''); setCaseFilter(''); setFileType(''); setVerified('');
    setTag(''); setDateFrom(''); setDateTo(''); setDuplicatesOnly(false);
    setSort('created_at'); setOrder('DESC');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Evidence Vault</h1>
          <p className="text-sm text-slate-400 mt-1">{pagination.total} matching evidence item(s)</p>
        </div>
        {user?.role !== 'auditor' && user?.role !== 'viewer' && (
          <Link to="/evidence/upload" className="btn-primary flex items-center gap-2"><Upload size={16} /> Upload Evidence</Link>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input className="input-field pl-9" placeholder="Search filename, SHA-256 hash, tags, description..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="input-field w-auto" value={caseFilter} onChange={e => setCaseFilter(e.target.value)}>
            <option value="">All Cases</option>
            {cases.map(c => <option key={c.id} value={c.id}>{c.case_number} - {c.title}</option>)}
          </select>
          <button
            onClick={() => setDuplicatesOnly(!duplicatesOnly)}
            className={`btn-secondary flex items-center gap-2 text-sm ${duplicatesOnly ? 'border-amber-500 text-amber-400' : ''}`}
          >
            <Copy size={15} /> Duplicates Only
          </button>
          <button onClick={() => setShowAdvanced(!showAdvanced)} className="btn-secondary flex items-center gap-2 text-sm">
            <SlidersHorizontal size={15} /> {showAdvanced ? 'Hide Filters' : 'More Filters'}
          </button>
          {(search || caseFilter || fileType || verified || tag || dateFrom || dateTo || duplicatesOnly) && (
            <button onClick={clearFilters} className="btn-secondary flex items-center gap-1.5 text-sm text-red-400">
              <X size={14} /> Reset
            </button>
          )}
        </div>

        {showAdvanced && (
          <div className="glass-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-[10px] text-slate-400 mb-1 uppercase">File Category</label>
              <select className="input-field text-xs" value={fileType} onChange={e => setFileType(e.target.value)}>
                <option value="">All Categories</option>
                <option value="text">Text &amp; Emails</option>
                <option value="pdf">PDF Documents</option>
                <option value="image">Images</option>
                <option value="other">Other Files</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1 uppercase">Integrity Status</label>
              <select className="input-field text-xs" value={verified} onChange={e => setVerified(e.target.value)}>
                <option value="">All</option>
                <option value="1">Verified</option>
                <option value="0">Integrity Mismatch</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1 uppercase">Tag</label>
              <input className="input-field text-xs" placeholder="e.g. phishing" value={tag} onChange={e => setTag(e.target.value)} />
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
                <option value="created_at:DESC">Newest First</option>
                <option value="created_at:ASC">Oldest First</option>
                <option value="file_size:DESC">Largest Size</option>
                <option value="original_name:ASC">Filename (A-Z)</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : evidence.length === 0 ? (
        <div className="glass-card p-12 text-center"><p className="text-slate-400">No evidence found.</p></div>
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr><th>Filename</th><th>Case</th><th>Type</th><th>Size</th><th>SHA-256</th><th>Uploaded By</th><th>Verified</th><th>Date</th></tr>
              </thead>
              <tbody>
                {evidence.map(e => (
                  <tr key={e.id} onClick={() => navigate(`/evidence/${e.id}`)}>
                    <td className="font-medium text-white max-w-[220px]">
                      <div className="flex items-center gap-2">
                        <span className="truncate">{e.original_name}</span>
                        {e.hash_occurrences > 1 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[10px] font-bold shrink-0" title="Duplicate SHA-256 detected">
                            DUP ×{e.hash_occurrences}
                          </span>
                        )}
                      </div>
                    </td>
                    <td><span className="font-mono text-xs text-cyan-400">{e.case_number}</span></td>
                    <td className="text-xs">{e.file_type?.split('/')[1] || e.file_type}</td>
                    <td className="font-mono text-xs">{formatFileSize(e.file_size)}</td>
                    <td><code className="text-[11px] text-slate-400 font-mono">{truncateHash(e.sha256_hash)}</code></td>
                    <td className="text-sm">{e.uploaded_by_name}</td>
                    <td>{e.is_verified ? <CheckCircle size={16} className="text-emerald-500" /> : <XCircle size={16} className="text-red-500" />}</td>
                    <td className="text-xs text-slate-500">{formatDate(e.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between p-4 border-t border-[#1e293b]">
              <p className="text-xs text-slate-500">Page {pagination.page} of {pagination.totalPages}</p>
              <div className="flex gap-2">
                <button disabled={pagination.page <= 1} onClick={() => fetchEvidence(pagination.page - 1)} className="btn-secondary px-3 py-1.5 text-xs"><ChevronLeft size={14} /></button>
                <button disabled={pagination.page >= pagination.totalPages} onClick={() => fetchEvidence(pagination.page + 1)} className="btn-secondary px-3 py-1.5 text-xs"><ChevronRight size={14} /></button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
