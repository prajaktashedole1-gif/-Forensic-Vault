import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Edit, Trash2, Upload, FileText, CheckCircle, XCircle,
  Clock, Network, Plus, ShieldCheck, Download, Cpu, Activity,
  PlusCircle, ArrowRight, FileDown, ExternalLink, ArrowUpDown,
} from 'lucide-react';
import api from '../utils/api';
import { formatDate, formatFileSize, truncateHash, getStatusColor, getPriorityColor } from '../utils/formatters';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';

const REL_LABELS = {
  related: 'Related',
  linked_investigation: 'Linked Investigation',
  parent_child: 'Parent / Child',
  duplicate: 'Duplicate',
  follow_up: 'Follow-Up',
};

const TIMELINE_STYLES = {
  created: { icon: PlusCircle, color: 'text-emerald-400', dot: 'bg-emerald-500' },
  updated: { icon: Edit, color: 'text-amber-400', dot: 'bg-amber-500' },
  deleted: { icon: Trash2, color: 'text-red-400', dot: 'bg-red-500' },
  upload: { icon: Upload, color: 'text-cyan-400', dot: 'bg-cyan-500' },
  verify: { icon: ShieldCheck, color: 'text-emerald-400', dot: 'bg-emerald-500' },
  download: { icon: Download, color: 'text-blue-400', dot: 'bg-blue-500' },
  analyze: { icon: Cpu, color: 'text-violet-400', dot: 'bg-violet-500' },
  transfer: { icon: ArrowRight, color: 'text-amber-400', dot: 'bg-amber-500' },
  activity: { icon: Activity, color: 'text-slate-400', dot: 'bg-slate-500' },
  custody: { icon: Activity, color: 'text-cyan-400', dot: 'bg-cyan-500' },
};

