import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles, Send, ShieldAlert, AlertTriangle, Link2, Mail, Globe,
  CheckCircle2, Cpu, FileSearch, ExternalLink, History,
} from 'lucide-react';
import api from '../utils/api';
import { formatDate } from '../utils/formatters';
import toast from 'react-hot-toast';

const SAMPLE_PHISHING_EMAIL = `From: Microsoft Security <security-noreply@micr0soft-support.xyz>
Reply-To: support@verify-account-login.tk
Return-Path: bounce@verify-account-login.tk
Received-SPF: fail
Subject: URGENT: Your account will be suspended immediately

Dear Customer,
We detected unusual activity from IP 185.220.101.45.
Verify your identity within 2 hours or your password expired notice will trigger account lock:
http://bit.ly/3xVerifyAccount
http://192.168.44.12/login@micr0soft-support.xyz/confirm`;

const RISK_STYLES = {
  low: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  medium: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  high: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  critical: 'bg-red-500/15 text-red-400 border-red-500/30',
};

export default function Assistant() {
  const [tab, setTab] = useState('inspect'); // 'inspect' | 'qa' | 'history'
  const [cases, setCases] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedCase, setSelectedCase] = useState('');

  const [sampleText, setSampleText] = useState('');
  const [sourceName, setSourceName] = useState('suspicious-email.eml');
  const [inspecting, setInspecting] = useState(false);
  const [inspectResult, setInspectResult] = useState(null);

  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hello! I am the Forensic Vault Investigation Assistant. Select a case (or leave on "All Cases") and ask about threats, integrity mismatches, duplicate evidence, or paste a suspicious URL to check.',
      citations: [],
    },
  ]);

  useEffect(() => {
    api.get('/cases', { params: { limit: 100 } }).then(r => setCases(r.data.cases || [])).catch(() => {});
    api.get('/analysis/history').then(r => setHistory(r.data.history || [])).catch(() => {});
  }, []);

  const handleInspect = async (e) => {
    e.preventDefault();
    if (!sampleText.trim()) { toast.error('Paste an email, URL, or log snippet first'); return; }
    setInspecting(true);
    try {
      const r = await api.post('/analysis/inspect', { content: sampleText, source_name: sourceName });
      setInspectResult(r.data);
      toast.success('Threat inspection complete');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Inspection failed');
    } finally {
      setInspecting(false);
    }
  };

  const handleAsk = async (e, presetQ = null) => {
    if (e) e.preventDefault();
    const qText = (presetQ ?? question).trim();
    if (!qText) return;
    setMessages(prev => [...prev, { role: 'user', text: qText }]);
    if (!presetQ) setQuestion('');
    setAsking(true);
    try {
      const r = await api.post('/analysis/ask', {
        question: qText,
        case_id: selectedCase || undefined,
      });
      setMessages(prev => [...prev, { role: 'assistant', text: r.data.answer, citations: r.data.citations || [] }]);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Assistant error');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-6xl">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Sparkles size={24} className="text-cyan-400" /> AI Investigation Assistant
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Explainable rule-based threat/phishing inspection, case intelligence Q&amp;A, and scan history
          </p>
        </div>

        <div className="flex gap-1.5 p-1 rounded-xl bg-[#0c1221] border border-[#1e293b] flex-wrap">
          <button
            onClick={() => setTab('inspect')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              tab === 'inspect' ? 'bg-cyan-500/15 text-cyan-400' : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileSearch size={14} /> Email &amp; URL Inspector
          </button>
          <button
            onClick={() => setTab('qa')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              tab === 'qa' ? 'bg-cyan-500/15 text-cyan-400' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Cpu size={14} /> Case Intelligence Chat
          </button>
          <button
            onClick={() => { setTab('history'); api.get('/analysis/history').then(r => setHistory(r.data.history || [])).catch(() => {}); }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              tab === 'history' ? 'bg-cyan-500/15 text-cyan-400' : 'text-slate-400 hover:text-white'
            }`}
          >
            <History size={14} /> Scan History ({history.length})
          </button>
        </div>
      </div>

      {tab === 'inspect' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleInspect} className="glass-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Paste Email Headers, URL, or Text Artifact</h3>
              <button
                type="button"
                onClick={() => setSampleText(SAMPLE_PHISHING_EMAIL)}
                className="text-xs text-cyan-400 hover:underline"
              >
                Load Phishing Sample
              </button>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1 uppercase tracking-wider">Artifact Name</label>
              <input className="input-field text-sm" value={sourceName} onChange={e => setSourceName(e.target.value)} placeholder="e.g. suspicious-email.eml" />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1 uppercase tracking-wider">Raw Content</label>
              <textarea
                className="input-field min-h-[260px] font-mono text-xs"
                value={sampleText}
                onChange={e => setSampleText(e.target.value)}
                placeholder="Paste raw email headers/body, suspicious URLs, or script logs here..."
                required
              />
            </div>
            <button type="submit" disabled={inspecting} className="btn-primary w-full flex items-center justify-center gap-2">
              <Sparkles size={16} /> {inspecting ? 'Scanning Indicators...' : 'Analyze for Phishing & Threats'}
            </button>
          </form>

          <div className="glass-card p-5 space-y-4">
            <h3 className="text-sm font-semibold text-white">Explainable Threat Assessment Report</h3>
            {!inspectResult ? (
              <div className="h-[340px] flex flex-col items-center justify-center text-slate-500 text-center">
                <ShieldAlert size={38} className="mb-3 opacity-40" />
                <p className="text-sm">Run an inspection to extract explainable rule-based indicators, URLs, spoofing signals, and recommendations.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {inspectResult.engine_info && (
                  <div className="p-2.5 rounded-lg bg-[#0a0e1a] border border-cyan-500/20 text-[11px]">
                    <p className="font-semibold text-cyan-400">{inspectResult.engine_info.label}</p>
                    <p className="text-slate-400 mt-0.5">{inspectResult.engine_info.disclosure}</p>
                  </div>
                )}

                <div className={`p-4 rounded-lg border ${RISK_STYLES[inspectResult.risk_level] || RISK_STYLES.low}`}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold uppercase tracking-wider">
                      Risk: {inspectResult.risk_level.toUpperCase()} (Score {inspectResult.risk_score})
                    </span>
                    <span className="text-[11px]">{inspectResult.stats.total_findings} indicator(s)</span>
                  </div>
                  <p className="text-sm leading-relaxed">{inspectResult.summary}</p>
                </div>

                {inspectResult.recommendations?.length > 0 && (
                  <div className="p-3 rounded-lg bg-[#0a0e1a] border border-[#1e293b]">
                    <p className="text-[11px] text-slate-400 uppercase tracking-wider mb-2">Recommended Investigator Actions</p>
                    <ul className="space-y-1.5">
                      {inspectResult.recommendations.map((rec, i) => (
                        <li key={i} className="text-xs text-slate-200 flex items-start gap-2">
                          <CheckCircle2 size={13} className="text-cyan-400 shrink-0 mt-0.5" />
                          <span>{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {inspectResult.findings?.length > 0 && (
                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                    {inspectResult.findings.map((f, idx) => (
                      <div key={idx} className="p-2.5 rounded-lg bg-[#0a0e1a] border border-[#1e293b] flex items-start gap-2">
                        <AlertTriangle size={13} className={`mt-0.5 shrink-0 ${
                          f.severity === 'critical' ? 'text-red-400' : f.severity === 'high' ? 'text-orange-400' : 'text-amber-400'
                        }`} />
                        <div className="min-w-0 flex-1">
                          <span className="text-[10px] font-bold uppercase text-slate-400 mr-1.5">[{f.severity}]</span>
                          {f.rule_id && <span className="text-[10px] font-mono text-cyan-400 mr-1.5">({f.rule_id} · +{f.weight}pt)</span>}
                          <span className="text-xs text-slate-200 break-all">{f.detail}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-[#0a0e1a] border border-[#1e293b]">
                    <p className="text-[10px] text-slate-500 uppercase flex items-center gap-1"><Link2 size={11} /> Suspicious URLs</p>
                    <p className="text-lg font-mono font-bold text-white mt-0.5">{inspectResult.stats.suspicious_urls}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0a0e1a] border border-[#1e293b]">
                    <p className="text-[10px] text-slate-500 uppercase flex items-center gap-1"><Mail size={11} /> Emails</p>
                    <p className="text-lg font-mono font-bold text-white mt-0.5">{inspectResult.stats.emails_found}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0a0e1a] border border-[#1e293b]">
                    <p className="text-[10px] text-slate-500 uppercase flex items-center gap-1"><Globe size={11} /> IP Addresses</p>
                    <p className="text-lg font-mono font-bold text-white mt-0.5">{inspectResult.stats.ips_found}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'qa' && (
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-[240px]">
              <label className="text-xs text-slate-400 uppercase tracking-wider whitespace-nowrap">Context Scope:</label>
              <select className="input-field max-w-md text-sm" value={selectedCase} onChange={e => setSelectedCase(e.target.value)}>
                <option value="">All Cases &amp; Vault Overview</option>
                {cases.map(c => <option key={c.id} value={c.id}>{c.case_number} — {c.title}</option>)}
              </select>
            </div>
            <div className="flex gap-2 flex-wrap">
              {[
                'Summarize threats and integrity status',
                'Check for duplicate or tampered evidence',
                'Check http://bit.ly/suspicious-verify',
              ].map(preset => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleAsk(null, preset)}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 hover:bg-cyan-500/20 transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[360px] overflow-y-auto rounded-xl bg-[#0a0e1a] border border-[#1e293b] p-4 space-y-3">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-xl p-3.5 text-sm ${
                  m.role === 'user'
                    ? 'bg-cyan-600/20 border border-cyan-500/30 text-white'
                    : 'bg-[#0f172a] border border-[#1e293b] text-slate-200'
                }`}>
                  <div className="whitespace-pre-line leading-relaxed">{m.text}</div>
                  {m.citations?.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3 pt-2 border-t border-[#1e293b]">
                      {m.citations.map((c, i) => (
                        <Link key={i} to={c.link} className="text-[11px] px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-400 hover:underline flex items-center gap-1">
                          {c.label} <ExternalLink size={10} />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAsk} className="flex gap-2">
            <input
              className="input-field flex-1"
              value={question}
              onChange={e => setQuestion(e.target.value)}
              placeholder="Ask about case status, phishing threats, tampered hashes, duplicates, or paste a URL..."
            />
            <button type="submit" disabled={asking} className="btn-primary flex items-center gap-2 px-5">
              <Send size={15} /> {asking ? 'Thinking...' : 'Ask'}
            </button>
          </form>
        </div>
      )}

      {tab === 'history' && (
        <div className="glass-card overflow-hidden">
          <div className="p-4 border-b border-[#1e293b]">
            <h3 className="text-sm font-semibold text-white">Saved Evidence Threat Analysis History ({history.length})</h3>
          </div>
          {history.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No saved evidence scans yet. Open any text/email evidence file and click &quot;Run AI Analysis&quot;.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr><th>Evidence</th><th>Case</th><th>Risk</th><th>Summary</th><th>Analyst</th><th>Date</th></tr>
                </thead>
                <tbody>
                  {history.map(h => (
                    <tr key={h.id} className="!cursor-default">
                      <td><Link to={`/evidence/${h.evidence_id}`} className="text-cyan-400 hover:underline font-medium">{h.evidence_name}</Link></td>
                      <td className="font-mono text-xs">{h.case_number}</td>
                      <td><span className={`badge badge-${h.risk_level}`}>{h.risk_level}</span></td>
                      <td className="text-xs max-w-md truncate">{h.summary}</td>
                      <td className="text-xs">{h.analyzed_by_name}</td>
                      <td className="text-xs text-slate-400 whitespace-nowrap">{formatDate(h.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
