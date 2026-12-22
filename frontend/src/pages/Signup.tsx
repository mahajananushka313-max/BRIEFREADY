import { Sparkles } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GoogleSignInButton } from '../components/auth/GoogleSignInButton';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { useAuth } from '../context/AuthContext';

export function Signup() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [terms, setTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!terms) {
      setError('Please accept the terms to create an account.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await register(fullName, email, password, confirmPassword, terms);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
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
          <h1 className="font-display text-2xl font-bold tracking-tight">Create your account</h1>
          <p className="text-xs text-[#A4A2AF]">Start turning client conversations into clarity.</p>
        </div>

        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="signup-name" className="block text-xs font-medium text-slate-300">
              Full Name
            </label>
            <input
              id="signup-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/[0.09] bg-[#0D0E12] px-3 py-2 text-sm text-[#F4F1FA] focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="signup-email" className="block text-xs font-medium text-slate-300">
              Email
            </label>
            <input
              id="signup-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/[0.09] bg-[#0D0E12] px-3 py-2 text-sm text-[#F4F1FA] focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="signup-password" className="block text-xs font-medium text-slate-300">
              Password
            </label>
            <input
              id="signup-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/[0.09] bg-[#0D0E12] px-3 py-2 text-sm text-[#F4F1FA] focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="signup-confirm" className="block text-xs font-medium text-slate-300">
              Confirm Password
            </label>
            <input
              id="signup-confirm"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/[0.09] bg-[#0D0E12] px-3 py-2 text-sm text-[#F4F1FA] focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-[#A4A2AF] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={terms}
              onChange={(e) => setTerms(e.target.checked)}
              className="accent-[#8B5CF6]"
            />
            I accept the Terms of Service and Privacy Policy
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#8B5CF6] py-2.5 text-sm font-medium text-white hover:bg-[#A78BFA] hover:text-[#0D0E12] disabled:opacity-50 transition-colors"
          >
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-white/[0.09]" />
          <span className="mx-3 text-[11px] text-[#A4A2AF]">or</span>
          <div className="flex-grow border-t border-white/[0.09]" />
        </div>

        <GoogleSignInButton onError={setError} />

        <p className="text-center text-xs text-[#A4A2AF]">
          Already have an account?{' '}
          <Link to="/login" className="text-[#A78BFA] hover:underline">
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}
