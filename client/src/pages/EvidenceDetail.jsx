import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, Download, ShieldCheck, Trash2, Copy, CheckCircle, XCircle,
  Clock, User, FileCode2, Cpu, AlertTriangle, Link2, Mail, Globe, ShieldAlert, Lock, Plus, Award, Eye,
} from 'lucide-react';
import api from '../utils/api';
import { formatDate, formatFileSize, truncateHash } from '../utils/formatters';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';

const RISK_STYLES = {
  low: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  medium: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  high: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  critical: 'bg-red-500/15 text-red-400 border-red-500/30',
};

const TEXT_EXTENSIONS = ['.txt', '.log', '.csv', '.json', '.xml', '.html', '.htm', '.eml', '.msg', '.js', '.py', '.md', '.yaml', '.yml'];

export default function EvidenceDetail() {
  const { id } = useParams();
  const [evidence, setEvidence] = useState(null);
  const [custody, setCustody] = useState([]);
  const [duplicates, setDuplicates] = useState([]);
  const [analysis, setAnalysis] = useState(null);
  const [chainStatus, setChainStatus] = useState(null);
  const [verifyingChain, setVerifyingChain] = useState(false);
  const [showCustodyForm, setShowCustodyForm] = useState(false);
  const [custodyForm, setCustodyForm] = useState({ action: 'transferred', details: '' });
  const [addingCustody, setAddingCustody] = useState(false);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const { user } = useAuth();

  const isReadOnly = user?.role === 'viewer' || user?.role === 'auditor';

  const loadEvidence = async () => {
    try {
      const r = await api.get(`/evidence/${id}`);
      setEvidence(r.data.evidence);
      setCustody(r.data.custody || []);
      setDuplicates(r.data.duplicates || []);
      setAnalysis(r.data.analysis || null);
    } catch {
      toast.error('Evidence not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvidence();
    setChainStatus(null);
    setVerifyResult(null);
    setPreviewData(prev => { if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl); return null; });
  }, [id]);

  const handleLoadPreview = async () => {
    if (previewData) {
      if (previewData.objectUrl) URL.revokeObjectURL(previewData.objectUrl);
      setPreviewData(null);
      return;
    }
    setLoadingPreview(true);
    try {
      const ext = '.' + (evidence.original_name.split('.').pop() || '').toLowerCase();
      const isImage = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp'].includes(ext) || (evidence.file_type || '').startsWith('image/');
      const isPdf = ext === '.pdf' || evidence.file_type === 'application/pdf';
      if (isImage || isPdf) {
        const res = await api.get(`/evidence/${id}/preview`, { responseType: 'blob' });
        const objectUrl = URL.createObjectURL(res.data);
        setPreviewData({ kind: isImage ? 'image' : 'pdf', objectUrl });
      } else {
        const res = await api.get(`/evidence/${id}/preview`);
        setPreviewData(res.data);
      }
    } catch {
      toast.error('Failed to load preview');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleVerify = async () => {
    setVerifying(true);
    try {
      const r = await api.post(`/evidence/${id}/verify`);
      setVerifyResult(r.data);
      setEvidence(prev => ({ ...prev, is_verified: r.data.verified ? 1 : 0 }));
      toast[r.data.verified ? 'success' : 'error'](r.data.message);
      await loadEvidence();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Verification failed');
    } finally {
      setVerifying(false);
    }
  };

  const handleVerifyChain = async () => {
    setVerifyingChain(true);
    try {
      const r = await api.get(`/custody/evidence/${id}/verify-chain`);
      setChainStatus(r.data);
      toast[r.data.valid ? 'success' : 'error'](r.data.message);
    } catch {
      toast.error('Failed to verify custody chain');
    } finally {
      setVerifyingChain(false);
    }
  };

  const handleAddCustody = async (e) => {
    e.preventDefault();
    setAddingCustody(true);
    try {
      await api.post('/custody', { evidence_id: parseInt(id, 10), ...custodyForm });
      toast.success('Hash-linked custody record added');
      setShowCustodyForm(false);
      setCustodyForm({ action: 'transferred', details: '' });
      setChainStatus(null);
      await loadEvidence();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to add custody record');
    } finally {
      setAddingCustody(false);
    }
  };

  const handleAnalyze = async () => {
    setAnalyzing(true);
    try {
      const r = await api.post(`/analysis/${id}`);
      setAnalysis({
        id: r.data.analysis_id,
        risk_level: r.data.risk_level,
        summary: r.data.summary,
        findings: r.data,
        analyzed_by_name: r.data.analyzed_by,
        created_at: r.data.analyzed_at,
      });
      toast.success('AI-assisted evidence analysis completed');
      await loadEvidence();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDownload = async () => {
    try {
      const response = await api.get(`/evidence/${id}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = evidence?.original_name || `evidence_${id}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Evidence downloaded');
      await loadEvidence();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Download failed');
    }
  };

  const handleDelete = async () => {
    if (!confirm('Delete this evidence permanently?')) return;
    try { await api.delete(`/evidence/${id}`); toast.success('Deleted'); window.history.back(); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const handleDownloadCertificate = async () => {
    try {
      const response = await api.get(`/reports/evidence/${id}/certificate/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = `Verification_Certificate_EV-${id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Verification Certificate PDF downloaded');
    } catch {
      toast.error('Failed to generate Verification Certificate');
    }
  };

  const copyHash = (val) => {
    navigator.clipboard.writeText(val);
    toast.success('Hash copied to clipboard');
  };

  if (loading) return <div className="flex justify-center py-12"><div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" /></div>;
  if (!evidence) return <p className="text-slate-400">Evidence not found.</p>;

  const meta = evidence.metadata;
  const ext = '.' + (evidence.original_name.split('.').pop() || '').toLowerCase();
  const isTextAnalyzable = (evidence.file_type || '').startsWith('text/') ||
    ['application/json', 'application/xml', 'application/javascript', 'message/rfc822'].includes(evidence.file_type) ||
    TEXT_EXTENSIONS.includes(ext);

  const verificationHistory = custody.filter(c => c.action === 'verified');
  const analysisPayload = analysis?.findings && typeof analysis.findings === 'object' ? analysis.findings : null;
  const chainEntryMap = new Map((chainStatus?.entries || []).map(e => [e.id, e]));

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl">
      <div className="flex items-center gap-3">
        <Link to="/evidence" className="p-2 rounded-lg hover:bg-[#1e293b]"><ArrowLeft size={18} className="text-slate-400" /></Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-white truncate">{evidence.original_name}</h1>
          <p className="text-sm text-slate-400">
            Case: <Link to={`/cases/${evidence.case_id}`} className="text-cyan-400 hover:underline">{evidence.case_number}</Link>
            {evidence.case_title ? ` — ${evidence.case_title}` : ''}
          </p>
        </div>
      </div>

      {/* Duplicate Evidence Banner & Side-by-Side Comparison */}
      {duplicates.length > 0 && (
        <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-3">
          <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wider">
            <Copy size={15} /> Duplicate SHA-256 Match Detected ({duplicates.length} other record{duplicates.length > 1 ? 's' : ''})
          </div>
          <div className="overflow-x-auto rounded-lg border border-amber-500/20 bg-[#0a0e1a]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#1e293b] text-slate-400 uppercase text-[10px]">
                  <th className="p-2.5">Record</th>
                  <th className="p-2.5">Filename</th>
                  <th className="p-2.5">Case</th>
                  <th className="p-2.5">Uploaded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e293b]">
                <tr className="bg-cyan-500/5">
                  <td className="p-2.5 font-mono text-cyan-400">EV-{evidence.id} (Current)</td>
                  <td className="p-2.5 text-white">{evidence.original_name}</td>
                  <td className="p-2.5 font-mono">{evidence.case_number}</td>
                  <td className="p-2.5 text-slate-400">{formatDate(evidence.created_at)}</td>
                </tr>
                {duplicates.map(d => (
                  <tr key={d.id}>
                    <td className="p-2.5 font-mono">
                      <Link to={`/evidence/${d.id}`} className="text-amber-300 hover:underline">EV-{d.id}</Link>
                    </td>
                    <td className="p-2.5 text-slate-200">{d.original_name}</td>
                    <td className="p-2.5 font-mono text-slate-300">{d.case_number} — {d.case_title}</td>
                    <td className="p-2.5 text-slate-400">{formatDate(d.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* File Info & Advanced Integrity Checker */}
      <div className="glass-card p-5 space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-sm font-semibold text-white">File Information &amp; Integrity Verification</h3>
          <span className={`px-3 py-1 rounded-full text-xs font-bold tracking-wider flex items-center gap-1.5 border ${
            evidence.is_verified
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
              : 'bg-red-500/10 text-red-400 border-red-500/30'
          }`}>
            {evidence.is_verified ? <CheckCircle size={14} /> : <XCircle size={14} />}
            {evidence.is_verified ? 'VERIFIED' : 'INTEGRITY MISMATCH'}
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[['Type', evidence.file_type], ['Size', formatFileSize(evidence.file_size)], ['Uploaded By', evidence.uploaded_by_name], ['Date', formatDate(evidence.created_at)]].map(([l, v]) => (
            <div key={l}><p className="text-xs text-slate-500 uppercase tracking-wider">{l}</p><p className="text-sm text-slate-200 mt-1 break-all">{v}</p></div>
          ))}
        </div>

        {/* SHA-256 Hash Comparison */}
        <div className="p-4 rounded-lg bg-[#0a0e1a] border border-[#1e293b] space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-xs text-slate-500 uppercase tracking-wider">Original Stored SHA-256 Hash</p>
              <button onClick={() => copyHash(evidence.sha256_hash)} className="p-1 rounded hover:bg-[#1e293b] transition-colors flex items-center gap-1 text-xs text-slate-400">
                <Copy size={12} /> Copy
              </button>
            </div>
            <code className="text-xs font-mono text-cyan-400 break-all block">{evidence.sha256_hash}</code>
          </div>

          {verifyResult && (
            <div className="pt-3 border-t border-[#1e293b] space-y-2">
              <div className="flex items-center justify-between">
                <span className={`text-xs font-bold uppercase tracking-wider ${verifyResult.verified ? 'text-emerald-400' : 'text-red-400'}`}>
                  {verifyResult.status} — {verifyResult.message}
                </span>
                <span className="text-[11px] text-slate-500">Checks: {verifyResult.verification_count}</span>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 uppercase tracking-wider mb-1">Current Computed SHA-256 Hash</p>
                <code className={`text-xs font-mono break-all block ${verifyResult.verified ? 'text-emerald-400' : 'text-red-400'}`}>
                  {verifyResult.current_hash}
                </code>
              </div>
            </div>
          )}
        </div>

        {evidence.description && <div><p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Description</p><p className="text-sm text-slate-300">{evidence.description}</p></div>}
        {evidence.tags && <div className="flex gap-2 flex-wrap">{evidence.tags.split(',').map(t => <span key={t} className="px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 text-[11px]">{t.trim()}</span>)}</div>}

        <div className="flex flex-wrap gap-3 pt-4 border-t border-[#1e293b]">
          {!isReadOnly && (
            <button onClick={handleVerify} disabled={verifying} className="btn-primary flex items-center gap-2 text-sm">
              {verifying ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <ShieldCheck size={16} />}
              {verifying ? 'Verifying...' : 'Verify Integrity'}
            </button>
          )}
          <button onClick={handleDownload} className="btn-secondary flex items-center gap-2 text-sm"><Download size={16} /> Download</button>
          <button onClick={handleLoadPreview} disabled={loadingPreview} className="btn-secondary flex items-center gap-2 text-sm">
            <Eye size={16} /> {loadingPreview ? 'Loading...' : previewData ? 'Hide Preview' : 'Preview File'}
          </button>
          <button onClick={handleDownloadCertificate} className="btn-secondary flex items-center gap-2 text-sm"><Award size={16} /> Certificate (PDF)</button>
          {!isReadOnly && (
            <button onClick={handleDelete} className="btn-danger flex items-center gap-2 text-sm"><Trash2 size={16} /> Delete</button>
          )}
        </div>

        {previewData && (
          <div className="p-4 rounded-lg bg-[#0a0e1a] border border-[#1e293b]">
            <p className="text-xs text-slate-400 uppercase tracking-wider mb-3">Evidence Preview</p>
            {previewData.kind === 'image' && (
              <img src={previewData.objectUrl} alt={evidence.original_name} className="max-h-[420px] rounded-lg mx-auto border border-[#1e293b]" />
            )}
            {previewData.kind === 'pdf' && (
              <iframe src={previewData.objectUrl} title="PDF Preview" className="w-full h-[460px] rounded-lg border border-[#1e293b] bg-white" />
            )}
            {previewData.kind === 'text' && (
              <>
                <pre className="text-xs font-mono text-slate-200 whitespace-pre-wrap max-h-80 overflow-y-auto leading-relaxed">{previewData.content}</pre>
                {previewData.truncated && <p className="text-[11px] text-amber-400 mt-2">Preview truncated at 100 KB ({formatFileSize(previewData.total_bytes)} total).</p>}
              </>
            )}
            {previewData.kind === 'unsupported' && (
              <p className="text-xs text-slate-400">{previewData.message}</p>
            )}
          </div>
        )}

        {verificationHistory.length > 0 && (
          <div className="pt-2">
            <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">Recent Integrity Checks ({verificationHistory.length})</p>
            <div className="space-y-1.5">
              {verificationHistory.slice(0, 3).map(v => (
                <div key={v.id} className="text-xs text-slate-400 flex items-center justify-between gap-2 px-3 py-2 rounded bg-[#0a0e1a] border border-[#1e293b]">
                  <span className="truncate">{v.details}</span>
                  <span className="text-[11px] text-slate-500 whitespace-nowrap">{v.performed_by_name} · {formatDate(v.created_at)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Extracted File Metadata */}
      <div className="glass-card p-5">
        <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
          <FileCode2 size={16} className="text-cyan-400" /> Extracted File Metadata
        </h3>
        {!meta ? (
          <p className="text-sm text-slate-500">No structured metadata available for this evidence item.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {[
              ['File Name', meta.file_name],
              ['Extension', meta.file_extension],
              ['MIME Type', meta.file_type],
              ['Size (Readable)', meta.file_size_readable],
              ['Size (Bytes)', meta.file_size_bytes?.toLocaleString()],
              ['File Created', meta.created_at ? formatDate(meta.created_at) : null],
              ['Last Modified', meta.modified_at ? formatDate(meta.modified_at) : null],
              ['Last Accessed', meta.accessed_at ? formatDate(meta.accessed_at) : null],
              ['Line Count', meta.line_count],
              ['Word Count', meta.word_count],
              ['Characters', meta.character_count],
              ['Encoding', meta.encoding],
              ['Dimensions', meta.width && meta.height ? `${meta.width} × ${meta.height} px` : null],
              ['PDF Version', meta.pdf_version ? `PDF ${meta.pdf_version}` : null],
            ].filter(([, val]) => val !== null && val !== undefined && val !== '').map(([label, value]) => (
              <div key={label} className="p-3 rounded-lg bg-[#0a0e1a] border border-[#1e293b]">
                <p className="text-[10px] text-slate-500 uppercase tracking-wider">{label}</p>
                <p className="text-xs font-mono text-slate-200 mt-1 break-all">{String(value)}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* AI-Assisted Evidence Analysis */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Cpu size={16} className="text-violet-400" /> AI-Assisted Evidence Analysis
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Automated detection of suspicious URLs, phishing keywords, spoofed headers, IPs, and script indicators
            </p>
          </div>
          {!isReadOnly && isTextAnalyzable && (
            <button onClick={handleAnalyze} disabled={analyzing} className="btn-primary text-xs px-4 py-2 flex items-center gap-2">
              {analyzing ? <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Cpu size={14} />}
              {analyzing ? 'Analyzing...' : analysis ? 'Re-run Analysis' : 'Run AI Analysis'}
            </button>
          )}
        </div>

        {!isTextAnalyzable ? (
          <div className="p-4 rounded-lg bg-[#0a0e1a] border border-[#1e293b] text-xs text-slate-400">
            AI text &amp; email threat analysis supports text-based evidence files (`.txt`, `.eml`, `.msg`, `.log`, `.csv`, `.json`, `.xml`, `.html`).
          </div>
        ) : !analysis ? (
          <div className="p-6 rounded-lg bg-[#0a0e1a] border border-[#1e293b] text-center text-sm text-slate-500">
            No AI analysis has been run on this file yet.
            {!isReadOnly && ' Click "Run AI Analysis" to scan for phishing and threat indicators.'}
          </div>
        ) : (
          <div className="space-y-4">
            {analysisPayload?.engine_info && (
              <div className="px-3 py-2 rounded-lg bg-[#0a0e1a] border border-cyan-500/20 text-[11px] text-cyan-300 flex items-center justify-between flex-wrap gap-2">
                <span className="font-semibold">Engine: {analysisPayload.engine_info.label}</span>
                <span className="text-slate-400">{analysisPayload.engine_info.disclosure}</span>
              </div>
            )}
            <div className={`p-4 rounded-lg border ${RISK_STYLES[analysis.risk_level] || RISK_STYLES.low}`}>
              <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldAlert size={15} /> Risk Level: {analysis.risk_level?.toUpperCase()}
                  {analysisPayload?.risk_score !== undefined ? ` (Score: ${analysisPayload.risk_score})` : ''}
                </span>
                <span className="text-[11px] opacity-80">
                  Analyzed by {analysis.analyzed_by_name || 'System'} · {formatDate(analysis.created_at)}
                </span>
              </div>
              <p className="text-sm leading-relaxed">{analysis.summary}</p>
            </div>

            {analysisPayload?.findings?.length > 0 && (
              <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-1">
                {analysisPayload.findings.map((f, idx) => (
                  <div key={idx} className="p-2.5 rounded-lg bg-[#0a0e1a] border border-[#1e293b] flex items-start gap-2.5">
                    <AlertTriangle size={14} className={`mt-0.5 shrink-0 ${
                      f.severity === 'critical' ? 'text-red-400' : f.severity === 'high' ? 'text-orange-400' : f.severity === 'medium' ? 'text-amber-400' : 'text-slate-400'
                    }`} />
                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#1e293b] text-slate-300 mr-2">{f.severity}</span>
                      {f.rule_id && <span className="text-[10px] font-mono text-cyan-400 mr-2">[{f.rule_id} · +{f.weight || 1}pt · Rule-Based]</span>}
                      <span className="text-xs text-slate-200 break-all">{f.detail}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {analysisPayload?.urls?.length > 0 && (
                <div className="p-3 rounded-lg bg-[#0a0e1a] border border-[#1e293b]">
                  <p className="text-xs text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5"><Link2 size={12} /> Detected URLs</p>
                  <div className="space-y-1 max-h-28 overflow-y-auto">
                    {analysisPayload.urls.map((u, i) => (
                      <p key={i} className={`text-xs font-mono break-all ${u.suspicious ? 'text-red-400' : 'text-slate-300'}`}>
                        {u.suspicious ? '⚠ ' : ''}{u.url}
                      </p>
                    ))}
                  </div>
                </div>
              )}
              {analysisPayload?.emails?.length > 0 && (
                <div className="p-3 rounded-lg bg-[#0a0e1a] border border-[#1e293b]">
                  <p className="text-xs text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5"><Mail size={12} /> Email Addresses</p>
                  <div className="flex flex-wrap gap-1.5">
                    {analysisPayload.emails.map(em => (
                      <span key={em} className="px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-300 text-[11px] font-mono">{em}</span>
                    ))}
                  </div>
                </div>
              )}
              {analysisPayload?.ips?.length > 0 && (
                <div className="p-3 rounded-lg bg-[#0a0e1a] border border-[#1e293b]">
                  <p className="text-xs text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5"><Globe size={12} /> IP Addresses</p>
                  <div className="flex flex-wrap gap-1.5">
                    {analysisPayload.ips.map(ip => (
                      <span key={ip} className="px-2 py-0.5 rounded bg-orange-500/15 text-orange-300 text-[11px] font-mono">{ip}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Hash-Linked Tamper-Evident Chain of Custody */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Lock size={15} className="text-cyan-400" /> Hash-Linked Chain of Custody Ledger ({custody.length})
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Every entry is cryptographically linked to the previous record&apos;s SHA-256 hash</p>
          </div>
          <div className="flex gap-2">
            <button onClick={handleVerifyChain} disabled={verifyingChain} className="btn-secondary text-xs px-3 py-1.5 flex items-center gap-1.5">
              <ShieldCheck size={14} /> {verifyingChain ? 'Verifying Ledger...' : 'Verify Custody Ledger'}
            </button>
            {!isReadOnly && (
              <button onClick={() => setShowCustodyForm(!showCustodyForm)} className="btn-primary text-xs px-3 py-1.5 flex items-center gap-1.5">
                <Plus size={14} /> Log Event
              </button>
            )}
          </div>
        </div>

        {chainStatus && (
          <div className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
            chainStatus.valid
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
              : 'border-red-500/30 bg-red-500/10 text-red-400'
          }`}>
            <span className="font-semibold flex items-center gap-1.5">
              {chainStatus.valid ? <CheckCircle size={14} /> : <XCircle size={14} />}
              {chainStatus.valid ? 'LEDGER INTACT' : 'TAMPER DETECTED'} — {chainStatus.message}
            </span>
          </div>
        )}

        {showCustodyForm && !isReadOnly && (
          <form onSubmit={handleAddCustody} className="p-4 rounded-lg bg-[#0a0e1a] border border-[#1e293b] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1 uppercase">Action</label>
                <select className="input-field text-sm" value={custodyForm.action} onChange={e => setCustodyForm({ ...custodyForm, action: e.target.value })}>
                  <option value="transferred">Transferred</option>
                  <option value="accessed">Accessed</option>
                  <option value="sealed">Sealed</option>
                  <option value="modified">Modified</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1 uppercase">Details / Custodian Note</label>
                <input
                  className="input-field text-sm"
                  value={custodyForm.details}
                  onChange={e => setCustodyForm({ ...custodyForm, details: e.target.value })}
                  placeholder="e.g. Transferred to Forensic Lab Locker #4"
                  required
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCustodyForm(false)} className="btn-secondary text-xs px-3 py-1.5">Cancel</button>
              <button type="submit" disabled={addingCustody} className="btn-primary text-xs px-4 py-1.5">
                {addingCustody ? 'Recording...' : 'Append Hash-Linked Record'}
              </button>
            </div>
          </form>
        )}

        {custody.length === 0 ? <p className="text-sm text-slate-500 text-center py-4">No custody entries.</p> : (
          <div className="relative ml-4">
            <div className="absolute left-0 top-0 bottom-0 w-px bg-[#1e293b]" />
            <div className="space-y-4">
              {custody.map(entry => {
                const verified = chainEntryMap.get(entry.id);
                return (
                  <div key={entry.id} className="relative pl-6">
                    <div className={`absolute left-[-4px] top-1.5 w-2 h-2 rounded-full ${
                      verified ? (verified.valid ? 'bg-emerald-500' : 'bg-red-500') : 'bg-cyan-500'
                    }`} />
                    <div className="p-3 rounded-lg bg-[#0f172a] border border-[#1e293b]">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-cyan-400 uppercase">{entry.action}</span>
                          {verified && (
                            <span className={`text-[10px] px-1.5 py-0.5 rounded ${verified.valid ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
                              {verified.valid ? 'HASH OK' : 'BROKEN'}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500 flex items-center gap-1"><Clock size={10} /> {formatDate(entry.created_at)}</span>
                      </div>
                      {entry.details && <p className="text-sm text-slate-300 mt-1">{entry.details}</p>}
                      <div className="mt-2 pt-2 border-t border-[#1e293b] flex items-center justify-between flex-wrap gap-2 text-[10px] font-mono text-slate-500">
                        <span className="flex items-center gap-1 font-sans text-[11px]"><User size={10} /> {entry.performed_by_name}</span>
                        <div className="flex items-center gap-3">
                          <span>Prev: {entry.prev_hash === 'GENESIS' ? 'GENESIS' : truncateHash(entry.prev_hash)}</span>
                          <span className="text-cyan-400">Hash: {truncateHash(entry.entry_hash)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
