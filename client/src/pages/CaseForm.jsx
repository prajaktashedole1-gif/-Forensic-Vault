import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Save, Lock } from 'lucide-react';
import api from '../utils/api';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';

export default function CaseForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const [form, setForm] = useState({ title: '', description: '', priority: 'medium', status: 'open', assigned_to: '' });
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(isEdit);

  const isReadOnly = user?.role === 'viewer' || user?.role === 'auditor';

  useEffect(() => {
    if (isReadOnly) { setFetching(false); return; }
    api.get('/users/list').then(r => setUsers(r.data.users || [])).catch(() => {});
    if (isEdit) {
      setFetching(true);
      api.get(`/cases/${id}`).then(r => {
        const c = r.data.case;
        setForm({ title: c.title, description: c.description || '', priority: c.priority, status: c.status, assigned_to: c.assigned_to || '' });
      }).catch(() => toast.error('Case not found')).finally(() => setFetching(false));
    }
  }, [id, isReadOnly]);

  if (isReadOnly) {
    return (
      <div className="glass-card p-8 text-center max-w-lg mx-auto mt-10">
        <Lock size={32} className="text-red-400 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-white">Read-Only Role</h2>
        <p className="text-sm text-slate-400 mt-1">Viewers and auditors cannot create or modify cases.</p>
        <Link to="/cases" className="btn-secondary inline-block mt-4 text-sm">Back to Cases</Link>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...form, assigned_to: form.assigned_to || null };
      if (isEdit) { await api.put(`/cases/${id}`, payload); toast.success('Case updated'); navigate(`/cases/${id}`); }
      else { const r = await api.post('/cases', payload); toast.success('Case created'); navigate(`/cases/${r.data.case.id}`); }
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setLoading(false); }
  };

  if (fetching) {
    return <div className="flex justify-center py-12"><div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" /></div>;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <Link to={isEdit ? `/cases/${id}` : '/cases'} className="p-2 rounded-lg hover:bg-[#1e293b]"><ArrowLeft size={18} className="text-slate-400" /></Link>
        <h1 className="text-xl font-bold text-white">{isEdit ? 'Edit Case' : 'New Case'}</h1>
      </div>

      <form onSubmit={handleSubmit} className="glass-card p-6 space-y-5">
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">Title *</label>
          <input className="input-field" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required placeholder="Case title..." />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">Description</label>
          <textarea className="input-field min-h-[100px]" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Case description..." />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">Priority</label>
            <select className="input-field" value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>
              <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option>
            </select>
          </div>
          {isEdit && (
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">Status</label>
              <select className="input-field" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                <option value="open">Open</option><option value="in_progress">In Progress</option><option value="closed">Closed</option><option value="archived">Archived</option>
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">Assign To</label>
            <select className="input-field" value={form.assigned_to} onChange={e => setForm({ ...form, assigned_to: e.target.value })}>
              <option value="">Unassigned</option>
              {users.map(u => <option key={u.id} value={u.id}>{u.full_name} ({u.role})</option>)}
            </select>
          </div>
        </div>
        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={loading} className="btn-primary flex items-center gap-2">
            {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Save size={16} />}
            {isEdit ? 'Update Case' : 'Create Case'}
          </button>
          <Link to={isEdit ? `/cases/${id}` : '/cases'} className="btn-secondary">Cancel</Link>
        </div>
      </form>
    </div>
  );
}
