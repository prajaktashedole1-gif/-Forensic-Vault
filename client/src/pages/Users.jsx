import { useState, useEffect } from 'react';
import { Plus, Edit, UserX, UserCheck, X, Lock } from 'lucide-react';
import api from '../utils/api';
import { formatDate } from '../utils/formatters';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';

export default function Users() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [form, setForm] = useState({ username: '', email: '', password: '', full_name: '', role: 'investigator' });
  const { user: currentUser } = useAuth();

  const fetchUsers = () => {
    setLoading(true);
    api.get('/users').then(r => setUsers(r.data.users)).catch(err => toast.error(err.response?.data?.error || 'Failed')).finally(() => setLoading(false));
  };

  useEffect(() => {
    if (currentUser?.role === 'admin') fetchUsers();
    else setLoading(false);
  }, [currentUser]);

  if (currentUser?.role !== 'admin') {
    return (
      <div className="glass-card p-8 text-center max-w-lg mx-auto mt-10">
        <Lock size={32} className="text-red-400 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-white">Administrator Access Required</h2>
        <p className="text-sm text-slate-400 mt-1">Only administrators can view or manage user accounts.</p>
      </div>
    );
  }

  const openCreate = () => { setEditUser(null); setForm({ username: '', email: '', password: '', full_name: '', role: 'investigator' }); setShowModal(true); };
  const openEdit = (u) => { setEditUser(u); setForm({ username: u.username, email: u.email, password: '', full_name: u.full_name, role: u.role }); setShowModal(true); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editUser) {
        await api.put(`/users/${editUser.id}`, { email: form.email, full_name: form.full_name, role: form.role });
        toast.success('User updated');
      } else {
        await api.post('/users', form);
        toast.success('User created');
      }
      setShowModal(false); fetchUsers();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const toggleActive = async (u) => {
    try {
      if (u.is_active) { await api.delete(`/users/${u.id}`); toast.success(`${u.username} deactivated`); }
      else { await api.put(`/users/${u.id}`, { is_active: 1 }); toast.success(`${u.username} activated`); }
      fetchUsers();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const roleColors = { admin: 'text-red-400 bg-red-500/10', investigator: 'text-cyan-400 bg-cyan-500/10', viewer: 'text-emerald-400 bg-emerald-500/10', auditor: 'text-amber-400 bg-amber-500/10' };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">User Management</h1>
          <p className="text-sm text-slate-400 mt-1">Admin only · {users.length} users</p>
        </div>
        <button onClick={openCreate} className="btn-primary flex items-center gap-2"><Plus size={16} /> Add User</button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : (
        <div className="glass-card overflow-hidden">
          <table className="data-table">
            <thead><tr><th>Name</th><th>Username</th><th>Email</th><th>Role</th><th>Status</th><th>Last Login</th><th>Actions</th></tr></thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id} className="!cursor-default">
                  <td className="font-medium text-white">{u.full_name}</td>
                  <td className="font-mono text-sm text-cyan-400">{u.username}</td>
                  <td className="text-sm">{u.email}</td>
                  <td><span className={`badge ${roleColors[u.role] || ''}`}>{u.role}</span></td>
                  <td>{u.is_active ? <span className="badge badge-open">Active</span> : <span className="badge badge-closed">Inactive</span>}</td>
                  <td className="text-xs text-slate-500">{formatDate(u.last_login)}</td>
                  <td>
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(u)} className="p-1.5 rounded hover:bg-[#1e293b] text-slate-400 hover:text-white"><Edit size={14} /></button>
                      {u.id !== currentUser?.id && (
                        <button onClick={() => toggleActive(u)} className={`p-1.5 rounded hover:bg-[#1e293b] ${u.is_active ? 'text-red-400' : 'text-emerald-400'}`}>
                          {u.is_active ? <UserX size={14} /> : <UserCheck size={14} />}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="glass-card p-6 w-full max-w-md animate-fade-in" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-white">{editUser ? 'Edit User' : 'Create User'}</h2>
              <button onClick={() => setShowModal(false)} className="p-1 hover:bg-[#1e293b] rounded"><X size={18} className="text-slate-400" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              {!editUser && (
                <div>
                  <label className="block text-xs text-slate-400 mb-1 uppercase tracking-wider">Username *</label>
                  <input className="input-field" value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} required />
                </div>
              )}
              <div>
                <label className="block text-xs text-slate-400 mb-1 uppercase tracking-wider">Full Name *</label>
                <input className="input-field" value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} required />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1 uppercase tracking-wider">Email *</label>
                <input className="input-field" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required />
              </div>
              {!editUser && (
                <div>
                  <label className="block text-xs text-slate-400 mb-1 uppercase tracking-wider">Password *</label>
                  <input className="input-field" type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required minLength={6} />
                </div>
              )}
              <div>
                <label className="block text-xs text-slate-400 mb-1 uppercase tracking-wider">Role</label>
                <select className="input-field" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                  <option value="admin">Admin</option>
                  <option value="investigator">Investigator</option>
                  <option value="viewer">Viewer (Read-Only)</option>
                  <option value="auditor">Auditor (Read-Only)</option>
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn-primary flex-1">{editUser ? 'Update' : 'Create'}</button>
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
