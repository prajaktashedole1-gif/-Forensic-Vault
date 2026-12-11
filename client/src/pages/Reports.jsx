import { useState, useEffect } from 'react';
import { FileText, Download, Table, ScrollText, Award, ShieldCheck, CheckCircle2, XCircle } from 'lucide-react';
import api from '../utils/api';
import { formatDate } from '../utils/formatters';
import toast from 'react-hot-toast';

export default function Reports() {
  const [cases, setCases] = useState([]);
  const [evidenceList, setEvidenceList] = useState([]);
  const [selectedCase, setSelectedCase] = useState('');
  const [selectedEvidence, setSelectedEvidence] = useState('');
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [generatingCert, setGeneratingCert] = useState(false);
  const [verifyUid, setVerifyUid] = useState('');
  const [verifyingUid, setVerifyingUid] = useState(false);
  const [uidResult, setUidResult] = useState(null);

  useEffect(() => {
    api.get('/cases', { params: { limit: 100 } }).then(r => setCases(r.data.cases || [])).catch(() => {});
    api.get('/evidence', { params: { limit: 100 } }).then(r => setEvidenceList(r.data.evidence || [])).catch(() => {});
  }, []);

  const handlePdfReport = async () => {
    if (!selectedCase) { toast.error('Select a case'); return; }
    setGeneratingPdf(true);
    try {
      const response = await api.get(`/reports/case/${selectedCase}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      const c = cases.find(c => String(c.id) === String(selectedCase));
      link.download = `Case_Report_${c?.case_number || selectedCase}.pdf`;
      document.body.appendChild(link); link.click(); link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('PDF report downloaded');
    } catch { toast.error('Failed to generate PDF'); }
    finally { setGeneratingPdf(false); }
  };

  const handleCertificatePdf = async () => {
    if (!selectedEvidence) { toast.error('Select an evidence item'); return; }
    setGeneratingCert(true);
    try {
      const response = await api.get(`/reports/evidence/${selectedEvidence}/certificate/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = `Verification_Certificate_EV-${selectedEvidence}.pdf`;
      document.body.appendChild(link); link.click(); link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Verification Certificate PDF downloaded');
    } catch { toast.error('Failed to generate certificate'); }
    finally { setGeneratingCert(false); }
  };

  const handleVerifyUid = async (e) => {
    e.preventDefault();
    if (!verifyUid.trim()) return;
    setVerifyingUid(true);
    setUidResult(null);
    try {
      const r = await api.get(`/reports/verify/${encodeURIComponent(verifyUid.trim())}`);
      setUidResult(r.data);
      toast[r.data.valid ? 'success' : 'error'](r.data.live_check?.details || 'Verified');
    } catch (err) {
      setUidResult({ valid: false, error: err.response?.data?.error || 'ID not found in ledger.' });
      toast.error('Certificate/Report ID not found');
    } finally {
      setVerifyingUid(false);
    }
  };

  const downloadBlob = async (endpoint, filename, label) => {
    try {
      const response = await api.get(`/reports/${endpoint}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`${label} downloaded`);
    } catch {
      toast.error(`Failed to export ${label}`);
    }
  };

  const reports = [
    { title: 'Export Cases (CSV)', desc: 'Download all cases as CSV spreadsheet', icon: Table, color: 'from-cyan-500 to-cyan-700', action: () => downloadBlob('cases/csv', 'cases_export.csv', 'Cases CSV') },
    { title: 'Export Evidence (CSV)', desc: 'Download evidence records with SHA-256 hashes', icon: Download, color: 'from-emerald-500 to-emerald-700', action: () => downloadBlob('evidence/csv', 'evidence_export.csv', 'Evidence CSV') },
    { title: 'Export Audit Logs (CSV)', desc: 'Download complete hash-linked audit trail as CSV', icon: ScrollText, color: 'from-violet-500 to-violet-700', action: () => downloadBlob('audit/csv', 'audit_logs_export.csv', 'Audit CSV') },
    { title: 'Audit Ledger Report (PDF)', desc: 'Download formatted audit ledger PDF with chain status', icon: FileText, color: 'from-amber-500 to-orange-700', action: () => downloadBlob('audit/pdf', 'audit_ledger_report.pdf', 'Audit PDF') },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-white">Reports, Certificates &amp; Exports</h1>
        <p className="text-sm text-slate-400 mt-1">Generate PDF investigation reports, Verification Certificates, CSV exports &amp; verify authenticity</p>
      </div>

      {/* PDF Report */}
      <div className="glass-card p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-red-500 to-red-700 flex items-center justify-center">
            <FileText size={20} className="text-white" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Advanced Case PDF Investigation Report</h3>
            <p className="text-xs text-slate-400">Includes unique Report ID, page numbers, evidence metadata, SHA-256 status, custody ledger, timeline, related cases &amp; threat analysis</p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
          <div className="flex-1">
            <label className="block text-xs text-slate-400 mb-1.5 uppercase tracking-wider">Select Case</label>
            <select className="input-field" value={selectedCase} onChange={e => setSelectedCase(e.target.value)}>
              <option value="">Choose a case...</option>
              {cases.map(c => <option key={c.id} value={c.id}>{c.case_number} – {c.title}</option>)}
            </select>
          </div>
          <button onClick={handlePdfReport} disabled={!selectedCase || generatingPdf} className="btn-primary flex items-center justify-center gap-2 whitespace-nowrap">
            {generatingPdf ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <FileText size={16} />}
            {generatingPdf ? 'Generating...' : 'Generate Case PDF'}
          </button>
        </div>
      </div>

      {/* Evidence Verification Certificate (PDF) */}
      <div className="glass-card p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center">
            <Award size={20} className="text-white" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Evidence Verification Certificate (PDF)</h3>
            <p className="text-xs text-slate-400">Formal cryptographic attestation comparing stored vs. live SHA-256 hash and custody ledger integrity</p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
          <div className="flex-1">
            <label className="block text-xs text-slate-400 mb-1.5 uppercase tracking-wider">Select Evidence Item</label>
            <select className="input-field" value={selectedEvidence} onChange={e => setSelectedEvidence(e.target.value)}>
              <option value="">Choose an evidence item...</option>
              {evidenceList.map(ev => <option key={ev.id} value={ev.id}>EV-{ev.id}: {ev.original_name} ({ev.case_number})</option>)}
            </select>
          </div>
          <button onClick={handleCertificatePdf} disabled={!selectedEvidence || generatingCert} className="btn-primary flex items-center justify-center gap-2 whitespace-nowrap">
            {generatingCert ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Award size={16} />}
            {generatingCert ? 'Issuing...' : 'Download Certificate'}
          </button>
        </div>
      </div>

      {/* Certificate / Report Authenticity Verifier */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-700 flex items-center justify-center">
            <ShieldCheck size={20} className="text-white" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Verify Certificate or Report Authenticity</h3>
            <p className="text-xs text-slate-400">Enter a Certificate ID (CERT-FV-...) or Report ID (RPT-...) to cross-check against stored vault records</p>
          </div>
        </div>
        <form onSubmit={handleVerifyUid} className="flex flex-col sm:flex-row gap-3">
          <input
            className="input-field flex-1 font-mono text-sm"
            value={verifyUid}
            onChange={e => setVerifyUid(e.target.value)}
            placeholder="e.g. CERT-FV-1-M8K3P2"
            required
          />
          <button type="submit" disabled={verifyingUid} className="btn-secondary flex items-center justify-center gap-2 whitespace-nowrap">
            <ShieldCheck size={15} /> {verifyingUid ? 'Checking...' : 'Verify Against Ledger'}
          </button>
        </form>
        {uidResult && (
          <div className={`p-4 rounded-lg border text-xs ${uidResult.valid ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-red-500/30 bg-red-500/10 text-red-300'}`}>
            <div className="flex items-center gap-2 font-bold uppercase mb-1">
              {uidResult.valid ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
              {uidResult.valid ? 'AUTHENTIC RECORD VERIFIED' : 'VERIFICATION FAILED'}
            </div>
            {uidResult.error ? <p>{uidResult.error}</p> : (
              <div className="space-y-1 text-slate-200">
                <p>{uidResult.live_check?.details}</p>
                <p className="text-slate-400">Issued By: {uidResult.record?.issued_by_name} on {formatDate(uidResult.record?.created_at)}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* CSV & Audit PDF Exports */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {reports.map(({ title, desc, icon: Icon, color, action }) => (
          <div key={title} className="glass-card glass-card-hover p-6 flex flex-col">
            <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${color} flex items-center justify-center mb-4`}>
              <Icon size={20} className="text-white" />
            </div>
            <h3 className="text-sm font-semibold text-white mb-1">{title}</h3>
            <p className="text-xs text-slate-400 mb-4 flex-1">{desc}</p>
            <button onClick={action} className="btn-secondary text-sm flex items-center gap-2 w-full justify-center">
              <Download size={14} /> Download
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
