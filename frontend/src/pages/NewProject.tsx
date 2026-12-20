import { FileText, Upload } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { projectService } from '../services/projectService';
import { documentService } from '../services/workspaceService';

const ALLOWED_EXT = ['.txt', '.md', '.csv', '.json', '.pdf', '.docx'];

export function NewProject() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [clientName, setClientName] = useState('');
  const [description, setDescription] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleFileChange(selected: File | null) {
    if (!selected) {
      setFile(null);
      return;
    }
    const lower = selected.name.toLowerCase();
    if (!ALLOWED_EXT.some((ext) => lower.endsWith(ext))) {
      setError(`Unsupported file format. Allowed: ${ALLOWED_EXT.join(', ')}`);
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      setError('File exceeds 10 MB limit.');
      return;
    }
    setError(null);
    setFile(selected);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Project name is required.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const project = await projectService.create({
        name: name.trim(),
        client_name: clientName.trim() || null,
        description: description.trim() || null,
      });

      if (pastedText.trim()) {
        await documentService.createText(project.id, 'client_notes.txt', pastedText.trim());
      }
      if (file) {
        await documentService.upload(project.id, file);
      }

      navigate(`/projects/${project.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create project.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-100">New Project</h1>
        <p className="mt-1 text-sm text-slate-400">
          Set up a workspace and ingest client conversations or requirement documents.
        </p>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <form onSubmit={handleSubmit} className="space-y-6 rounded-xl border border-slate-800/80 bg-[#14171d] p-6">
        <div className="space-y-4">
          <div>
            <label htmlFor="project-name" className="block text-xs font-medium text-slate-300">
              Project Name *
            </label>
            <input
              id="project-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Customer Portal Redesign"
              className="mt-1.5 w-full rounded-lg border border-slate-800 bg-[#0f1115] px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="client-name" className="block text-xs font-medium text-slate-300">
              Client Name
            </label>
            <input
              id="client-name"
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g., Acme Corp"
              className="mt-1.5 w-full rounded-lg border border-slate-800 bg-[#0f1115] px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="project-desc" className="block text-xs font-medium text-slate-300">
              Description
            </label>
            <textarea
              id="project-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief summary of the engagement..."
              className="mt-1.5 w-full rounded-lg border border-slate-800 bg-[#0f1115] px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="border-t border-slate-800/80 pt-5 space-y-4">
          <div>
            <label htmlFor="pasted-text" className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <FileText className="h-3.5 w-3.5 text-violet-300" />
              Paste Client Conversation / Notes (Editable)
            </label>
            <textarea
              id="pasted-text"
              rows={6}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Paste emails, meeting transcripts, or initial requirements..."
              className="mt-1.5 w-full rounded-lg border border-slate-800 bg-[#0f1115] px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="file-upload" className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <Upload className="h-3.5 w-3.5 text-violet-300" />
              Upload Source Document (.txt, .md, .csv, .json, .pdf, .docx)
            </label>
            <input
              id="file-upload"
              type="file"
              accept={ALLOWED_EXT.join(',')}
              onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
              className="mt-1.5 block w-full text-xs text-slate-400 file:mr-3 file:rounded-lg file:border file:border-slate-700 file:bg-[#1a1e26] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-200 hover:file:bg-slate-800"
            />
            {file && (
              <p className="mt-1.5 text-xs text-violet-300">
                Selected: {file.name} ({(file.size / 1024).toFixed(1)} KB)
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/projects')}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-500 disabled:opacity-50"
          >
            {submitting ? 'Creating...' : 'Create Project'}
          </button>
        </div>
      </form>
    </div>
  );
}
