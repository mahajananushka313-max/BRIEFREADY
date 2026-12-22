import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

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
  const [submitting, setSubmitting] = useState(false);

  const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();

  useEffect(() => {
    if (!clientId || !btnRef.current) return;

    let cancelled = false;
    function initGis() {
      if (cancelled || !btnRef.current || !window.google?.accounts?.id) return false;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          if (!response.credential) {
            onError('Google Sign-In was cancelled or returned no credential.');
            return;
          }
          setSubmitting(true);
          try {
            await googleLogin(response.credential);
            navigate('/dashboard');
          } catch (err) {
            onError(
              err instanceof Error ? err.message : 'Google authentication failed.'
            );
          } finally {
            setSubmitting(false);
          }
        },
      });
      btnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(btnRef.current, {
        theme: 'filled_black',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        width: 340,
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
  }, [clientId, googleLogin, navigate, onError]);

  if (!clientId) {
    return (
      <button
        type="button"
        disabled
        className="w-full rounded-lg border border-white/[0.09] bg-[#0D0E12] py-2.5 text-xs font-medium text-[#A4A2AF] opacity-60 cursor-not-allowed"
      >
        Continue with Google (Set VITE_GOOGLE_CLIENT_ID)
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <div
        ref={btnRef}
        className={`flex justify-center ${submitting ? 'pointer-events-none opacity-60' : ''}`}
      />
      {submitting && (
        <p className="text-center text-[11px] text-[#A78BFA]">Signing in with Google...</p>
      )}
    </div>
  );
}
