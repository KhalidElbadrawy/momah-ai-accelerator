import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout.tsx';
import { Icon } from './components/Icon.tsx';
import { AppProvider } from './state.tsx';
import { Home } from './pages/Home.tsx';
import { Dashboard } from './pages/Dashboard.tsx';
import { Solutions } from './pages/Solutions.tsx';
import { Initiatives, NewInitiative } from './pages/Initiatives.tsx';
import { InitiativeOverview, StepPage } from './pages/Initiative.tsx';
import { JourneyBuilderPage, JourneysPage } from './pages/Journeys.tsx';
import { PreviewPage } from './pages/Preview.tsx';
import { ManifestPage } from './pages/Manifest.tsx';
import { DapPage } from './pages/Dap.tsx';
import { ReviewPage } from './pages/Review.tsx';
import { DocumentPage, HandoffPage, PackagesPage } from './pages/Handoff.tsx';

// Rooms in the architecture that this build does not contain yet. Their addresses answer with an
// explanation, not a broken page.
function Planned({ title }: { title: string }) {
  return (
    <div className="wrap page">
      <div className="state" role="status">
        <Icon name="progress" />
        <h1 className="heading-sm">{title} is not built yet</h1>
        <p>It is part of the design and arrives in a later stage of the build.</p>
        <Link className="btn btn-primary" to="/dashboard">Go to the dashboard</Link>
      </div>
    </div>
  );
}

function NotFound() {
  return (
    <div className="wrap page">
      <div className="state" role="alert">
        <Icon name="search" />
        <h1 className="heading-sm">This page does not exist</h1>
        <p>The address may be mistyped.</p>
        <Link className="btn btn-primary" to="/home">Go to Home</Link>
      </div>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Navigate to="/home" replace />} />
            <Route path="/home" element={<Home />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/solutions" element={<Solutions />} />
            <Route path="/initiatives" element={<Initiatives />} />
            <Route path="/initiatives/new" element={<NewInitiative />} />
            <Route path="/i/:id" element={<InitiativeOverview />} />
            <Route path="/i/:id/steps/:n" element={<StepPage />} />
            <Route path="/i/:id/journeys" element={<JourneysPage />} />
            <Route path="/i/:id/journeys/:jid" element={<JourneyBuilderPage />} />
            <Route path="/i/:id/journeys/:jid/preview" element={<PreviewPage />} />
            <Route path="/i/:id/journeys/:jid/manifest" element={<ManifestPage />} />
            <Route path="/i/:id/dap" element={<DapPage />} />
            <Route path="/i/:id/review" element={<ReviewPage />} />
            <Route path="/i/:id/handoff" element={<HandoffPage />} />
            <Route path="/i/:id/document" element={<DocumentPage />} />
            <Route path="/packages" element={<PackagesPage />} />
            <Route path="/settings" element={<Planned title="Settings" />} />
            <Route path="/help" element={<Planned title="Help" />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </AppProvider>
    </BrowserRouter>
  );
}
