import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getHomeRouteForUser, useAuth } from '../../context/AuthContext';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: Record<string, unknown>
          ) => void;
        };
      };
    };
  }
}

interface GoogleSignInButtonProps {
  onError: (message: string) => void;
}

export function GoogleSignInButton({ onError }: GoogleSignInButtonProps) {
  const { googleLogin } = useAuth();
  const navigate = useNavigate();
  const btnRef = useRef<HTMLDivElement | null>(null);
  const initializedRef = useRef(false);
  const submittingRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);

  const googleLoginRef = useRef(googleLogin);
  googleLoginRef.current = googleLogin;

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();

  useEffect(() => {
    if (!clientId || !btnRef.current || initializedRef.current) return;

    let cancelled = false;
    function initGis() {
      if (cancelled || !btnRef.current || !window.google?.accounts?.id || initializedRef.current) {
        return false;
      }
      initializedRef.current = true;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          if (submittingRef.current) return;
          if (!response.credential) {
            onErrorRef.current('Google Sign-In was cancelled or returned no credential.');
            return;
          }
          submittingRef.current = true;
          setSubmitting(true);
          const t0 = import.meta.env.DEV ? performance.now() : 0;
          try {
            const loggedInUser = await googleLoginRef.current(response.credential);
            if (import.meta.env.DEV) {
              console.info(
                `[AuthTiming] googleLogin API + state update: ${(performance.now() - t0).toFixed(1)}ms`
              );
            }
            navigate(getHomeRouteForUser(loggedInUser));
          } catch (err) {
            onErrorRef.current(
              err instanceof Error ? err.message : 'Google authentication failed.'
            );
          } finally {
            submittingRef.current = false;
            setSubmitting(false);
          }
        },
      });
      btnRef.current.innerHTML = '';
      const availableWidth = btnRef.current.parentElement?.clientWidth || 320;
      window.google.accounts.id.renderButton(btnRef.current, {
        theme: 'filled_black',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        width: Math.min(340, Math.max(240, availableWidth - 8)),
      });
      return true;
    }

    if (!initGis()) {
      const interval = setInterval(() => {
        if (initGis()) clearInterval(interval);
      }, 200);
      return () => {
        cancelled = true;
        clearInterval(interval);
      };
    }

    return () => {
      cancelled = true;
    };
  }, [clientId, navigate]);

  if (!clientId) {
    return (
      <button
        type="button"
        disabled
        title="VITE_GOOGLE_CLIENT_ID is not configured"
        className="w-full rounded-lg border border-[#4B3041] bg-[#170F15] py-2.5 text-xs font-medium text-[#C4AAB7] cursor-not-allowed"
      >
        Google Sign-In unavailable (client ID not set)
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <div
        ref={btnRef}
        className={`w-full max-w-full overflow-hidden flex justify-center transition-opacity ${
          submitting ? 'pointer-events-none opacity-60' : ''
        }`}
      />
      {submitting && (
        <p className="text-center text-xs text-[#E0C9D2]">
          Signing you in with Google...
        </p>
      )}
    </div>
  );
}
