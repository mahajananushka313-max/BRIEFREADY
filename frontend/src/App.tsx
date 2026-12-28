import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ToastProvider } from './components/common/Toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppLayout } from './layouts/AppLayout';
import { AcceptInvitation } from './pages/AcceptInvitation';
import { Analysis } from './pages/Analysis';
import { BriefEditor } from './pages/BriefEditor';
import { BriefLibrary } from './pages/BriefLibrary';
import { ClientPortal } from './pages/ClientPortal';
import { PublishedVoiceNote } from './pages/PublishedVoiceNote';
import { Dashboard } from './pages/Dashboard';
import { ForgotPassword } from './pages/ForgotPassword';
import { GlobalClarifications } from './pages/GlobalClarifications';
import { GlobalDeliverables } from './pages/GlobalDeliverables';
import { GlobalRequirements } from './pages/GlobalRequirements';
import { LandingPage } from './pages/LandingPage';
import { Login } from './pages/Login';
import { NewProject } from './pages/NewProject';
import { NotFound } from './pages/NotFound';
import { Profile } from './pages/Profile';
import { ProjectDetails } from './pages/ProjectDetails';
import { Projects } from './pages/Projects';
import { ClientDashboard } from './pages/ClientDashboard';
import { ClientOnboarding } from './pages/ClientOnboarding';
import { FreelancerDirectory } from './pages/FreelancerDirectory';
import { FreelancerOnboarding } from './pages/FreelancerOnboarding';
import { ResetPassword } from './pages/ResetPassword';
import { RoleSelection } from './pages/RoleSelection';
import { Settings } from './pages/Settings';
import { Signup } from './pages/Signup';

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
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
