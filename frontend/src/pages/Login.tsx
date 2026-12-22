import { Sparkles } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GoogleSignInButton } from '../components/auth/GoogleSignInButton';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { useAuth } from '../context/AuthContext';

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await login(email, password, rememberMe);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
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
          <h1 className="font-display text-2xl font-bold tracking-tight">Welcome back</h1>
          <p className="text-xs text-[#A4A2AF]">Sign in to access your personal workspace.</p>
        </div>

        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-slate-300">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-white/[0.09] bg-[#0D0E12] px-3 py-2 text-sm text-[#F4F1FA] focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-medium text-slate-300">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-white/[0.09] bg-[#0D0E12] px-3 py-2 text-sm text-[#F4F1FA] focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-2 text-[#A4A2AF] cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="accent-[#8B5CF6]"
              />
              Remember me
            </label>
            <Link to="/forgot-password" className="text-[#A78BFA] hover:underline">
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#8B5CF6] py-2.5 text-sm font-medium text-white hover:bg-[#A78BFA] hover:text-[#0D0E12] disabled:opacity-50 transition-colors"
          >
            {loading ? 'Signing in...' : 'Login'}
          </button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-white/[0.09]" />
          <span className="mx-3 text-[11px] text-[#A4A2AF]">or</span>
          <div className="flex-grow border-t border-white/[0.09]" />
        </div>

        <GoogleSignInButton onError={setError} />

        <p className="text-center text-xs text-[#A4A2AF]">
          Don’t have an account?{' '}
          <Link to="/signup" className="text-[#A78BFA] hover:underline">
            Sign Up
          </Link>
        </p>
      </div>
    </div>
  );
}
