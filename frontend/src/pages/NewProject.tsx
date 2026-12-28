import { ArrowLeft, FileText, Upload, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
    <div className="mx-auto max-w-[820px] space-y-8">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-[#4B3041] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 font-landing-body text-[12px] text-[#C4AAB7]"
          >
            <Link to="/projects" className="hover:text-[#FFF0F4] transition-colors">
              Projects
            </Link>
            <span>/</span>
            <span className="text-[#E0C9D2]">New Project</span>
          </nav>
          <h1 className="font-display text-[32px] font-bold leading-[38px] tracking-[-0.02em] text-[#FFF0F4] max-sm:text-[26px] max-sm:leading-[32px]">
            Create a project.
          </h1>
          <p className="font-landing-body text-[14px] text-[#E0C9D2]">
            Set up your project workspace and add client notes or source documents to structure requirements.
          </p>
        </div>

        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 rounded-md border border-[#4B3041] bg-[#20131D] px-3.5 py-2 font-landing-body text-[13px] font-medium text-[#E0C9D2] hover:bg-[#382131] hover:text-[#FFF0F4] transition-colors shrink-0 self-start sm:self-auto"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Projects
        </Link>
      </header>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Section 1: Project Essentials */}
        <section className="space-y-4 rounded-xl border border-[#4B3041] bg-[#20131D] p-6">
          <div className="border-b border-[#4B3041] pb-3">
            <h2 className="font-display text-[18px] font-semibold text-[#FFF0F4]">
              Project Essentials
            </h2>
            <p className="font-landing-body text-[12px] text-[#C4AAB7]">
              Required project identity and optional client context.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="project-name"
                className="block font-landing-body text-[13px] font-medium text-[#FFF0F4]"
              >
                Project Name <span className="text-[#E85D87]">*</span>
              </label>
              <input
                id="project-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Customer Portal Redesign"
                className="mt-1.5 w-full rounded-md border border-[#4B3041] bg-[#170F15] px-3.5 py-2.5 font-landing-body text-[14px] text-[#FFF0F4] placeholder-[#C4AAB7]/60 focus:border-[#E85D87] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="client-name"
                  className="block font-landing-body text-[13px] font-medium text-[#E0C9D2]"
                >
                  Client Name <span className="text-[#C4AAB7] font-normal">(optional)</span>
                </label>
                <input
                  id="client-name"
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g., Northwind Retail"
                  className="mt-1.5 w-full rounded-md border border-[#4B3041] bg-[#170F15] px-3.5 py-2.5 font-landing-body text-[14px] text-[#FFF0F4] placeholder-[#C4AAB7]/60 focus:border-[#E85D87] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="project-category"
                  className="block font-landing-body text-[13px] font-medium text-[#E0C9D2]"
                >
                  Category <span className="text-[#C4AAB7] font-normal">(optional)</span>
                </label>
                <select
                  id="project-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#4B3041] bg-[#170F15] px-3.5 py-2.5 font-landing-body text-[14px] text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
                >
                  {PROJECT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Project Expectations */}
        <section className="space-y-4 rounded-xl border border-[#4B3041] bg-[#20131D] p-6">
          <div className="border-b border-[#4B3041] pb-3">
            <h2 className="font-display text-[18px] font-semibold text-[#FFF0F4]">
              Project Expectations
            </h2>
            <p className="font-landing-body text-[12px] text-[#C4AAB7]">
              Optional scope, budget, and timeline parameters.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="expected-deliverables"
                className="block font-landing-body text-[13px] font-medium text-[#E0C9D2]"
              >
                Expected Deliverables
              </label>
              <input
                id="expected-deliverables"
                type="text"
                value={expectedDeliverables}
                onChange={(e) => setExpectedDeliverables(e.target.value)}
                placeholder="e.g., Design system, responsive web app, API integration"
                className="mt-1.5 w-full rounded-md border border-[#4B3041] bg-[#170F15] px-3.5 py-2.5 font-landing-body text-[14px] text-[#FFF0F4] placeholder-[#C4AAB7]/60 focus:border-[#E85D87] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="budget-range"
                  className="block font-landing-body text-[13px] font-medium text-[#E0C9D2]"
                >
                  Budget Range
                </label>
                <select
                  id="budget-range"
                  value={budgetRange}
                  onChange={(e) => setBudgetRange(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#4B3041] bg-[#170F15] px-3.5 py-2.5 font-landing-body text-[14px] text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
                >
                  <option value="">Select budget range</option>
                  {BUDGET_RANGES.map((range) => (
                    <option key={range} value={range}>
                      {range}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="expected-timeline"
                  className="block font-landing-body text-[13px] font-medium text-[#E0C9D2]"
                >
                  Expected Timeline
                </label>
                <input
                  id="expected-timeline"
                  type="text"
                  value={expectedTimeline}
                  onChange={(e) => setExpectedTimeline(e.target.value)}
                  placeholder="e.g., 6 weeks"
                  className="mt-1.5 w-full rounded-md border border-[#4B3041] bg-[#170F15] px-3.5 py-2.5 font-landing-body text-[14px] text-[#FFF0F4] placeholder-[#C4AAB7]/60 focus:border-[#E85D87] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="project-description"
                className="block font-landing-body text-[13px] font-medium text-[#E0C9D2]"
              >
                Project Description
              </label>
              <textarea
                id="project-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief overview of goals, audience, or constraints..."
                className="mt-1.5 w-full rounded-md border border-[#4B3041] bg-[#170F15] px-3.5 py-2.5 font-landing-body text-[14px] text-[#FFF0F4] placeholder-[#C4AAB7]/60 focus:border-[#E85D87] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Section 3: Source Material */}
        <section className="space-y-5 rounded-xl border border-[#4B3041] bg-[#20131D] p-6">
          <div className="border-b border-[#4B3041] pb-3">
            <h2 className="font-display text-[18px] font-semibold text-[#FFF0F4]">
              Source Material
            </h2>
            <p className="font-landing-body text-[12px] text-[#C4AAB7]">
              Paste client discussions or upload a project document to seed requirement extraction.
            </p>
          </div>

          {/* A. Paste Client Notes */}
          <div>
            <label
              htmlFor="pasted-notes"
              className="block font-landing-body text-[13px] font-medium text-[#E0C9D2]"
            >
              Paste Client Notes or Conversations
            </label>
            <textarea
              id="pasted-notes"
              rows={5}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Paste Slack threads, meeting notes, email chains, or rough requirements..."
              className="mt-1.5 w-full rounded-md border border-[#4B3041] bg-[#170F15] px-3.5 py-2.5 font-landing-body text-[14px] text-[#FFF0F4] placeholder-[#C4AAB7]/60 focus:border-[#E85D87] focus:outline-none"
            />
          </div>

          {/* B. Upload a Document */}
          <div className="space-y-2">
            <span className="block font-landing-body text-[13px] font-medium text-[#E0C9D2]">
              Upload a Document
            </span>
            {file ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[#4B3041] bg-[#291923] px-4 py-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="h-4 w-4 shrink-0 text-[#E85D87]" />
                  <div className="min-w-0">
                    <p className="truncate font-landing-body text-[13px] font-medium text-[#FFF0F4]">
                      {file.name}
                    </p>
                    <p className="font-landing-body text-[11px] text-[#C4AAB7]">
                      {(file.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  aria-label="Remove selected file"
                  className="rounded p-1.5 text-[#C4AAB7] hover:bg-[#382131] hover:text-[#FFF0F4] transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label
                htmlFor="source-file-upload"
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#4B3041] bg-[#170F15] px-6 py-8 text-center hover:border-[#E85D87] hover:bg-[#291923] transition-colors"
              >
                <Upload className="h-5 w-5 text-[#E85D87]" />
                <span className="font-landing-body text-[13px] font-medium text-[#FFF0F4]">
                  Click to upload a source document
                </span>
                <span className="font-landing-body text-[12px] text-[#C4AAB7]">
                  Accepted: .txt, .md, .csv, .json, .pdf, .docx · Max 10 MB
                </span>
                <input
                  id="source-file-upload"
                  type="file"
                  accept={ALLOWED_EXT.join(',')}
                  onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                  className="sr-only"
                />
              </label>
            )}
          </div>
        </section>

        {/* Submission Area */}
        <div className="flex flex-col gap-4 border-t border-[#4B3041] pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-landing-body text-[12px] text-[#C4AAB7]">
            Source material is used to extract and structure evidence-backed requirements.
          </p>
          <div className="flex items-center gap-3 max-sm:w-full max-sm:flex-col-reverse">
            <Link
              to="/projects"
              className="inline-flex items-center justify-center rounded-md border border-[#4B3041] bg-[#20131D] px-4 py-2.5 font-landing-body text-[13px] font-medium text-[#E0C9D2] hover:bg-[#382131] hover:text-[#FFF0F4] transition-colors max-sm:w-full"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center rounded-md bg-[#E85D87] px-5 py-2.5 font-landing-body text-[13px] font-semibold text-[#170F15] hover:bg-[#FF7FA8] disabled:opacity-60 transition-colors max-sm:w-full"
            >
              {submitting ? 'Creating Project...' : 'Create Project'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
