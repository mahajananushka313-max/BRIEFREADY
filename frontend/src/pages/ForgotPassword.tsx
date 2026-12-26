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
    <div className="min-h-screen bg-[#170F15] text-[#FFF0F4] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-[#4B3041] bg-[#20131D] p-7 shadow-2xl">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2 text-[#E85D87]">
            <Sparkles className="h-5 w-5" />
            <span className="font-display text-lg font-bold text-[#FFF0F4]">BriefReady</span>
          </Link>
          <h1 className="font-display text-2xl font-bold tracking-tight">Reset your password</h1>
          <p className="text-xs text-[#E0C9D2]">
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
              <label htmlFor="reset-email" className="block text-xs font-medium text-[#E0C9D2]">
                Email
              </label>
              <input
                id="reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-sm text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-[#E85D87] py-2.5 text-sm font-medium text-[#FFF0F4] hover:bg-[#E85D87] hover:text-[#170F15]"
            >
              Send Reset Link
            </button>
          </form>
        )}

        <p className="text-center text-xs text-[#E0C9D2]">
          <Link to="/login" className="text-[#E85D87] hover:underline">
            Back to Login
          </Link>
        </p>
      </div>
    </div>
  );
}
