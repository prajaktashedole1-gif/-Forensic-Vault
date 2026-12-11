import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Network, Plus, Trash2, ExternalLink, GitBranch, FolderOpen } from 'lucide-react';
import api from '../utils/api';
import { useAuth } from '../contexts/AuthContext';
import { getStatusColor, getPriorityColor } from '../utils/formatters';
import toast from 'react-hot-toast';

const REL_LABELS = {
  related: 'Related',
  linked_investigation: 'Linked Investigation',
  parent_child: 'Parent / Child',
  duplicate: 'Duplicate',
  follow_up: 'Follow-Up',
};

const STATUS_NODE_COLORS = {
  open: '#10b981',
  in_progress: '#06b6d4',
  closed: '#64748b',
  archived: '#475569',
};

export default function CaseRelationships() {
  const [graph, setGraph] = useState({ nodes: [], edges: [] });
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [form, setForm] = useState({ case_id_1: '', case_id_2: '', relationship_type: 'related' });
  const [submitting, setSubmitting] = useState(false);
  const { user } = useAuth();
  const isReadOnly = user?.role === 'viewer' || user?.role === 'auditor';

  const fetchData = async () => {
    setLoading(true);
    try {
      const [relRes, casesRes] = await Promise.all([
        api.get('/relationships/all'),
        api.get('/cases', { params: { limit: 100 } }),
      ]);
      setGraph(relRes.data.graph || { nodes: [], edges: [] });
      setCases(casesRes.data.cases || []);
    } catch {
      toast.error('Failed to load case relationships');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  // Compute deterministic circular/force-like SVG positions for graph nodes
  const layoutNodes = useMemo(() => {
    const nodes = graph.nodes || [];
    if (!nodes.length) return [];
    const cx = 360;
    const cy = 200;
    const rx = nodes.length === 1 ? 0 : Math.min(240, 120 + nodes.length * 18);
    const ry = nodes.length === 1 ? 0 : Math.min(145, 85 + nodes.length * 10);
    return nodes.map((n, idx) => {
      const angle = (2 * Math.PI * idx) / nodes.length - Math.PI / 2;
      return {
        ...n,
        x: cx + rx * Math.cos(angle),
        y: cy + ry * Math.sin(angle),
      };
    });
  }, [graph.nodes]);

  const nodeMap = useMemo(() => {
    const m = new Map();
    layoutNodes.forEach(n => m.set(n.id, n));
    return m;
  }, [layoutNodes]);

  const handleLink = async (e) => {
    e.preventDefault();
    if (!form.case_id_1 || !form.case_id_2) { toast.error('Select two cases to link'); return; }
    if (form.case_id_1 === form.case_id_2) { toast.error('Cannot link a case to itself'); return; }
    setSubmitting(true);
    try {
      await api.post('/relationships', form);
      toast.success('Cases linked successfully');
      setForm({ case_id_1: '', case_id_2: '', relationship_type: 'related' });
      await fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to link cases');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (relId) => {
    if (!confirm('Remove this case relationship?')) return;
    try {
      await api.delete(`/relationships/${relId}`);
      toast.success('Relationship removed');
      await fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to remove relationship');
    }
  };

  const selectedNode = selectedNodeId ? cases.find(c => c.id === selectedNodeId) || nodeMap.get(selectedNodeId) : null;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Network size={24} className="text-cyan-400" /> Case Relationship Map
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Visual graph of linked forensic investigations · {graph.nodes.length} linked cases, {graph.edges.length} connections
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Visual SVG Relationship Graph */}
          <div className="xl:col-span-2 glass-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <GitBranch size={16} className="text-cyan-400" /> Interactive Case Network Graph
              </h3>
              <div className="flex items-center gap-3 text-[11px] text-slate-400">
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Open</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-cyan-500" /> In Progress</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-slate-500" /> Closed</span>
              </div>
            </div>

            {layoutNodes.length === 0 ? (
              <div className="h-[360px] rounded-xl bg-[#0a0e1a] border border-[#1e293b] flex flex-col items-center justify-center text-slate-500">
                <Network size={40} className="mb-3 opacity-40" />
                <p className="text-sm">No case relationships mapped yet.</p>
                {!isReadOnly && <p className="text-xs mt-1">Use the panel on the right to link related cases.</p>}
              </div>
            ) : (
              <div className="rounded-xl bg-[#0a0e1a] border border-[#1e293b] overflow-hidden">
                <svg viewBox="0 0 720 400" className="w-full h-[380px]">
                  <defs>
                    <pattern id="gridPattern" width="30" height="30" patternUnits="userSpaceOnUse">
                      <path d="M 30 0 L 0 0 0 30" fill="none" stroke="rgba(6,182,212,0.05)" strokeWidth="1" />
                    </pattern>
                  </defs>
                  <rect width="720" height="400" fill="url(#gridPattern)" />

                  {/* Edges */}
                  {graph.edges.map(edge => {
                    const n1 = nodeMap.get(edge.from);
                    const n2 = nodeMap.get(edge.to);
                    if (!n1 || !n2) return null;
                    const highlighted = selectedNodeId && (edge.from === selectedNodeId || edge.to === selectedNodeId);
                    const mx = (n1.x + n2.x) / 2;
                    const my = (n1.y + n2.y) / 2;
                    return (
                      <g key={edge.id}>
                        <line
                          x1={n1.x} y1={n1.y} x2={n2.x} y2={n2.y}
                          stroke={highlighted ? '#22d3ee' : '#334155'}
                          strokeWidth={highlighted ? 2.5 : 1.5}
                          strokeDasharray={edge.type === 'duplicate' ? '5,4' : undefined}
                        />
                        <rect x={mx - 48} y={my - 10} width={96} height={18} rx={9} fill="#0f172a" stroke="#1e293b" />
                        <text x={mx} y={my + 3} textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="Inter, sans-serif">
                          {REL_LABELS[edge.type] || edge.type}
                        </text>
                      </g>
                    );
                  })}

                  {/* Nodes */}
                  {layoutNodes.map(node => {
                    const isSelected = selectedNodeId === node.id;
                    const ringColor = STATUS_NODE_COLORS[node.status] || '#06b6d4';
                    return (
                      <g
                        key={node.id}
                        transform={`translate(${node.x}, ${node.y})`}
                        onClick={() => setSelectedNodeId(node.id)}
                        style={{ cursor: 'pointer' }}
                      >
                        <circle
                          r={isSelected ? 34 : 28}
                          fill="#0f172a"
                          stroke={isSelected ? '#22d3ee' : ringColor}
                          strokeWidth={isSelected ? 3 : 2}
                        />
                        <circle r={6} cy={-8} fill={ringColor} />
                        <text y={8} textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                          {node.case_number}
                        </text>
                        <text y={44} textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="Inter, sans-serif">
                          {node.title?.length > 26 ? node.title.slice(0, 26) + '…' : node.title}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}

            {/* Selected Node Details */}
            {selectedNode && (
              <div className="mt-4 p-4 rounded-lg bg-[#0f172a] border border-cyan-500/30 flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-cyan-400">{selectedNode.case_number}</span>
                    {selectedNode.status && <span className={`badge ${getStatusColor(selectedNode.status)}`}>{selectedNode.status.replace('_', ' ')}</span>}
                    {selectedNode.priority && <span className={`badge ${getPriorityColor(selectedNode.priority)}`}>{selectedNode.priority}</span>}
                  </div>
                  <p className="text-sm font-semibold text-white mt-1">{selectedNode.title}</p>
                </div>
                <Link to={`/cases/${selectedNode.id}`} className="btn-primary text-xs px-3 py-2 flex items-center gap-1.5">
                  Open Case <ExternalLink size={13} />
                </Link>
              </div>
            )}
          </div>

          {/* Link Cases Panel */}
          <div className="space-y-6">
            {!isReadOnly && (
              <div className="glass-card p-5">
                <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                  <Plus size={16} className="text-cyan-400" /> Link Related Cases
                </h3>
                <form onSubmit={handleLink} className="space-y-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1 uppercase tracking-wider">Primary Case</label>
                    <select className="input-field" value={form.case_id_1} onChange={e => setForm({ ...form, case_id_1: e.target.value })} required>
                      <option value="">Select case...</option>
                      {cases.map(c => <option key={c.id} value={c.id}>{c.case_number} — {c.title}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1 uppercase tracking-wider">Related Case</label>
                    <select className="input-field" value={form.case_id_2} onChange={e => setForm({ ...form, case_id_2: e.target.value })} required>
                      <option value="">Select case...</option>
                      {cases.map(c => <option key={c.id} value={c.id}>{c.case_number} — {c.title}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1 uppercase tracking-wider">Relationship Type</label>
                    <select className="input-field" value={form.relationship_type} onChange={e => setForm({ ...form, relationship_type: e.target.value })}>
                      {Object.entries(REL_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </div>
                  <button type="submit" disabled={submitting} className="btn-primary w-full text-sm flex items-center justify-center gap-2">
                    <Plus size={15} /> {submitting ? 'Linking...' : 'Link Cases'}
                  </button>
                </form>
              </div>
            )}

            {/* Active Connections List */}
            <div className="glass-card p-5">
              <h3 className="text-sm font-semibold text-white mb-4">Mapped Connections ({graph.edges.length})</h3>
              {graph.edges.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">No connections found.</p>
              ) : (
                <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                  {graph.edges.map(edge => {
                    const n1 = nodeMap.get(edge.from);
                    const n2 = nodeMap.get(edge.to);
                    return (
                      <div key={edge.id} className="p-3 rounded-lg bg-[#0f172a] border border-[#1e293b] flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap text-xs">
                            <Link to={`/cases/${edge.from}`} className="font-mono text-cyan-400 hover:underline">{n1?.case_number}</Link>
                            <span className="text-slate-500">↔</span>
                            <Link to={`/cases/${edge.to}`} className="font-mono text-cyan-400 hover:underline">{n2?.case_number}</Link>
                          </div>
                          <span className="inline-block mt-1 px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-300 text-[10px] uppercase tracking-wider">
                            {REL_LABELS[edge.type] || edge.type}
                          </span>
                        </div>
                        {!isReadOnly && (
                          <button onClick={() => handleDelete(edge.id)} className="p-1.5 rounded hover:bg-[#1e293b] text-slate-500 hover:text-red-400 shrink-0" title="Unlink cases">
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
