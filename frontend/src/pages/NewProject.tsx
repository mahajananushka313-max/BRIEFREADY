import { FileText, Upload } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { projectService } from '../services/projectService';
import { documentService } from '../services/workspaceService';

const ALLOWED_EXT = ['.txt', '.md', '.csv', '.json', '.pdf', '.docx'];
const PROJECT_CATEGORIES = [
  'Web Development',
  'Mobile App Development',
  'UI/UX Design',
  'Graphic Design',
  'AI/ML',
  'Content Writing',
  'Marketing',
  'Other',
];
const BUDGET_RANGES = [
  'Under 1,000',
  '1,000 – 5,000',
  '5,000 – 15,000',
  '15,000 – 50,000',
  '50,000+',
  'Flexible / To be scoped',
];

export function NewProject() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [clientName, setClientName] = useState('');
  const [category, setCategory] = useState('Web Development');
  const [expectedDeliverables, setExpectedDeliverables] = useState('');
  const [budgetRange, setBudgetRange] = useState('');
  const [expectedTimeline, setExpectedTimeline] = useState('');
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
        category: category || null,
        expected_deliverables: expectedDeliverables.trim() || null,
        budget_range: budgetRange || null,
        expected_timeline: expectedTimeline.trim() || null,
      } as Parameters<typeof projectService.create>[0]);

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
      <div className="rounded-2xl border border-[#4B3041] bg-[#20131D] p-5">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#FFF0F4]">
          Every clear project starts with a good brief.
        </h1>
        <p className="mt-1 text-xs text-[#E0C9D2]">
          Paste client conversations, meeting notes, or upload documents (.txt, .md, .csv, .json, .pdf, .docx up to 10 MB).
        </p>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <form onSubmit={handleSubmit} className="space-y-6 rounded-xl border border-[#4B3041]/80 bg-[#291923] p-6">
        <div className="space-y-4">
          <div>
            <label htmlFor="project-name" className="block text-xs font-medium text-[#E0C9D2]">
              Project Name *
            </label>
            <input
              id="project-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Customer Portal Redesign"
              className="mt-1.5 w-full rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-sm text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#E85D87] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="client-name" className="block text-xs font-medium text-[#E0C9D2]">
              Client Name
            </label>
            <input
              id="client-name"
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g., Acme Corp"
              className="mt-1.5 w-full rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-sm text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#E85D87] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="project-category" className="block text-xs font-medium text-[#E0C9D2]">
                Project Category
              </label>
              <select
                id="project-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-sm text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
              >
                {PROJECT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="budget-range" className="block text-xs font-medium text-[#E0C9D2]">
                Budget Range <span className="text-[#C4AAB7]">(Optional)</span>
              </label>
              <select
                id="budget-range"
                value={budgetRange}
                onChange={(e) => setBudgetRange(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-sm text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
              >
                <option value="">Select a range (optional)</option>
                {BUDGET_RANGES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="expected-deliverables" className="block text-xs font-medium text-[#E0C9D2]">
                Expected Deliverables <span className="text-[#C4AAB7]">(Optional, comma-separated)</span>
              </label>
              <input
                id="expected-deliverables"
                type="text"
                value={expectedDeliverables}
                onChange={(e) => setExpectedDeliverables(e.target.value)}
                placeholder="e.g., Figma Prototype, Web App, API Docs"
                className="mt-1.5 w-full rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-sm text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#E85D87] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="expected-timeline" className="block text-xs font-medium text-[#E0C9D2]">
                Expected Timeline <span className="text-[#C4AAB7]">(Optional)</span>
              </label>
              <input
                id="expected-timeline"
                type="text"
                value={expectedTimeline}
                onChange={(e) => setExpectedTimeline(e.target.value)}
                placeholder="e.g., 6 weeks, Q2 2026"
                className="mt-1.5 w-full rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-sm text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#E85D87] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="project-desc" className="block text-xs font-medium text-[#E0C9D2]">
              Description
            </label>
            <textarea
              id="project-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief summary of the engagement..."
              className="mt-1.5 w-full rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-sm text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#E85D87] focus:outline-none"
            />
          </div>
        </div>

        <div className="border-t border-[#4B3041]/80 pt-5 space-y-4">
          <div>
            <label htmlFor="pasted-text" className="flex items-center gap-1.5 text-xs font-medium text-[#E0C9D2]">
              <FileText className="h-3.5 w-3.5 text-[#FF7FA8]" />
              Paste Client Conversation / Notes (Editable)
            </label>
            <textarea
              id="pasted-text"
              rows={6}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Paste emails, meeting transcripts, or initial requirements..."
              className="mt-1.5 w-full rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-sm text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#E85D87] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="file-upload" className="flex items-center gap-1.5 text-xs font-medium text-[#E0C9D2]">
              <Upload className="h-3.5 w-3.5 text-[#FF7FA8]" />
              Upload Source Document (.txt, .md, .csv, .json, .pdf, .docx)
            </label>
            <input
              id="file-upload"
              type="file"
              accept={ALLOWED_EXT.join(',')}
              onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
              className="mt-1.5 block w-full text-xs text-[#E0C9D2] file:mr-3 file:rounded-lg file:border file:border-[#4B3041] file:bg-[#20131D] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#FFF0F4] hover:file:bg-[#20131D]"
            />
            {file && (
              <p className="mt-1.5 text-xs text-[#FF7FA8]">
                Selected: {file.name} ({(file.size / 1024).toFixed(1)} KB)
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/projects')}
            className="rounded-lg border border-[#4B3041] px-4 py-2 text-sm text-[#E0C9D2] hover:bg-[#20131D]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#E85D87] px-4 py-2 text-sm font-medium text-[#FFF0F4] hover:bg-[#FF7FA8] disabled:opacity-50"
          >
            {submitting ? 'Creating...' : 'Create Project'}
          </button>
        </div>
      </form>
    </div>
  );
}
