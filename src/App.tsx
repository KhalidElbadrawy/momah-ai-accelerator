import { AuthoringPage } from './pages/Authoring.tsx';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout.tsx';
import { Icon } from './components/Icon.tsx';
import { AppProvider } from './state.tsx';
import { Home } from './pages/Home.tsx';
import { Dashboard } from './pages/Dashboard.tsx';
import { Solutions } from './pages/Solutions.tsx';
import { NewInitiative } from './pages/Initiatives.tsx';
import { InitiativeOpen, InitiativeOverview, StepPage } from './pages/Initiative.tsx';
import { JourneyBuilderPage, JourneysPage } from './pages/Journeys.tsx';
import { PreviewPage } from './pages/Preview.tsx';
import { ManifestPage } from './pages/Manifest.tsx';
import { DapPage } from './pages/Dap.tsx';
import { ReviewPage } from './pages/Review.tsx';
import { DocumentPage, HandoffPage, PackagesPage } from './pages/Handoff.tsx';
import { SettingsPage } from './pages/Settings.tsx';
import { DemoPage } from './pages/Demo.tsx';
import { PresenterNotes } from './pages/PresenterNotes.tsx';
import { FoundationsPage, ToFoundations } from './pages/Foundations.tsx';

function NotFound() {
  return (
    <div className="wrap page">
      <div className="state" role="alert">
        <Icon name="search" />
        <h1 className="heading-sm">This page does not exist</h1>
        <p>The address may be mistyped.</p>
        <Link className="btn btn-primary" to="/dashboard">Go to the dashboard</Link>
      </div>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <Routes>
          <Route path="/demo/notes" element={<PresenterNotes />} />
          <Route element={<Layout />}>
            <Route path="/" element={<Navigate to="/home" replace />} />
            <Route path="/home" element={<Home />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/solutions" element={<Solutions />} />
            <Route path="/initiatives" element={<Navigate to="/solutions" replace />} />
            <Route path="/initiatives/new" element={<NewInitiative />} />
            <Route path="/i/:id" element={<InitiativeOpen />} />
            <Route path="/i/:id/summary" element={<InitiativeOverview />} />
            <Route path="/i/:id/steps/:n" element={<StepPage />} />
            <Route path="/i/:id/journeys" element={<JourneysPage />} />
            <Route path="/i/:id/journeys/:jid" element={<JourneyBuilderPage />} />
            <Route path="/i/:id/journeys/:jid/preview" element={<PreviewPage />} />
            <Route path="/i/:id/journeys/:jid/manifest" element={<ManifestPage />} />
            <Route path="/i/:id/dap" element={<DapPage />} />
            <Route path="/i/:id/review" element={<ReviewPage />} />
            <Route path="/i/:id/handoff" element={<HandoffPage />} />
            <Route path="/i/:id/authoring" element={<AuthoringPage />} />
            <Route path="/i/:id/document" element={<DocumentPage />} />
            <Route path="/packages" element={<PackagesPage />} />
            <Route path="/demo" element={<DemoPage />} />
            <Route path="/foundations" element={<FoundationsPage />} />
            <Route path="/foundations/:tab" element={<FoundationsPage />} />
            <Route path="/framework" element={<ToFoundations tab="framework" />} />
            <Route path="/personas" element={<ToFoundations tab="personas" />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/settings/:tab" element={<SettingsPage />} />
            <Route path="/help" element={<ToFoundations tab="studio" />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </AppProvider>
    </BrowserRouter>
  );
}
