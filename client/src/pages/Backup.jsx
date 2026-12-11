import { useState, useEffect, useRef } from 'react';
import {
  DatabaseBackup, Plus, Download, ShieldCheck, RotateCcw, Trash2, Upload, Lock,
  CheckCircle2, XCircle, Mail, Clock, Send,
} from 'lucide-react';
import api from '../utils/api';
import { formatDate, formatFileSize, truncateHash } from '../utils/formatters';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';

export default function Backup() {
  const { user } = useAuth();
  const [backups, setBackups] = useState([]);
  const [emails, setEmails] = useState([]);
  const [schedule, setSchedule] = useState({
    auto_backup_enabled: true,
    auto_backup_interval_hours: 24,
    email_alerts_enabled: true,
  });
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const [notes, setNotes] = useState('');
  const [verifyMap, setVerifyMap] = useState({});
  const [restoring, setRestoring] = useState(false);
  const fileRef = useRef(null);

  const fetchBackups = async () => {
    setLoading(true);
    try {
      const [bRes, eRes] = await Promise.all([
        api.get('/backup'),
        api.get('/notifications/emails').catch(() => ({ data: { emails: [] } })),
      ]);
      setBackups(bRes.data.backups || []);
      if (bRes.data.schedule) setSchedule(bRes.data.schedule);
      setEmails(eRes.data.emails || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to load backups');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') fetchBackups();
    else setLoading(false);
  }, [user]);

  if (user?.role !== 'admin') {
    return (
      <div className="glass-card p-8 text-center max-w-lg mx-auto mt-10">
        <Lock size={32} className="text-red-400 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-white">Administrator Access Required</h2>
        <p className="text-sm text-slate-400 mt-1">Only administrators can create, verify, download, or restore encrypted vault backups.</p>
      </div>
    );
  }

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    setSavingSchedule(true);
    try {
      const r = await api.put('/backup/schedule', schedule);
      setSchedule(r.data.schedule);
      toast.success('Automated backup & email alert policy saved');
    } catch {
      toast.error('Failed to save settings');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleTestEmail = async () => {
    setSendingTestEmail(true);
    try {
      const r = await api.post('/notifications/test-email');
      toast.success(r.data.message);
      await fetchBackups();
    } catch {
      toast.error('Failed to send test email');
    } finally {
      setSendingTestEmail(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post('/backup/create', { notes });
      toast.success('Encrypted vault backup created');
      setNotes('');
      await fetchBackups();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Backup creation failed');
    } finally {
      setCreating(false);
    }
  };

  const handleVerify = async (id) => {
    try {
      const r = await api.post(`/backup/${id}/verify`);
      setVerifyMap(prev => ({ ...prev, [id]: r.data }));
      toast[r.data.verified ? 'success' : 'error'](r.data.message);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Verification failed');
    }
  };

  const handleDownload = async (b) => {
    try {
      const response = await api.get(`/backup/${b.id}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = b.filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Encrypted backup downloaded');
    } catch {
      toast.error('Download failed');
    }
  };

  const handleRestore = async (b) => {
    if (!confirm(`Restore database and evidence files from "${b.filename}"? Current live data will be replaced by this snapshot.`)) return;
    setRestoring(true);
    try {
      const r = await api.post(`/backup/${b.id}/restore`);
      toast.success(r.data.message);
      await fetchBackups();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Restore failed');
    } finally {
      setRestoring(false);
    }
  };

  const handleUploadRestore = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!confirm(`Restore entire vault from uploaded archive "${file.name}"?`)) {
      e.target.value = '';
      return;
    }
    setRestoring(true);
    try {
      const fd = new FormData();
      fd.append('backup', file);
      const r = await api.post('/backup/restore-upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success(r.data.message);
      await fetchBackups();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Restore failed');
    } finally {
      setRestoring(false);
      e.target.value = '';
    }
  };

  const handleDelete = async (b) => {
    if (!confirm(`Delete backup "${b.filename}" permanently?`)) return;
    try {
      await api.delete(`/backup/${b.id}`);
      toast.success('Backup deleted');
      await fetchBackups();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Delete failed');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-6xl">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <DatabaseBackup size={24} className="text-cyan-400" /> Secure Backup, Recovery &amp; Email Alerts
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Automated &amp; manual AES-256-GCM encrypted snapshots of SQLite database and uploaded evidence files
          </p>
        </div>

        <div>
          <input ref={fileRef} type="file" accept=".fvbackup" className="hidden" onChange={handleUploadRestore} />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={restoring}
            className="btn-secondary text-sm flex items-center gap-2"
          >
            <Upload size={15} /> Restore from .fvbackup File
          </button>
        </div>
      </div>

      {/* Automated Schedule & Email Alerts Policy */}
      <form onSubmit={handleSaveSchedule} className="glass-card p-5 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
        <label className="flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={schedule.auto_backup_enabled}
            onChange={e => setSchedule({ ...schedule, auto_backup_enabled: e.target.checked })}
            className="w-4 h-4 accent-cyan-500"
          />
          <span>Automated Backups Enabled</span>
        </label>

        <div>
          <label className="block text-xs text-slate-400 mb-1 uppercase tracking-wider flex items-center gap-1"><Clock size={12} /> Interval (Hours)</label>
          <select
            className="input-field text-sm"
            value={schedule.auto_backup_interval_hours}
            onChange={e => setSchedule({ ...schedule, auto_backup_interval_hours: Number(e.target.value) })}
          >
            <option value={6}>Every 6 Hours</option>
            <option value={12}>Every 12 Hours</option>
            <option value={24}>Every 24 Hours</option>
            <option value={168}>Weekly (168 Hours)</option>
          </select>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={schedule.email_alerts_enabled}
            onChange={e => setSchedule({ ...schedule, email_alerts_enabled: e.target.checked })}
            className="w-4 h-4 accent-cyan-500"
          />
          <span>Email Alerts on Critical Events</span>
        </label>

        <button type="submit" disabled={savingSchedule} className="btn-secondary text-sm">
          {savingSchedule ? 'Saving...' : 'Save Automation Policy'}
        </button>
      </form>

      {/* Create Backup Card */}
      <form onSubmit={handleCreate} className="glass-card p-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
        <div className="flex-1">
          <label className="block text-xs text-slate-400 mb-1.5 uppercase tracking-wider">Snapshot Notes (Optional)</label>
          <input
            className="input-field"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="e.g. Pre-submission full vault snapshot"
          />
        </div>
        <button type="submit" disabled={creating} className="btn-primary flex items-center justify-center gap-2 whitespace-nowrap">
          <Plus size={16} /> {creating ? 'Encrypting Snapshot...' : 'Create Encrypted Backup'}
        </button>
      </form>

      {/* Backups List */}
      <div className="glass-card overflow-hidden">
        <div className="p-4 border-b border-[#1e293b] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Stored Encrypted Snapshots ({backups.length})</h3>
          <span className="text-[11px] text-emerald-400 flex items-center gap-1"><Lock size={12} /> AES-256-GCM + Gzip</span>
        </div>
        {loading ? (
          <div className="flex justify-center py-12"><div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" /></div>
        ) : backups.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No backups created yet. Click &quot;Create Encrypted Backup&quot; above to save a snapshot.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Snapshot File</th>
                  <th>Mode</th>
                  <th>Evidence</th>
                  <th>Size</th>
                  <th>SHA-256 Checksum</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {backups.map(b => {
                  const v = verifyMap[b.id];
                  return (
                    <tr key={b.id} className="!cursor-default">
                      <td>
                        <p className="font-mono text-xs text-white">{b.filename}</p>
                        {b.notes && <p className="text-[11px] text-slate-400 mt-0.5">{b.notes}</p>}
                        {v && (
                          <p className={`text-[11px] mt-1 flex items-center gap-1 ${v.verified ? 'text-emerald-400' : 'text-red-400'}`}>
                            {v.verified ? <CheckCircle2 size={12} /> : <XCircle size={12} />} {v.message}
                          </p>
                        )}
                      </td>
                      <td>
                        <span className={`text-[10px] uppercase px-2 py-0.5 rounded-full font-semibold ${
                          b.trigger_type === 'automated' ? 'bg-violet-500/15 text-violet-400' : 'bg-cyan-500/15 text-cyan-400'
                        }`}>
                          {b.trigger_type || 'manual'}
                        </span>
                      </td>
                      <td className="font-mono text-xs">{b.evidence_count}</td>
                      <td className="font-mono text-xs">{formatFileSize(b.size_bytes)}</td>
                      <td><code className="font-mono text-[11px] text-cyan-400">{truncateHash(b.sha256_hash)}</code></td>
                      <td className="text-xs text-slate-400 whitespace-nowrap">{formatDate(b.created_at)}</td>
                      <td>
                        <div className="flex items-center gap-1">
                          <button onClick={() => handleVerify(b.id)} className="p-1.5 rounded hover:bg-[#1e293b] text-emerald-400" title="Verify Integrity">
                            <ShieldCheck size={15} />
                          </button>
                          <button onClick={() => handleDownload(b)} className="p-1.5 rounded hover:bg-[#1e293b] text-cyan-400" title="Download .fvbackup">
                            <Download size={15} />
                          </button>
                          <button onClick={() => handleRestore(b)} disabled={restoring} className="p-1.5 rounded hover:bg-[#1e293b] text-amber-400" title="Restore Snapshot">
                            <RotateCcw size={15} />
                          </button>
                          <button onClick={() => handleDelete(b)} className="p-1.5 rounded hover:bg-[#1e293b] text-red-400" title="Delete Backup">
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Email Notification Dispatch Log */}
      <div className="glass-card overflow-hidden">
        <div className="p-4 border-b border-[#1e293b] flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Mail size={16} className="text-cyan-400" /> Investigation Email Alert Log ({emails.length})
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Dispatched via SMTP when configured, or logged securely in the forensic audit ledger</p>
          </div>
          <button onClick={handleTestEmail} disabled={sendingTestEmail} className="btn-secondary text-xs px-3 py-1.5 flex items-center gap-1.5">
            <Send size={13} /> {sendingTestEmail ? 'Sending...' : 'Send Test Email Alert'}
          </button>
        </div>
        {emails.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">No email alerts dispatched yet. Critical cases, integrity mismatches, duplicates, or test triggers will appear here.</div>
        ) : (
          <div className="divide-y divide-[#1e293b] max-h-64 overflow-y-auto">
            {emails.map(em => (
              <div key={em.id} className="p-3.5 flex items-start justify-between gap-4 text-xs">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-white">{em.subject}</span>
                    <span className="px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400 text-[10px] uppercase">{em.event_type}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] uppercase ${em.status === 'sent' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-slate-500/15 text-slate-400'}`}>
                      {em.status}
                    </span>
                  </div>
                  <p className="text-slate-400 mt-1">To: {em.recipient_email} — {em.body}</p>
                </div>
                <span className="text-[11px] text-slate-500 whitespace-nowrap">{formatDate(em.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
