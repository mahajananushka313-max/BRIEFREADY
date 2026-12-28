import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GoogleSignInButton } from '../components/auth/GoogleSignInButton';
import { BrandLogo } from '../components/common/BrandLogo';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { useAuth } from '../context/AuthContext';

export function Login() {
  const { login, startDemoSession } = useAuth();
  const [demoLoading, setDemoLoading] = useState(false);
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
    <div className="min-h-screen bg-[#170F15] text-[#FFF0F4] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-[#4B3041] bg-[#20131D] p-7 shadow-2xl">
        <div className="text-center space-y-2">
          <BrandLogo variant="full" size="md" to="/" />
          <h1 className="font-display text-2xl font-bold tracking-tight">Welcome back</h1>
          <p className="text-xs text-[#E0C9D2]">Sign in to access your personal workspace.</p>
        </div>

        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-[#E0C9D2]">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-sm text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-medium text-[#E0C9D2]">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-sm text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-2 text-[#E0C9D2] cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="accent-[#E85D87]"
              />
              Remember me
            </label>
            <Link to="/forgot-password" className="text-[#E85D87] hover:underline">
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#E85D87] py-2.5 text-sm font-medium text-[#FFF0F4] hover:bg-[#E85D87] hover:text-[#170F15] disabled:opacity-50 transition-colors"
          >
            {loading ? 'Signing in...' : 'Login'}
          </button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-[#4B3041]" />
          <span className="mx-3 text-[11px] text-[#E0C9D2]">or</span>
          <div className="flex-grow border-t border-[#4B3041]" />
        </div>

        <GoogleSignInButton onError={setError} />

        <button
          type="button"
          disabled={demoLoading}
          onClick={async () => {
            setDemoLoading(true);
            setError('');
            try {
              const pid = await startDemoSession();
              navigate(`/projects/${pid}`);
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Unable to start demo session.');
            } finally {
              setDemoLoading(false);
            }
          }}
          className="w-full rounded-xl border border-[#E85D87]/40 bg-[#291923] py-2.5 text-xs font-semibold text-[#FF7FA8] hover:bg-[#382131] disabled:opacity-50 transition"
        >
          {demoLoading ? 'Starting Demo...' : 'Explore Live Demo (No Sign-Up)'}
        </button>

        <p className="text-center text-xs text-[#E0C9D2]">
          Don’t have an account?{' '}
          <Link to="/signup" className="text-[#E85D87] hover:underline">
            Sign Up
          </Link>
        </p>
      </div>
    </div>
  );
}
