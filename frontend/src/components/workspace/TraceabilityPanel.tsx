import { useEffect, useState } from 'react';
import { GitFork, Network, Search, Trash2 } from 'lucide-react';
import {
  traceabilityService,
  type GraphNode,
  type TraceabilityData,
} from '../../services/traceabilityService';

export function TraceabilityPanel({ projectId }: { projectId: string }) {
  const [data, setData] = useState<TraceabilityData | null>(null);
  const [tab, setTab] = useState<'coverage' | 'matrix' | 'graph'>('coverage');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [sourceId, setSourceId] = useState('');
  const [targetId, setTargetId] = useState('');
  const [depType, setDepType] = useState<'depends_on' | 'conflicts_with' | 'relates_to'>('depends_on');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const res = await traceabilityService.get(projectId);
      setData(res);
      if (res.matrix.length >= 2 && !sourceId) {
        setSourceId(res.matrix[0].requirement_id);
        setTargetId(res.matrix[1].requirement_id);
      }
    } catch {
      setData(null);
    }
  };

  useEffect(() => {
    void load();
  }, [projectId]);

  const handleAddDep = async () => {
    if (!sourceId || !targetId) return;
    setBusy(true);
    setError(null);
    try {
      await traceabilityService.createDependency(projectId, {
        source_requirement_id: sourceId,
        target_requirement_id: targetId,
        dependency_type: depType,
      });
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create dependency.');
    } finally {
      setBusy(false);
    }
  };

  if (!data) return null;

  const filteredMatrix = data.matrix.filter((row) => {
    const matchesSearch = row.requirement_title.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || row.traceability_status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const connectedEdges = selectedNode
    ? data.edges.filter((e) => e.source === selectedNode.id || e.target === selectedNode.id)
    : [];

  return (
    <section aria-label="Requirement Traceability & Dependency Mapping" className="space-y-4">
      <div className="rounded-2xl border border-[#4B3041] bg-[#20131D] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[#FFF0F4] flex items-center gap-2">
            <Network className="w-4 h-4 text-[#E85D87]" />
            Requirement Dependency Map, Matrix & Coverage
          </h3>
          <p className="text-xs text-[#E0C9D2]">
            Trace requirements to verified evidence, deliverables, and acceptance criteria.
          </p>
        </div>
        <div className="flex gap-2">
          {(['coverage', 'matrix', 'graph'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize ${
                tab === t
                  ? 'bg-[#E85D87]/20 text-[#FF7FA8] border border-[#E85D87]/35'
                  : 'text-[#E0C9D2] hover:text-[#FFF0F4] bg-[#291923]'
              }`}
            >
              {t === 'graph' ? 'Dependency Graph' : t}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* COVERAGE */}
      {tab === 'coverage' && (
        <div className="rounded-2xl border border-[#4B3041] bg-[#20131D] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              label: 'Req → Verified Evidence',
              pct: data.coverage.total_requirements ? `${data.coverage.req_to_evidence_pct}%` : 'N/A',
              width: data.coverage.total_requirements ? data.coverage.req_to_evidence_pct : 0,
              desc: `Requirements with >=1 verified evidence (of ${data.coverage.total_requirements})`,
            },
            {
              label: 'Req → Deliverable',
              pct: data.coverage.total_requirements ? `${data.coverage.req_to_deliverable_pct}%` : 'N/A',
              width: data.coverage.total_requirements ? data.coverage.req_to_deliverable_pct : 0,
              desc: `Requirements linked to a deliverable (of ${data.coverage.total_requirements})`,
            },
            {
              label: 'Deliverable → Criteria',
              pct: data.coverage.total_deliverables ? `${data.coverage.deliverable_to_criteria_pct}%` : 'N/A',
              width: data.coverage.total_deliverables ? data.coverage.deliverable_to_criteria_pct : 0,
              desc: `Deliverables with acceptance criteria (of ${data.coverage.total_deliverables})`,
            },
            {
              label: 'Overall Traceability',
              pct: data.coverage.total_requirements ? `${data.coverage.overall_traceability_pct}%` : 'N/A',
              width: data.coverage.total_requirements ? data.coverage.overall_traceability_pct : 0,
              desc: `${data.coverage.unlinked_requirements_count} unlinked reqs · ${data.coverage.orphan_deliverables_count} orphan deliverables`,
            },
          ].map((m) => (
            <div key={m.label} className="rounded-xl border border-white/5 bg-[#291923] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-[#FFF0F4]">
                <span>{m.label}</span>
                <span className="text-[#FF7FA8]">{m.pct}</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#20131D] overflow-hidden">
                <div className="h-full bg-[#382131] rounded-full" style={{ width: `${m.width}%` }} />
              </div>
              <div className="text-[11px] text-[#E0C9D2]">{m.desc}</div>
            </div>
          ))}
        </div>
      )}

      {/* MATRIX */}
      {tab === 'matrix' && (
        <div className="rounded-2xl border border-[#4B3041] bg-[#20131D] p-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#E0C9D2] absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search requirements..."
                className="w-full rounded-lg bg-[#170F15] border border-[#4B3041] pl-8 pr-3 py-1.5 text-xs text-[#FFF0F4]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg bg-[#170F15] border border-[#4B3041] px-3 py-1.5 text-xs text-[#FFF0F4]"
            >
              <option value="all">All Traceability</option>
              <option value="fully_traceable">Fully Traceable</option>
              <option value="partial">Partial</option>
              <option value="unlinked">Unlinked</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#4B3041] text-[#E0C9D2]">
                  <th className="py-2 pr-3">Requirement</th>
                  <th className="py-2 pr-3">Evidence</th>
                  <th className="py-2 pr-3">Deliverables</th>
                  <th className="py-2 pr-3">Criteria</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredMatrix.map((row) => (
                  <tr key={row.requirement_id} className="text-[#FFF0F4]">
                    <td className="py-2.5 pr-3 font-medium text-[#FFF0F4]">{row.requirement_title}</td>
                    <td className="py-2.5 pr-3">
                      {row.verified_evidence_count}/{row.evidence_count} verified
                    </td>
                    <td className="py-2.5 pr-3">
                      {row.deliverable_titles.length > 0 ? row.deliverable_titles.join(', ') : 'None'}
                    </td>
                    <td className="py-2.5 pr-3">
                      {row.satisfied_criteria_count}/{row.criteria_count}
                    </td>
                    <td className="py-2.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-[#382131] text-[#FF7FA8]">
                        {row.traceability_status.replace('_', ' ')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DEPENDENCY GRAPH */}
      {tab === 'graph' && (
        <div className="rounded-2xl border border-[#4B3041] bg-[#20131D] p-5 space-y-4">
          {data.matrix.length >= 2 && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
                className="rounded-lg bg-[#170F15] border border-[#4B3041] px-2.5 py-1.5 text-xs text-[#FFF0F4]"
              >
                {data.matrix.map((r) => (
                  <option key={r.requirement_id} value={r.requirement_id}>{r.requirement_title}</option>
                ))}
              </select>
              <select
                value={depType}
                onChange={(e) => setDepType(e.target.value as typeof depType)}
                className="rounded-lg bg-[#170F15] border border-[#4B3041] px-2.5 py-1.5 text-xs text-[#FFF0F4]"
              >
                <option value="depends_on">depends on</option>
                <option value="conflicts_with">conflicts with</option>
                <option value="relates_to">relates to</option>
              </select>
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="rounded-lg bg-[#170F15] border border-[#4B3041] px-2.5 py-1.5 text-xs text-[#FFF0F4]"
              >
                {data.matrix.map((r) => (
                  <option key={r.requirement_id} value={r.requirement_id}>{r.requirement_title}</option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAddDep()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E85D87] hover:bg-[#FF7FA8] text-xs font-medium text-[#20131D]"
              >
                <GitFork className="w-3.5 h-3.5" /> Link
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-xl border border-[#4B3041] bg-[#170F15] p-3 flex flex-wrap gap-2 max-h-72 overflow-y-auto">
              {data.nodes.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNode(node)}
                  className={`px-2.5 py-1.5 rounded-lg border text-left text-xs transition ${
                    selectedNode?.id === node.id
                      ? 'border-[#E85D87]/30 bg-[#382131] text-[#FFF0F4]'
                      : 'border-[#4B3041] bg-[#291923] text-[#E0C9D2] hover:border-white/25'
                  }`}
                >
                  <span className="text-[10px] uppercase text-[#FF7FA8] block">{node.node_type}</span>
                  {node.label}
                </button>
              ))}
            </div>

            <div className="lg:col-span-5 rounded-xl border border-[#4B3041] bg-[#291923] p-4 space-y-2">
              {selectedNode ? (
                <>
                  <div className="text-[10px] uppercase text-[#FF7FA8]">{selectedNode.node_type}</div>
                  <div className="text-sm font-semibold text-[#FFF0F4]">{selectedNode.label}</div>
                  <div className="text-xs text-[#E0C9D2]">Status: {selectedNode.status}</div>
                  {selectedNode.detail && <p className="text-xs text-[#E0C9D2]">{selectedNode.detail}</p>}
                  <div className="text-xs font-semibold text-[#E0C9D2] pt-2 border-t border-[#4B3041]">
                    Connected Edges ({connectedEdges.length})
                  </div>
                  {connectedEdges.map((e) => (
                    <div key={e.id} className="text-[11px] text-[#E0C9D2] flex items-center justify-between">
                      <span>{e.edge_type}: {e.source} → {e.target}</span>
                      {e.id.startsWith('dep:') && (
                        <button
                          type="button"
                          onClick={() =>
                            void traceabilityService.deleteDependency(e.id.replace('dep:', '')).then(load)
                          }
                          className="text-rose-400 hover:text-rose-300"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </>
              ) : (
                <p className="text-xs text-[#E0C9D2]">Click any node on the left to inspect its connections.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
