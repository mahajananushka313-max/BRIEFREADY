import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/common/BrandLogo';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { getHomeRouteForUser, useAuth } from '../context/AuthContext';

const CATEGORIES = [
  'Web Application',
  'Mobile App',
  'AI & Automation',
  'UI/UX Design',
  'E-Commerce',
  'SaaS Platform',
];

export function ClientOnboarding() {
  const { user, loading, completeOnboarding } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [companyName, setCompanyName] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [hiringNeeds, setHiringNeeds] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#170F15] text-[#E0C9D2] flex items-center justify-center text-sm">
        Loading...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.account_role !== 'client' || user.onboarding_completed) {
    return <Navigate to={getHomeRouteForUser(user)} replace />;
  }

  function toggleCategory(cat: string) {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await completeOnboarding({
        full_name: fullName.trim(),
        company_name: companyName.trim() || null,
        project_categories: selectedCategories,
        hiring_needs: hiringNeeds.trim() || null,
      });
      navigate('/client/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save client profile.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#170F15] text-[#FFF0F4] flex items-center justify-center px-4 py-12">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xl space-y-6 rounded-2xl border border-[#4B3041] bg-[#20131D] p-7 sm:p-9 shadow-2xl"
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <BrandLogo variant="compact" size="sm" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#FF7FA8]">
              Step 2 of 2 • Client Setup
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#FFF0F4]">
            Tell us about your projects
          </h1>
          <p className="text-xs text-[#E0C9D2]">
            This helps BriefReady tailor your scoping workspace. Optional fields can be skipped.
          </p>
        </div>

        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#FFF0F4] mb-1.5">
              Full Name <span className="text-[#FF7FA8]">*</span>
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              className="w-full rounded-xl border border-[#4B3041] bg-[#24151F] px-3.5 py-2.5 text-sm text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#FF7FA8] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#FFF0F4] mb-1.5">
              Company or Brand Name <span className="text-[#C4AAB7]">(Optional)</span>
            </label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. Acme Studio"
              className="w-full rounded-xl border border-[#4B3041] bg-[#24151F] px-3.5 py-2.5 text-sm text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#FF7FA8] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#FFF0F4] mb-2">
              Project Categories You Hire For <span className="text-[#C4AAB7]">(Optional)</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => {
                const active = selectedCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-[#FF7FA8] bg-[#382131] text-[#FF7FA8]'
                        : 'border-[#4B3041] bg-[#291923] text-[#E0C9D2] hover:bg-[#382131]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#FFF0F4] mb-1.5">
              Short Description of Hiring Needs <span className="text-[#C4AAB7]">(Optional)</span>
            </label>
            <textarea
              rows={3}
              value={hiringNeeds}
              onChange={(e) => setHiringNeeds(e.target.value)}
              placeholder="What kind of projects are you scoping?"
              className="w-full rounded-xl border border-[#4B3041] bg-[#24151F] px-3.5 py-2.5 text-sm text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#FF7FA8] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => navigate('/onboarding/role')}
            className="rounded-xl border border-[#4B3041] bg-[#291923] px-4 py-2 text-xs font-medium text-[#E0C9D2] hover:bg-[#382131]"
          >
            Back
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-[#E85D87] px-6 py-2.5 text-xs font-semibold text-[#20131D] hover:bg-[#FF7FA8] disabled:opacity-50 transition"
          >
            {submitting ? 'Saving...' : 'Complete Setup'}
          </button>
        </div>
      </form>
    </div>
  );
}
