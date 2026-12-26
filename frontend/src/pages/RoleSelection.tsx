import { Briefcase, Check, Laptop } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/common/BrandLogo';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { getHomeRouteForUser, useAuth } from '../context/AuthContext';

export function RoleSelection() {
  const { user, loading, selectAccountRole } = useAuth();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<'client' | 'freelancer' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#170F15] text-[#E0C9D2] flex items-center justify-center text-sm">
        Loading your workspace...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.account_role) {
    return <Navigate to={getHomeRouteForUser(user)} replace />;
  }

  async function handleContinue() {
    if (!selected || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const updated = await selectAccountRole(selected);
      navigate(getHomeRouteForUser(updated), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save your role.');
    } finally {
      setSubmitting(false);
    }
  }

  const options: Array<{
    id: 'client' | 'freelancer';
    title: string;
    description: string;
    icon: typeof Briefcase;
  }> = [
    {
      id: 'client',
      title: 'CLIENT',
      description:
        'I have a project and want to find the right freelancer, define the scope and manage the work.',
      icon: Briefcase,
    },
    {
      id: 'freelancer',
      title: 'FREELANCER',
      description:
        'I work on projects and want to understand requirements, collaborate with clients and deliver confidently.',
      icon: Laptop,
    },
  ];

  return (
    <div className="min-h-screen bg-[#170F15] text-[#FFF0F4] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-2xl space-y-7 rounded-2xl border border-[#4B3041] bg-[#20131D] p-7 sm:p-9 shadow-2xl">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <BrandLogo variant="full" size="md" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#FFF0F4] pt-2">
            How will you use BriefReady?
          </h1>
          <p className="text-sm text-[#E0C9D2]">
            Let&apos;s set up your workspace around the way you work.
          </p>
        </div>

        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {options.map((opt) => {
            const Icon = opt.icon;
            const isSelected = selected === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelected(opt.id)}
                aria-pressed={isSelected}
                className={`relative text-left rounded-2xl border p-5 transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7FA8] ${
                  isSelected
                    ? 'border-[#FF7FA8] bg-[#382131] shadow-[0_0_0_1px_rgba(255,127,168,0.35)]'
                    : 'border-[#4B3041] bg-[#291923] hover:border-[#FF7FA8]/50 hover:bg-[#382131]/70'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div
                    className={`rounded-xl p-2.5 border ${
                      isSelected
                        ? 'border-[#FF7FA8]/40 bg-[#FF7FA8]/15 text-[#FF7FA8]'
                        : 'border-[#4B3041] bg-[#20131D] text-[#E0C9D2]'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span
                    className={`h-5 w-5 rounded-full border flex items-center justify-center transition ${
                      isSelected
                        ? 'border-[#FF7FA8] bg-[#FF7FA8] text-[#20131D]'
                        : 'border-[#4B3041] bg-[#170F15]'
                    }`}
                  >
                    {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                </div>
                <div className="font-display text-sm font-bold tracking-wide text-[#FFF0F4]">
                  {opt.title}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#E0C9D2]">
                  {opt.description}
                </p>
              </button>
            );
          })}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={!selected || submitting}
            onClick={handleContinue}
            className="w-full sm:w-auto rounded-xl bg-[#E85D87] px-6 py-2.5 text-xs font-semibold text-[#20131D] hover:bg-[#FF7FA8] disabled:opacity-45 disabled:cursor-not-allowed transition"
          >
            {submitting ? 'Setting up workspace...' : 'Continue'}
          </button>
        </div>
      </div>
    </div>
  );
}
