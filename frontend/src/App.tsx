import { lazy, type ReactNode, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ToastProvider } from './components/common/Toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppLayout } from './layouts/AppLayout';
import { LandingPage } from './pages/LandingPage';

const AcceptInvitation = lazy(() =>
  import('./pages/AcceptInvitation').then((m) => ({ default: m.AcceptInvitation }))
);
const Analysis = lazy(() =>
  import('./pages/Analysis').then((m) => ({ default: m.Analysis }))
);
const BriefEditor = lazy(() =>
  import('./pages/BriefEditor').then((m) => ({ default: m.BriefEditor }))
);
const BriefLibrary = lazy(() =>
  import('./pages/BriefLibrary').then((m) => ({ default: m.BriefLibrary }))
);
const ClientPortal = lazy(() =>
  import('./pages/ClientPortal').then((m) => ({ default: m.ClientPortal }))
);
const PublishedVoiceNote = lazy(() =>
  import('./pages/PublishedVoiceNote').then((m) => ({ default: m.PublishedVoiceNote }))
);
const Dashboard = lazy(() =>
  import('./pages/Dashboard').then((m) => ({ default: m.Dashboard }))
);
const ForgotPassword = lazy(() =>
  import('./pages/ForgotPassword').then((m) => ({ default: m.ForgotPassword }))
);
const GlobalClarifications = lazy(() =>
  import('./pages/GlobalClarifications').then((m) => ({ default: m.GlobalClarifications }))
);
const GlobalDeliverables = lazy(() =>
  import('./pages/GlobalDeliverables').then((m) => ({ default: m.GlobalDeliverables }))
);
const GlobalRequirements = lazy(() =>
  import('./pages/GlobalRequirements').then((m) => ({ default: m.GlobalRequirements }))
);
const Login = lazy(() =>
  import('./pages/Login').then((m) => ({ default: m.Login }))
);
const NewProject = lazy(() =>
  import('./pages/NewProject').then((m) => ({ default: m.NewProject }))
);
const NotFound = lazy(() =>
  import('./pages/NotFound').then((m) => ({ default: m.NotFound }))
);
const Profile = lazy(() =>
  import('./pages/Profile').then((m) => ({ default: m.Profile }))
);
const ProjectDetails = lazy(() =>
  import('./pages/ProjectDetails').then((m) => ({ default: m.ProjectDetails }))
);
const Projects = lazy(() =>
  import('./pages/Projects').then((m) => ({ default: m.Projects }))
);
const ClientDashboard = lazy(() =>
  import('./pages/ClientDashboard').then((m) => ({ default: m.ClientDashboard }))
);
const ClientOnboarding = lazy(() =>
  import('./pages/ClientOnboarding').then((m) => ({ default: m.ClientOnboarding }))
);
const FreelancerDirectory = lazy(() =>
  import('./pages/FreelancerDirectory').then((m) => ({ default: m.FreelancerDirectory }))
);
const FreelancerOnboarding = lazy(() =>
  import('./pages/FreelancerOnboarding').then((m) => ({ default: m.FreelancerOnboarding }))
);
const ResetPassword = lazy(() =>
  import('./pages/ResetPassword').then((m) => ({ default: m.ResetPassword }))
);
const RoleSelection = lazy(() =>
  import('./pages/RoleSelection').then((m) => ({ default: m.RoleSelection }))
);
const Settings = lazy(() =>
  import('./pages/Settings').then((m) => ({ default: m.Settings }))
);
const Signup = lazy(() =>
  import('./pages/Signup').then((m) => ({ default: m.Signup }))
);

function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-screen bg-[#170F15] flex items-center justify-center font-landing-body text-xs text-[#E0C9D2]"
    >
      Loading...
    </div>
  );
}

function AppShell({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#170F15] flex items-center justify-center text-xs text-[#E0C9D2]">
        Loading workspace...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (!user.account_role) {
    return <Navigate to="/onboarding/role" replace />;
  }
  if (!user.onboarding_completed) {
    return (
      <Navigate
        to={user.account_role === 'client' ? '/client/onboarding' : '/freelancer/onboarding'}
        replace
      />
    );
  }
  if (user.account_role === 'client' && location.pathname === '/dashboard') {
    return <Navigate to="/client/dashboard" replace />;
  }
  return <AppLayout>{children}</AppLayout>;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/invitations/accept" element={<AcceptInvitation />} />
              <Route path="/onboarding/role" element={<RoleSelection />} />
              <Route path="/client/onboarding" element={<ClientOnboarding />} />
              <Route path="/freelancer/onboarding" element={<FreelancerOnboarding />} />
              <Route path="/client/:token" element={<ClientPortal />} />
              <Route path="/voice-notes/shared/:token" element={<PublishedVoiceNote />} />
              <Route path="/dashboard" element={<AppShell><Dashboard /></AppShell>} />
              <Route path="/client/dashboard" element={<AppShell><ClientDashboard /></AppShell>} />
              <Route path="/directory" element={<AppShell><FreelancerDirectory /></AppShell>} />
              <Route path="/projects" element={<AppShell><Projects /></AppShell>} />
              <Route path="/projects/new" element={<AppShell><NewProject /></AppShell>} />
              <Route path="/projects/:projectId" element={<AppShell><ProjectDetails /></AppShell>} />
              <Route path="/projects/:projectId/analysis" element={<AppShell><Analysis /></AppShell>} />
              <Route path="/projects/:projectId/brief" element={<AppShell><BriefEditor /></AppShell>} />
              <Route path="/requirements" element={<AppShell><GlobalRequirements /></AppShell>} />
              <Route path="/clarifications" element={<AppShell><GlobalClarifications /></AppShell>} />
              <Route path="/deliverables" element={<AppShell><GlobalDeliverables /></AppShell>} />
              <Route path="/briefs" element={<AppShell><BriefLibrary /></AppShell>} />
              <Route path="/profile" element={<AppShell><Profile /></AppShell>} />
              <Route path="/settings" element={<AppShell><Settings /></AppShell>} />
              <Route path="*" element={<AppShell><NotFound /></AppShell>} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
