import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { apiRequest, setAuthToken } from '../services/api';

export interface AuthUser {
  id: string;
  full_name: string;
  email: string;
  role: 'ADMIN' | 'USER';
  account_role?: 'client' | 'freelancer' | null;
  onboarding_completed?: boolean;
  profile_metadata?: Record<string, unknown> | null;
  avatar_url?: string | null;
  email_verified?: boolean;
  created_at?: string;
}

interface AuthResponse {
  access_token: string;
  token_type: string;
  user: AuthUser;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isDemoSession: boolean;
  startDemoSession: () => Promise<string>;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<AuthUser>;
  register: (
    fullName: string,
    email: string,
    password: string,
    confirmPassword: string,
    termsAccepted: boolean
  ) => Promise<AuthUser>;
  googleLogin: (idToken: string) => Promise<AuthUser>;
  selectAccountRole: (accountRole: 'client' | 'freelancer') => Promise<AuthUser>;
  completeOnboarding: (payload: Record<string, unknown>) => Promise<AuthUser>;
  logout: () => Promise<void>;
  updateUser: (user: AuthUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const TOKEN_KEY = 'briefready_token';

function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener('briefready:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('briefready:unauthorized', handleUnauthorized);
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    setAuthToken(token);
    apiRequest<AuthUser>('/auth/me')
      .then(setUser)
      .catch(() => {
        setAuthToken(null);
        localStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(TOKEN_KEY);
      })
      .finally(() => setLoading(false));
  }, []);

  function persistToken(token: string, rememberMe: boolean) {
    setAuthToken(token);
    if (rememberMe) {
      localStorage.setItem(TOKEN_KEY, token);
      sessionStorage.removeItem(TOKEN_KEY);
    } else {
      sessionStorage.setItem(TOKEN_KEY, token);
      localStorage.removeItem(TOKEN_KEY);
    }
  }

  async function login(email: string, password: string, rememberMe = false) {
    const res = await apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, remember_me: rememberMe }),
    });
    persistToken(res.access_token, rememberMe);
    setUser(res.user);
    return res.user;
  }

  async function register(
    fullName: string,
    email: string,
    password: string,
    confirmPassword: string,
    termsAccepted: boolean
  ) {
    const res = await apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        full_name: fullName,
        email,
        password,
        confirm_password: confirmPassword,
        terms_accepted: termsAccepted,
      }),
    });
    persistToken(res.access_token, false);
    setUser(res.user);
    return res.user;
  }

  async function googleLogin(idToken: string) {
    const res = await apiRequest<AuthResponse>('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ id_token: idToken }),
    });
    persistToken(res.access_token, true);
    setUser(res.user);
    return res.user;
  }

  async function selectAccountRole(accountRole: 'client' | 'freelancer') {
    const updated = await apiRequest<AuthUser>('/auth/select-role', {
      method: 'POST',
      body: JSON.stringify({ account_role: accountRole }),
    });
    setUser(updated);
    return updated;
  }

  async function completeOnboarding(payload: Record<string, unknown>) {
    const updated = await apiRequest<AuthUser>('/auth/complete-onboarding', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setUser(updated);
    return updated;
  }

  async function startDemoSession(): Promise<string> {
    const res = await apiRequest<AuthResponse & { demo_project_id: string }>('/auth/demo-session', {
      method: 'POST',
    });
    setAuthToken(res.access_token);
    localStorage.setItem(TOKEN_KEY, res.access_token);
    localStorage.setItem('briefready_demo_mode', 'true');
    setUser(res.user);
    return res.demo_project_id;
  }

  async function logout() {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore network errors on logout
    }
    setAuthToken(null);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem('briefready_demo_mode');
    sessionStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }

  const isDemoSession =
    (typeof window !== 'undefined' && localStorage.getItem('briefready_demo_mode') === 'true') ||
    Boolean(user?.email?.endsWith('@demo.briefready.local'));

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isDemoSession,
        startDemoSession,
        login,
        register,
        googleLogin,
        selectAccountRole,
        completeOnboarding,
        logout,
        updateUser: setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function getHomeRouteForUser(user: AuthUser | null): string {
  if (!user) return '/login';
  if (!user.account_role) return '/onboarding/role';
  if (!user.onboarding_completed) {
    return user.account_role === 'client' ? '/client/onboarding' : '/freelancer/onboarding';
  }
  const pendingInvite =
    typeof window !== 'undefined'
      ? sessionStorage.getItem('briefready_pending_invite_token')
      : null;
  if (pendingInvite) {
    return `/invitations/accept?token=${encodeURIComponent(pendingInvite)}`;
  }
  return user.account_role === 'client' ? '/client/dashboard' : '/dashboard';
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
