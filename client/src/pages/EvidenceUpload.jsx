import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { ArrowLeft, Upload, FileUp, X, Hash, AlertTriangle, Lock } from 'lucide-react';
import api from '../utils/api';
import { formatFileSize } from '../utils/formatters';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';

async function computeBrowserSha256(file) {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export default function EvidenceUpload() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isReadOnly = user?.role === 'viewer' || user?.role === 'auditor';
  const fileInputRef = useRef(null);
  const [cases, setCases] = useState([]);
  const [caseId, setCaseId] = useState(searchParams.get('case_id') || '');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [file, setFile] = useState(null);
  const [previewHash, setPreviewHash] = useState('');
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);

  useEffect(() => {
    if (!isReadOnly) {
      api.get('/cases', { params: { limit: 100 } }).then(r => setCases(r.data.cases || [])).catch(() => {});
    }
  }, [isReadOnly]);

  if (isReadOnly) {
    return (
      <div className="glass-card p-8 text-center max-w-lg mx-auto mt-10">
        <Lock size={32} className="text-red-400 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-white">Read-Only Role</h2>
        <p className="text-sm text-slate-400 mt-1">Viewers and auditors cannot upload digital evidence.</p>
        <Link to="/evidence" className="btn-secondary inline-block mt-4 text-sm">Back to Evidence</Link>
      </div>
    );
  }

  const inspectSelectedFile = async (selected) => {
    setFile(selected);
    setDuplicateWarning(null);
    setPreviewHash('');
    if (!selected) return;
    try {
      const hash = await computeBrowserSha256(selected);
      setPreviewHash(hash);
      const res = await api.get(`/evidence/check-duplicate/${hash}`);
      if (res.data.is_duplicate) {
        setDuplicateWarning(res.data.matches || []);
        toast('Duplicate SHA-256 detected in vault!', { icon: '⚠️' });
      }
    } catch { /* ignore pre-check error */ }
  };

  const handleDrag = (e) => { e.preventDefault(); e.stopPropagation(); setDragActive(e.type === 'dragenter' || e.type === 'dragover'); };
  const handleDrop = (e) => { e.preventDefault(); setDragActive(false); if (e.dataTransfer.files?.[0]) inspectSelectedFile(e.dataTransfer.files[0]); };
  const handleFileChange = (e) => { if (e.target.files?.[0]) inspectSelectedFile(e.target.files[0]); };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file || !caseId) { toast.error('Select a case and file'); return; }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('case_id', caseId);
      formData.append('description', description);
      formData.append('tags', tags);
      const r = await api.post('/evidence/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      setUploadResult({ ...r.data.evidence, duplicate_detected: r.data.duplicate_detected, duplicates: r.data.duplicates });
      toast.success(r.data.duplicate_detected ? 'Uploaded (duplicate SHA-256 flagged)' : 'Evidence uploaded successfully');
    } catch (err) { toast.error(err.response?.data?.error || 'Upload failed'); }
    finally { setUploading(false); }
  };

  if (uploadResult) {
    return (
      <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
        <div className="glass-card p-8 text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center mx-auto mb-4">
            <Hash size={28} className="text-emerald-400" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Evidence Uploaded Successfully</h2>
          <p className="text-sm text-slate-400 mb-6">{uploadResult.original_name}</p>

          {uploadResult.duplicate_detected && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-left mb-4 text-xs text-amber-300">
              <strong>Duplicate SHA-256 Flagged:</strong> {uploadResult.duplicates?.length} prior record(s) share this exact cryptographic hash.
            </div>
          )}

          <div className="p-4 rounded-lg bg-[#0a0e1a] border border-[#1e293b] mb-6 text-left space-y-3">
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">SHA-256 Hash</p>
              <code className="text-sm font-mono text-cyan-400 break-all">{uploadResult.sha256_hash}</code>
            </div>
            {uploadResult.metadata && (
              <div className="pt-3 border-t border-[#1e293b] grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                <div><span className="text-slate-500">Type:</span> <span className="text-slate-300 font-mono">{uploadResult.metadata.file_type}</span></div>
                <div><span className="text-slate-500">Size:</span> <span className="text-slate-300 font-mono">{uploadResult.metadata.file_size_readable}</span></div>
                <div><span className="text-slate-500">Ext:</span> <span className="text-slate-300 font-mono">{uploadResult.metadata.file_extension}</span></div>
                {uploadResult.metadata.line_count != null && <div><span className="text-slate-500">Lines:</span> <span className="text-slate-300 font-mono">{uploadResult.metadata.line_count}</span></div>}
                {uploadResult.metadata.width && <div><span className="text-slate-500">Dimensions:</span> <span className="text-slate-300 font-mono">{uploadResult.metadata.width}×{uploadResult.metadata.height}</span></div>}
                {uploadResult.metadata.pdf_version && <div><span className="text-slate-500">PDF:</span> <span className="text-slate-300 font-mono">v{uploadResult.metadata.pdf_version}</span></div>}
              </div>
            )}
          </div>
          <div className="flex gap-3 justify-center">
            <Link to={`/evidence/${uploadResult.id}`} className="btn-primary">View Evidence</Link>
            <button onClick={() => { setFile(null); setUploadResult(null); setDescription(''); setTags(''); setPreviewHash(''); setDuplicateWarning(null); }} className="btn-secondary">Upload Another</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <Link to="/evidence" className="p-2 rounded-lg hover:bg-[#1e293b]"><ArrowLeft size={18} className="text-slate-400" /></Link>
        <h1 className="text-xl font-bold text-white">Upload Evidence</h1>
      </div>

      <form onSubmit={handleUpload} className="glass-card p-6 space-y-5">
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">Case *</label>
          <select className="input-field" value={caseId} onChange={e => setCaseId(e.target.value)} required>
            <option value="">Select a case...</option>
            {cases.map(c => <option key={c.id} value={c.id}>{c.case_number} – {c.title}</option>)}
          </select>
        </div>

        {/* Drop Zone */}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">File *</label>
          <div
            onDragEnter={handleDrag} onDragOver={handleDrag} onDragLeave={handleDrag} onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${dragActive ? 'border-cyan-500 bg-cyan-500/5' : 'border-[#334155] hover:border-[#475569]'}`}
          >
            <input ref={fileInputRef} type="file" onChange={handleFileChange} className="hidden" />
            {file ? (
              <div className="flex items-center justify-center gap-3">
                <FileUp size={24} className="text-cyan-400" />
                <div className="text-left">
                  <p className="text-sm text-white font-medium">{file.name}</p>
                  <p className="text-xs text-slate-400">{formatFileSize(file.size)} · {file.type || 'unknown'}</p>
                </div>
                <button type="button" onClick={(e) => { e.stopPropagation(); setFile(null); setPreviewHash(''); setDuplicateWarning(null); }} className="p-1 hover:bg-[#1e293b] rounded"><X size={16} className="text-slate-400" /></button>
              </div>
            ) : (
              <>
                <Upload size={32} className="text-slate-500 mx-auto mb-3" />
                <p className="text-sm text-slate-400">Drag &amp; drop a file or <span className="text-cyan-400">browse</span></p>
                <p className="text-xs text-slate-600 mt-1">Instant SHA-256 duplicate pre-check · Max 50MB</p>
              </>
            )}
          </div>
          {previewHash && (
            <p className="text-[11px] font-mono text-cyan-400 mt-2 break-all">Client SHA-256: {previewHash}</p>
          )}
        </div>

        {/* Instant Duplicate Warning */}
        {duplicateWarning && duplicateWarning.length > 0 && (
          <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-2">
            <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wider">
              <AlertTriangle size={15} /> Duplicate Evidence Warning ({duplicateWarning.length} match{duplicateWarning.length > 1 ? 'es' : ''})
            </div>
            <p className="text-xs text-slate-300">
              A file with this exact SHA-256 fingerprint already exists in the vault. You can review it below or proceed to attach a separate record to this case.
            </p>
            <div className="space-y-1">
              {duplicateWarning.map(m => (
                <Link key={m.id} to={`/evidence/${m.id}`} className="block text-xs text-amber-300 hover:underline font-mono">
                  • #{m.id} {m.original_name} — {m.case_number} ({m.case_title})
                </Link>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">Description</label>
          <textarea className="input-field min-h-[80px]" value={description} onChange={e => setDescription(e.target.value)} placeholder="Describe the evidence..." />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">Tags</label>
          <input className="input-field" value={tags} onChange={e => setTags(e.target.value)} placeholder="e.g. email, phishing, screenshot (comma-separated)" />
        </div>

        <button type="submit" disabled={uploading || !file || !caseId} className="btn-primary w-full flex items-center justify-center gap-2">
          {uploading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Upload size={16} />}
          {uploading ? 'Uploading & Hashing...' : duplicateWarning?.length ? 'Upload Duplicate Record Anyway' : 'Upload Evidence'}
        </button>
      </form>
    </div>
  );
}
