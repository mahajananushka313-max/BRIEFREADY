export interface Project {
  id: string;
  name: string;
  description: string | null;
  client_name: string | null;
  category?: string | null;
  expected_deliverables?: string | null;
  budget_range?: string | null;
  expected_timeline?: string | null;
  is_published?: boolean;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface ProjectCreate {
  name: string;
  description?: string | null;
  client_name?: string | null;
}

export interface ProjectUpdate {
  name?: string;
  description?: string | null;
  client_name?: string | null;
  status?: string;
}

export interface SourceDocument {
  id: string;
  project_id: string;
  filename: string;
  mime_type: string | null;
  file_size: number;
  checksum: string | null;
  source_reference: string;
  extracted_text: string;
  created_at: string;
}

export interface AnalysisRun {
  id: string;
  project_id: string;
  version: number;
  status: string;
  mode: string;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface AnalysisStatus {
  project_id: string;
  status: string;
  version: number;
  run_id: string | null;
  mode?: string;
}

export interface Requirement {
  id: string;
  project_id: string;
  analysis_run_id: string | null;
  title: string;
  description: string | null;
  category: string;
  priority: string;
  status: string;
  is_information_gap: boolean;
  confidence_score: number | null;
}

export interface Evidence {
  id: string;
  project_id: string;
  requirement_id: string;
  source_document_id: string;
  excerpt: string;
  start_offset: number;
  end_offset: number;
  relevance_score: number | null;
}

export interface Clarification {
  id: string;
  project_id: string;
  analysis_run_id: string | null;
  requirement_id: string | null;
  question: string;
  answer: string | null;
  status: string;
  priority: string;
  answered_at: string | null;
}

export interface Deliverable {
  id: string;
  project_id: string;
  analysis_run_id: string | null;
  title: string;
  description: string | null;
  due_phase: string | null;
  status: string;
}

export interface Brief {
  id: string;
  project_id: string;
  analysis_run_id: string | null;
  title: string;
  content_markdown: string;
  version: number;
  status: string;
  updated_at: string;
}

export interface AppSettings {
  ai_mode: 'demo' | 'live';
  ai_provider: string;
  gemini_model: string;
  supported_models: string[];
  has_api_key: boolean;
  masked_api_key: string | null;
  live_ai_ready: boolean;
  auto_extract_deliverables: boolean;
  strict_evidence_offsets: boolean;
  updated_at: string;
}

export interface SettingsUpdate {
  ai_mode?: 'demo' | 'live';
  gemini_model?: string;
  api_key?: string;
  clear_api_key?: boolean;
  auto_extract_deliverables?: boolean;
  strict_evidence_offsets?: boolean;
}

export interface ConnectionTestResponse {
  success: boolean;
  model: string;
  message: string;
}
