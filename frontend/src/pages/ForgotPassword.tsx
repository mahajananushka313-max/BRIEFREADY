import { Sparkles } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { apiRequest } from '../services/api';

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    }
  }

  return (
    <div className="min-h-screen bg-[#0D0E12] text-[#F4F1FA] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-white/[0.09] bg-[#13151C] p-7 shadow-2xl">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2 text-[#A78BFA]">
            <Sparkles className="h-5 w-5" />
            <span className="font-display text-lg font-bold text-[#F4F1FA]">BriefReady</span>
          </Link>
          <h1 className="font-display text-2xl font-bold tracking-tight">Reset your password</h1>
          <p className="text-xs text-[#A4A2AF]">
            Enter your account email to request a password reset link.
          </p>
        </div>

        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        {sent ? (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200">
            If an account exists for {email}, a password reset link has been prepared.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="reset-email" className="block text-xs font-medium text-slate-300">
                Email
              </label>
              <input
                id="reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-white/[0.09] bg-[#0D0E12] px-3 py-2 text-sm text-[#F4F1FA] focus:border-[#8B5CF6] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-[#8B5CF6] py-2.5 text-sm font-medium text-white hover:bg-[#A78BFA] hover:text-[#0D0E12]"
            >
              Send Reset Link
            </button>
          </form>
        )}

        <p className="text-center text-xs text-[#A4A2AF]">
          <Link to="/login" className="text-[#A78BFA] hover:underline">
            Back to Login
          </Link>
        </p>
      </div>
    </div>
  );
}
