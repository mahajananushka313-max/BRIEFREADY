import { apiRequest } from './api';

export interface RequirementDependencyItem {
  id: string;
  project_id: string;
  source_requirement_id: string;
  target_requirement_id: string;
  dependency_type: 'depends_on' | 'conflicts_with' | 'relates_to';
  created_at: string;
}

export interface GraphNode {
  id: string;
  node_type: 'requirement' | 'evidence' | 'deliverable' | 'criterion';
  label: string;
  status: string;
  detail: string | null;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  edge_type: string;
}

export interface TraceabilityMatrixRow {
  requirement_id: string;
  requirement_title: string;
  requirement_status: string;
  evidence_count: number;
  verified_evidence_count: number;
  deliverable_titles: string[];
  criteria_count: number;
  satisfied_criteria_count: number;
  traceability_status: 'fully_traceable' | 'partial' | 'unlinked';
}

export interface CoverageMetrics {
  total_requirements: number;
  total_deliverables: number;
  req_to_evidence_pct: number;
  req_to_deliverable_pct: number;
  deliverable_to_criteria_pct: number;
  overall_traceability_pct: number;
  unlinked_requirements_count: number;
  orphan_deliverables_count: number;
}

export interface TraceabilityData {
  project_id: string;
  dependencies: RequirementDependencyItem[];
  nodes: GraphNode[];
  edges: GraphEdge[];
  matrix: TraceabilityMatrixRow[];
  coverage: CoverageMetrics;
}

export const traceabilityService = {
  get: (projectId: string) => apiRequest<TraceabilityData>(`/traceability/${projectId}`),
  createDependency: (
    projectId: string,
    payload: {
      source_requirement_id: string;
      target_requirement_id: string;
      dependency_type: 'depends_on' | 'conflicts_with' | 'relates_to';
    }
  ) =>
    apiRequest<RequirementDependencyItem>(`/traceability/${projectId}/dependencies`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteDependency: (dependencyId: string) =>
    apiRequest<void>(`/traceability/dependencies/${dependencyId}`, { method: 'DELETE' }),
};
