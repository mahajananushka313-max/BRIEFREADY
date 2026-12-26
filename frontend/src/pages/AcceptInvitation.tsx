import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BrandLogo } from '../components/common/BrandLogo';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

interface PreviewData {
  project_name: string;
  inviter_name: string;
  role: string;
  status: string;
  expires_at?: string | null;
}

export function AcceptInvitation() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError('Missing invitation token.');
      setLoading(false);
      return;
    }
    sessionStorage.setItem('briefready_pending_invite_token', token);
    apiRequest<PreviewData>(`/collaboration/invitations/preview?token=${encodeURIComponent(token)}`)
      .then(setPreview)
      .catch((err) => setError(err instanceof Error ? err.message : 'Invalid or expired invitation.'))
      .finally(() => setLoading(false));
  }, [token]);

  async function handleAccept() {
    if (!token || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<{ project_id: string }>('/collaboration/invitations/accept-by-token', {
        method: 'POST',
        body: JSON.stringify({ token }),
      });
      sessionStorage.removeItem('briefready_pending_invite_token');
      navigate(`/projects/${res.project_id}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to accept invitation.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#170F15] text-[#FFF0F4] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-[#4B3041] bg-[#20131D] p-7 shadow-2xl">
        <div className="text-center space-y-2">
          <BrandLogo variant="full" size="md" to="/" />
          <h1 className="font-display text-2xl font-bold tracking-tight pt-2">
            Project Invitation
          </h1>
        </div>

        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

        {loading || authLoading ? (
          <p className="text-center text-xs text-[#E0C9D2]">Loading invitation...</p>
        ) : preview ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#4B3041] bg-[#291923] p-4 space-y-1.5 text-xs">
              <div className="text-[#C4AAB7]">Project</div>
              <div className="font-display text-base font-semibold text-[#FFF0F4]">
                {preview.project_name}
              </div>
              <div className="text-[#E0C9D2]">
                Invited by <span className="font-medium text-[#FFF0F4]">{preview.inviter_name}</span>{' '}
                as <span className="capitalize text-[#FF7FA8]">{preview.role}</span>
              </div>
            </div>

            {preview.status !== 'pending' && (
              <div className="rounded-xl border border-[#FFC16E]/40 bg-[#FFC16E]/12 px-4 py-3 text-xs text-[#FFC16E]">
                This invitation is <span className="font-semibold capitalize">{preview.status}</span> and can no longer be accepted.
              </div>
            )}

            {!user ? (
              <div className="space-y-2 text-center">
                <p className="text-xs text-[#E0C9D2]">
                  Sign in or create an account with your invited email to accept.
                </p>
                <div className="flex gap-2 justify-center pt-1">
                  <Link
                    to="/login"
                    className="rounded-xl bg-[#E85D87] px-4 py-2 text-xs font-semibold text-[#20131D] hover:bg-[#FF7FA8]"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/signup"
                    className="rounded-xl border border-[#4B3041] bg-[#291923] px-4 py-2 text-xs font-medium text-[#FFF0F4] hover:bg-[#382131]"
                  >
                    Create Account
                  </Link>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={submitting || preview.status !== 'pending'}
                onClick={handleAccept}
                className="w-full rounded-xl bg-[#E85D87] py-2.5 text-xs font-semibold text-[#20131D] hover:bg-[#FF7FA8] disabled:opacity-50 transition"
              >
                {submitting ? 'Accepting...' : 'Accept & Open Project'}
              </button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