export default function CaseDetail() {
  const { id } = useParams();
  const [caseData, setCaseData] = useState(null);
  const [evidence, setEvidence] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [timelineAsc, setTimelineAsc] = useState(true);
  const [relationships, setRelationships] = useState([]);
  const [relGraph, setRelGraph] = useState({ nodes: [], edges: [] });
  const [allCases, setAllCases] = useState([]);
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [linkTargetId, setLinkTargetId] = useState('');
  const [linkType, setLinkType] = useState('related');
  const [linking, setLinking] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const navigate = useNavigate();

  const isReadOnly = user?.role === 'viewer' || user?.role === 'auditor';

  const loadAll = async () => {
    setLoading(true);
    try {
      const [caseRes, tlRes, relRes, listRes] = await Promise.all([
        api.get(`/cases/${id}`),
        api.get(`/timeline/case/${id}`).catch(() => ({ data: { timeline: [] } })),
        api.get(`/relationships/case/${id}`).catch(() => ({ data: { relationships: [], graph: { nodes: [], edges: [] } } })),
        api.get('/cases', { params: { limit: 100 } }).catch(() => ({ data: { cases: [] } })),
      ]);
      setCaseData(caseRes.data.case);
      setEvidence(caseRes.data.evidence || []);
      setTimeline(tlRes.data.timeline || []);
      setRelationships(relRes.data.relationships || []);
      setRelGraph(relRes.data.graph || { nodes: [], edges: [] });
      setAllCases((listRes.data.cases || []).filter(item => String(item.id) !== String(id)));
    } catch {
      toast.error('Case not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, [id]);

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this case?')) return;
    try { await api.delete(`/cases/${id}`); toast.success('Case deleted'); navigate('/cases'); }
    catch (err) { toast.error(err.response?.data?.error || 'Delete failed'); }
  };

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      const response = await api.get(`/reports/case/${id}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = `Case_Report_${caseData?.case_number || id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Investigation PDF report downloaded');
    } catch {
      toast.error('Failed to generate PDF report');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleLinkCase = async (e) => {
    e.preventDefault();
    if (!linkTargetId) { toast.error('Select a case to link'); return; }
    setLinking(true);
    try {
      await api.post('/relationships', { case_id_1: parseInt(id), case_id_2: parseInt(linkTargetId), relationship_type: linkType });
      toast.success('Case linked successfully');
      setShowLinkForm(false);
      setLinkTargetId('');
      await loadAll();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to link case');
    } finally {
      setLinking(false);
    }
  };

  const handleUnlink = async (relId) => {
    if (!confirm('Unlink this related case?')) return;
    try {
      await api.delete(`/relationships/${relId}`);
      toast.success('Case unlinked');
      await loadAll();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to unlink');
    }
  };

  if (loading) return <div className="flex justify-center py-12"><div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" /></div>;
  if (!caseData) return <p className="text-slate-400">Case not found.</p>;

  const c = caseData;
  const canEdit = user?.role === 'admin' || (user?.role === 'investigator' && (c.assigned_to === user.id || c.created_by === user.id));
  const sortedTimeline = [...timeline].sort((a, b) =>
    timelineAsc ? new Date(a.created_at) - new Date(b.created_at) : new Date(b.created_at) - new Date(a.created_at)
  );

  // Mini SVG radial graph for related cases
  const centerNode = relGraph.nodes.find(n => n.is_current) || { id: c.id, case_number: c.case_number, title: c.title };
  const outerNodes = relGraph.nodes.filter(n => !n.is_current).map((n, idx, arr) => {
    const angle = (2 * Math.PI * idx) / Math.max(1, arr.length) - Math.PI / 2;
    return { ...n, x: 240 + 145 * Math.cos(angle), y: 120 + 78 * Math.sin(angle) };
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center gap-3 flex-wrap">
        <Link to="/cases" className="p-2 rounded-lg hover:bg-[#1e293b] transition-colors"><ArrowLeft size={18} className="text-slate-400" /></Link>
        <div className="flex-1 min-w-[240px]">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-mono text-sm text-cyan-400">{c.case_number}</span>
            <span className={`badge ${getStatusColor(c.status)}`}>{c.status?.replace('_', ' ')}</span>
            <span className={`badge ${getPriorityColor(c.priority)}`}>{c.priority}</span>
          </div>
          <h1 className="text-xl font-bold text-white mt-1">{c.title}</h1>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={handleDownloadPdf} disabled={downloadingPdf} className="btn-secondary flex items-center gap-2 text-sm">
            <FileDown size={14} /> {downloadingPdf ? 'Generating...' : 'PDF Report'}
          </button>
          {canEdit && (
            <Link to={`/cases/${id}/edit`} className="btn-secondary flex items-center gap-2 text-sm"><Edit size={14} /> Edit</Link>
          )}
          {user?.role === 'admin' && (
            <button onClick={handleDelete} className="btn-danger flex items-center gap-2 text-sm"><Trash2 size={14} /> Delete</button>
          )}
        </div>
      </div>

      {/* Info Grid */}
      <div className="glass-card p-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
          {[['Created By', c.created_by_name], ['Assigned To', c.assigned_to_name || 'Unassigned'], ['Created', formatDate(c.created_at)], ['Updated', formatDate(c.updated_at)]].map(([l, v]) => (
            <div key={l}>
              <p className="text-xs text-slate-500 uppercase tracking-wider">{l}</p>
              <p className="text-sm text-slate-200 mt-1">{v}</p>
            </div>
          ))}
        </div>
        {c.description && (
          <div className="pt-4 border-t border-[#1e293b]">
            <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">Description</p>
            <p className="text-sm text-slate-300 leading-relaxed">{c.description}</p>
          </div>
        )}
      </div>

      {/* Evidence Section */}
      <div className="glass-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-white">Evidence ({evidence.length})</h3>
          {!isReadOnly && (
            <Link to={`/evidence/upload?case_id=${id}`} className="btn-primary text-xs flex items-center gap-1.5 px-3 py-2"><Upload size={14} /> Upload Evidence</Link>
          )}
        </div>
        {evidence.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-6">No evidence uploaded yet.</p>
        ) : (
          <div className="space-y-2">
            {evidence.map(e => (
              <Link key={e.id} to={`/evidence/${e.id}`} className="flex items-center gap-3 p-3 rounded-lg hover:bg-white/[0.03] transition-colors border border-transparent hover:border-[#1e293b]">
                <FileText size={18} className="text-cyan-500 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-white truncate">{e.original_name}</p>
                  <p className="text-[11px] text-slate-500 font-mono">{truncateHash(e.sha256_hash)} · {formatFileSize(e.file_size)}</p>
                </div>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${e.is_verified ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
                  {e.is_verified ? 'VERIFIED' : 'MISMATCH'}
                </span>
                {e.is_verified ? <CheckCircle size={16} className="text-emerald-500 shrink-0" /> : <XCircle size={16} className="text-red-500 shrink-0" />}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Case Relationship Mapping + Investigation Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Related Cases & Mini Graph */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Network size={16} className="text-cyan-400" /> Case Relationships ({relationships.length})
            </h3>
            {!isReadOnly && (
              <button onClick={() => setShowLinkForm(!showLinkForm)} className="btn-secondary text-xs px-3 py-1.5 flex items-center gap-1.5">
                <Plus size={13} /> Link Case
              </button>
            )}
          </div>

          {showLinkForm && !isReadOnly && (
            <form onSubmit={handleLinkCase} className="mb-4 p-3 rounded-lg bg-[#0a0e1a] border border-[#1e293b] space-y-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1 uppercase">Target Case</label>
                <select className="input-field text-sm" value={linkTargetId} onChange={e => setLinkTargetId(e.target.value)} required>
                  <option value="">Select case to link...</option>
                  {allCases.map(item => (
                    <option key={item.id} value={item.id}>{item.case_number} — {item.title}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <select className="input-field text-sm flex-1" value={linkType} onChange={e => setLinkType(e.target.value)}>
                  {Object.entries(REL_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <button type="submit" disabled={linking} className="btn-primary text-xs px-4">
                  {linking ? 'Linking...' : 'Link'}
                </button>
              </div>
            </form>
          )}

          {relationships.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-8">No linked cases yet.</p>
          ) : (
            <div className="space-y-4">
              {/* Visual Mini Graph */}
              <div className="rounded-lg bg-[#0a0e1a] border border-[#1e293b] overflow-hidden">
                <svg viewBox="0 0 480 240" className="w-full h-[210px]">
                  {outerNodes.map(node => {
                    const edge = relGraph.edges.find(ed => ed.to === node.id || ed.from === node.id);
                    return (
                      <g key={node.id}>
                        <line x1={240} y1={120} x2={node.x} y2={node.y} stroke="#334155" strokeWidth="1.5" />
                        <text x={(240 + node.x) / 2} y={(120 + node.y) / 2 - 4} textAnchor="middle" fill="#64748b" fontSize="8">
                          {REL_LABELS[edge?.type] || 'related'}
                        </text>
                        <g transform={`translate(${node.x}, ${node.y})`} onClick={() => navigate(`/cases/${node.id}`)} style={{ cursor: 'pointer' }}>
                          <circle r={24} fill="#0f172a" stroke="#06b6d4" strokeWidth="1.5" />
                          <text y={3} textAnchor="middle" fill="#22d3ee" fontSize="8.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                            {node.case_number}
                          </text>
                        </g>
                      </g>
                    );
                  })}
                  <g transform="translate(240, 120)">
                    <circle r={30} fill="#0891b2" fillOpacity="0.2" stroke="#22d3ee" strokeWidth="2.5" />
                    <text y={3} textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                      {centerNode.case_number}
                    </text>
                  </g>
                </svg>
              </div>

              {/* Linked Case List */}
              <div className="space-y-2">
                {relationships.map(rel => (
                  <div key={rel.id} className="p-3 rounded-lg bg-[#0f172a] border border-[#1e293b] flex items-center justify-between gap-3">
                    <Link to={`/cases/${rel.related_case_id}`} className="min-w-0 flex-1 group">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs text-cyan-400 group-hover:underline">{rel.related_case_number}</span>
                        <span className="px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-300 text-[10px] uppercase">
                          {REL_LABELS[rel.relationship_type] || rel.relationship_type}
                        </span>
                        <span className={`badge ${getStatusColor(rel.related_case_status)}`}>{rel.related_case_status?.replace('_', ' ')}</span>
                      </div>
                      <p className="text-xs text-slate-300 truncate mt-1 flex items-center gap-1">
                        {rel.related_case_title} <ExternalLink size={11} className="text-slate-500 shrink-0" />
                      </p>
                    </Link>
                    {!isReadOnly && (
                      <button onClick={() => handleUnlink(rel.id)} className="p-1.5 rounded hover:bg-[#1e293b] text-slate-500 hover:text-red-400" title="Unlink">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Investigation Timeline */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Clock size={16} className="text-cyan-400" /> Investigation Timeline ({timeline.length})
            </h3>
            <button
              onClick={() => setTimelineAsc(!timelineAsc)}
              className="btn-secondary text-xs px-2.5 py-1 flex items-center gap-1"
            >
              <ArrowUpDown size={12} /> {timelineAsc ? 'Oldest First' : 'Newest First'}
            </button>
          </div>

          {sortedTimeline.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-8">No recorded events yet.</p>
          ) : (
            <div className="relative ml-3 max-h-[420px] overflow-y-auto pr-2">
              <div className="absolute left-0 top-1 bottom-1 w-px bg-[#1e293b]" />
              <div className="space-y-4">
                {sortedTimeline.map(event => {
                  const style = TIMELINE_STYLES[event.type] || TIMELINE_STYLES.activity;
                  const IconComp = style.icon;
                  return (
                    <div key={event.id} className="relative pl-6">
                      <div className={`absolute left-[-4px] top-2 w-2 h-2 rounded-full ${style.dot}`} />
                      <div className="p-3 rounded-lg bg-[#0f172a] border border-[#1e293b]">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className={`text-xs font-semibold uppercase flex items-center gap-1.5 ${style.color}`}>
                            <IconComp size={12} /> {event.action}
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono">{formatDate(event.created_at)}</span>
                        </div>
                        <p className="text-xs text-slate-200 mt-1.5 leading-relaxed">{event.details}</p>
                        <div className="flex items-center justify-between mt-2 text-[11px] text-slate-500">
                          <span>By {event.user_name || 'System'} {event.user_role ? `(${event.user_role})` : ''}</span>
                          <span className="uppercase text-[9px] px-1.5 py-0.5 rounded bg-[#1e293b] text-slate-400">{event.source}</span>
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
    </div>
  );
}
