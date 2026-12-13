import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// The typeface is bundled with the app, so nothing is loaded from another site.
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import './styles/tokens.css';
import './styles/app.css';
import './styles/journey.css';
import './styles/architecture.css';
import './styles/adoption.css';
import './styles/import.css';
import './styles/demo.css';
import './styles/dashboard.css';
import './styles/authoring.css';
import './styles/guidance.css';
import './styles/lists.css';
import './styles/builder.css';
import './styles/steps.css';
import './styles/handoff.css';
import './styles/preview.css';
import './styles/guides.css';
import './styles/summary.css';
import './styles/packages.css';
import './styles/rafeeq.css';
import { App } from './App.tsx';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
