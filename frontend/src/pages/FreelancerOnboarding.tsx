import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/common/BrandLogo';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { getHomeRouteForUser, useAuth } from '../context/AuthContext';

const EXPERIENCE_LEVELS = ['Beginner', 'Intermediate', 'Experienced'] as const;

export function FreelancerOnboarding() {
  const { user, loading, completeOnboarding } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [professionalTitle, setProfessionalTitle] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [experienceLevel, setExperienceLevel] =
    useState<(typeof EXPERIENCE_LEVELS)[number]>('Intermediate');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [bio, setBio] = useState('');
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
  if (user.account_role !== 'freelancer' || user.onboarding_completed) {
    return <Navigate to={getHomeRouteForUser(user)} replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!fullName.trim() || !professionalTitle.trim()) {
      setError('Full name and professional title are required.');
      return;
    }
    const trimmedUrl = portfolioUrl.trim();
    if (trimmedUrl && !/^https?:\/\/.+/i.test(trimmedUrl)) {
      setError('Portfolio URL must start with http:// or https://');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await completeOnboarding({
        full_name: fullName.trim(),
        professional_title: professionalTitle.trim(),
        skills: skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        experience_level: experienceLevel,
        portfolio_url: trimmedUrl || null,
        bio: bio.trim() || null,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save freelancer profile.');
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
              Step 2 of 2 • Freelancer Setup
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#FFF0F4]">
            Set up your freelancer profile
          </h1>
          <p className="text-xs text-[#E0C9D2]">
            Share your expertise so BriefReady can tailor your project workspace.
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
              Professional Title <span className="text-[#FF7FA8]">*</span>
            </label>
            <input
              type="text"
              required
              value={professionalTitle}
              onChange={(e) => setProfessionalTitle(e.target.value)}
              placeholder="e.g. Full-Stack Product Engineer"
              className="w-full rounded-xl border border-[#4B3041] bg-[#24151F] px-3.5 py-2.5 text-sm text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#FF7FA8] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#FFF0F4] mb-1.5">
              Skills & Specializations <span className="text-[#C4AAB7]">(Comma-separated)</span>
            </label>
            <input
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="React, FastAPI, PostgreSQL, Product Scoping"
              className="w-full rounded-xl border border-[#4B3041] bg-[#24151F] px-3.5 py-2.5 text-sm text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#FF7FA8] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#FFF0F4] mb-2">
              Experience Level
            </label>
            <div className="grid grid-cols-3 gap-2">
              {EXPERIENCE_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setExperienceLevel(lvl)}
                  className={`rounded-xl border py-2 text-xs font-medium transition ${
                    experienceLevel === lvl
                      ? 'border-[#FF7FA8] bg-[#382131] text-[#FF7FA8]'
                      : 'border-[#4B3041] bg-[#291923] text-[#E0C9D2] hover:bg-[#382131]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#FFF0F4] mb-1.5">
              Portfolio URL <span className="text-[#C4AAB7]">(Optional)</span>
            </label>
            <input
              type="url"
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
              placeholder="https://yourportfolio.com"
              className="w-full rounded-xl border border-[#4B3041] bg-[#24151F] px-3.5 py-2.5 text-sm text-[#FFF0F4] placeholder-[#AD91A0] focus:border-[#FF7FA8] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#FFF0F4] mb-1.5">
              Professional Bio <span className="text-[#C4AAB7]">(Optional)</span>
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Briefly describe your background and how you work with clients..."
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
