import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GoogleSignInButton } from '../components/auth/GoogleSignInButton';
import { BrandLogo } from '../components/common/BrandLogo';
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
    <div className="min-h-screen bg-[#170F15] text-[#FFF0F4] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-[#4B3041] bg-[#20131D] p-7 shadow-2xl">
        <div className="text-center space-y-2">
          <BrandLogo variant="full" size="md" to="/" />
          <h1 className="font-display text-2xl font-bold tracking-tight">Create your account</h1>
          <p className="text-xs text-[#E0C9D2]">Start turning client conversations into clarity.</p>
        </div>

        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="signup-name" className="block text-xs font-medium text-[#E0C9D2]">
              Full Name
            </label>
            <input
              id="signup-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-sm text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="signup-email" className="block text-xs font-medium text-[#E0C9D2]">
              Email
            </label>
            <input
              id="signup-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-sm text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="signup-password" className="block text-xs font-medium text-[#E0C9D2]">
              Password
            </label>
            <input
              id="signup-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-sm text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="signup-confirm" className="block text-xs font-medium text-[#E0C9D2]">
              Confirm Password
            </label>
            <input
              id="signup-confirm"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#4B3041] bg-[#170F15] px-3 py-2 text-sm text-[#FFF0F4] focus:border-[#E85D87] focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-[#E0C9D2] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={terms}
              onChange={(e) => setTerms(e.target.checked)}
              className="accent-[#E85D87]"
            />
            I accept the Terms of Service and Privacy Policy
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#E85D87] py-2.5 text-sm font-medium text-[#FFF0F4] hover:bg-[#E85D87] hover:text-[#170F15] disabled:opacity-50 transition-colors"
          >
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-[#4B3041]" />
          <span className="mx-3 text-[11px] text-[#E0C9D2]">or</span>
          <div className="flex-grow border-t border-[#4B3041]" />
        </div>

        <GoogleSignInButton onError={setError} />

        <p className="text-center text-xs text-[#E0C9D2]">
          Already have an account?{' '}
          <Link to="/login" className="text-[#E85D87] hover:underline">
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}
