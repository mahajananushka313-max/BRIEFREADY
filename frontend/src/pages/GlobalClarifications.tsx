import { ArrowLeft, HelpCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { SkeletonRows } from '../components/common/Skeleton';
import { StatusBadge } from '../components/common/StatusBadge';
import { useToast } from '../components/common/Toast';
import { projectService } from '../services/projectService';
import { clarificationService } from '../services/workspaceService';
import type { Clarification, Project } from '../types';

export function GlobalClarifications() {
  const [searchParams] = useSearchParams();
  const projectIdFilter = searchParams.get('projectId');
  const { showToast } = useToast();
  const [items, setItems] = useState<Array<Clarification & { projectName: string }>>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const projects: Project[] = await projectService.list();
        const targetProjects = projectIdFilter
          ? projects.filter((p) => p.id === projectIdFilter)
          : projects;
        const nested = await Promise.all(
          targetProjects.map(async (p) => {
            const clars = await clarificationService.list(p.id).catch(() => []);
            return clars.map((c) => ({ ...c, projectName: p.name }));
          })
        );
        setItems(nested.flat());
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load clarifications.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleAnswer(id: string) {
    const text = (answers[id] || '').trim();
    if (!text) return;
    try {
      const updated = await clarificationService.answer(id, text, 'resolved');
      setItems((prev) => prev.map((c) => (c.id === id ? { ...c, ...updated } : c)));
      showToast('Clarification answer saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save answer.', 'error');
    }
  }

  return (
    <div className="space-y-5">
      {projectIdFilter && (
        <Link
          to={`/projects/${projectIdFilter}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FF7FA8] hover:text-[#FFF0F4]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Project Workspace
        </Link>
      )}
      <div>
        <h1 className="text-xl font-semibold text-[#FFF0F4]">Clarification Centre</h1>
        <p className="text-xs text-[#E0C9D2]">Resolve open stakeholder questions across all projects.</p>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <SkeletonRows />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<HelpCircle className="h-5 w-5" />}
          title="No clarification questions"
          description="Questions appear here when analysis detects ambiguities or missing information."
        />
      ) : (
        <div className="space-y-3">
          {items.map((c) => (
            <div key={c.id} className="rounded-xl border border-[#4B3041]/80 bg-[#291923] p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Link
                    to={`/projects/${c.project_id}/analysis?tab=clarifications`}
                    className="text-[11px] font-medium text-[#FF7FA8] hover:underline"
                  >
                    {c.projectName}
                  </Link>
                  <p className="mt-0.5 text-sm font-medium text-[#FFF0F4]">{c.question}</p>
                </div>
                <StatusBadge status={c.status} />
              </div>
              {c.answer ? (
                <p className="rounded-lg bg-[#170F15] px-3 py-2 text-xs text-emerald-300">
                  Answer: {c.answer}
                </p>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={answers[c.id] || ''}
                    onChange={(e) => setAnswers((p) => ({ ...p, [c.id]: e.target.value }))}
                    placeholder="Enter stakeholder answer..."
                    className="flex-1 rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-1.5 text-xs text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleAnswer(c.id)}
                    className="rounded-lg bg-[#E85D87] px-3 py-1.5 text-xs font-medium text-[#FFF0F4] hover:bg-[#FF7FA8]"
                  >
                    Save Answer
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
