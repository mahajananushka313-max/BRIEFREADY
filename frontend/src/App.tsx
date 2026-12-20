import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './components/common/Toast';
import { AuthProvider } from './context/AuthContext';
import { AppLayout } from './layouts/AppLayout';
import { Analysis } from './pages/Analysis';
import { BriefEditor } from './pages/BriefEditor';
import { BriefLibrary } from './pages/BriefLibrary';
import { Dashboard } from './pages/Dashboard';
import { GlobalClarifications } from './pages/GlobalClarifications';
import { GlobalDeliverables } from './pages/GlobalDeliverables';
import { GlobalRequirements } from './pages/GlobalRequirements';
import { LandingPage } from './pages/LandingPage';
import { NewProject } from './pages/NewProject';
import { NotFound } from './pages/NotFound';
import { ProjectDetails } from './pages/ProjectDetails';
import { Projects } from './pages/Projects';
import { Settings } from './pages/Settings';

function AppShell({ children }: { children: React.ReactNode }) {
  return <AppLayout>{children}</AppLayout>;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<AppShell><Dashboard /></AppShell>} />
          <Route path="/projects" element={<AppShell><Projects /></AppShell>} />
          <Route path="/projects/new" element={<AppShell><NewProject /></AppShell>} />
          <Route path="/projects/:projectId" element={<AppShell><ProjectDetails /></AppShell>} />
          <Route path="/projects/:projectId/analysis" element={<AppShell><Analysis /></AppShell>} />
          <Route path="/projects/:projectId/brief" element={<AppShell><BriefEditor /></AppShell>} />
          <Route path="/requirements" element={<AppShell><GlobalRequirements /></AppShell>} />
          <Route path="/clarifications" element={<AppShell><GlobalClarifications /></AppShell>} />
          <Route path="/deliverables" element={<AppShell><GlobalDeliverables /></AppShell>} />
          <Route path="/briefs" element={<AppShell><BriefLibrary /></AppShell>} />
          <Route path="/settings" element={<AppShell><Settings /></AppShell>} />
          <Route path="*" element={<AppShell><NotFound /></AppShell>} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
    </AuthProvider>
  );
}
