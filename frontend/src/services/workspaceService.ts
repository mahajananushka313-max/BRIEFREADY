import type {
  Brief,
  Clarification,
  Deliverable,
  Evidence,
  Requirement,
  SourceDocument,
} from '../types';
import { apiRequest, apiUpload } from './api';

export const documentService = {
  list: (projectId: string) =>
    apiRequest<SourceDocument[]>(`/documents/project/${projectId}`),
  upload: (projectId: string, file: File) =>
    apiUpload<SourceDocument>(`/documents/project/${projectId}/upload`, file),
  createText: (projectId: string, filename: string, extracted_text: string) =>
    apiRequest<SourceDocument>(`/documents/project/${projectId}/text`, {
      method: 'POST',
      body: JSON.stringify({ filename, extracted_text, source_reference: 'pasted_text' }),
    }),
  remove: (documentId: string) =>
    apiRequest<void>(`/documents/${documentId}`, { method: 'DELETE' }),
};

export const requirementService = {
  list: (projectId: string, analysisRunId?: string) => {
    const q = analysisRunId ? `?analysis_run_id=${encodeURIComponent(analysisRunId)}` : '';
    return apiRequest<Requirement[]>(`/requirements/project/${projectId}${q}`);
  },
  update: (requirementId: string, payload: Partial<Requirement>) =>
    apiRequest<Requirement>(`/requirements/${requirementId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};

export const evidenceService = {
  listForRequirement: (requirementId: string) =>
    apiRequest<Evidence[]>(`/evidence/requirement/${requirementId}`),
  listForDocument: (documentId: string) =>
    apiRequest<Evidence[]>(`/evidence/document/${documentId}`),
};

export const clarificationService = {
  list: (projectId: string) =>
    apiRequest<Clarification[]>(`/clarifications/project/${projectId}`),
  answer: (clarificationId: string, answer: string, status = 'resolved') =>
    apiRequest<Clarification>(`/clarifications/${clarificationId}/answer`, {
      method: 'POST',
      body: JSON.stringify({ answer, status }),
    }),
  update: (clarificationId: string, payload: Partial<Clarification>) =>
    apiRequest<Clarification>(`/clarifications/${clarificationId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};

export const deliverableService = {
  list: (projectId: string) =>
    apiRequest<Deliverable[]>(`/deliverables/project/${projectId}`),
  create: (projectId: string, title: string, due_phase?: string) =>
    apiRequest<Deliverable>('/deliverables', {
      method: 'POST',
      body: JSON.stringify({ project_id: projectId, title, due_phase }),
    }),
  update: (deliverableId: string, payload: Partial<Deliverable>) =>
    apiRequest<Deliverable>(`/deliverables/${deliverableId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  remove: (deliverableId: string) =>
    apiRequest<void>(`/deliverables/${deliverableId}`, { method: 'DELETE' }),
};

export const briefService = {
  list: (projectId: string) => apiRequest<Brief[]>(`/briefs/project/${projectId}`),
  generate: (projectId: string, analysis_run_id?: string, title?: string) =>
    apiRequest<Brief>('/briefs/generate', {
      method: 'POST',
      body: JSON.stringify({ project_id: projectId, analysis_run_id, title }),
    }),
  update: (briefId: string, payload: Partial<Brief>) =>
    apiRequest<Brief>(`/briefs/${briefId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
