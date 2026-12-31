import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import './styles/globals.css';
import './styles/theme-dark.css';
import './styles/theme-glass.css';
import './styles/theme-ice.css';
import './styles/theme-crystal.css';
import './styles/theme-crystal-map.css';
import './styles/theme-glass-auto.css';
import './styles/theme-ios.css';
import './utils/authFetch';
import { applyTheme } from './utils/theme';
import { startGlassSurfaces } from './utils/glassSurfaces';
import { startIosSurfaces } from './utils/iosSurfaces';
import { applyFontStep } from './utils/fontScale';
import { installNativeDownloads } from './utils/nativeDownloads';
import { Toaster } from 'react-hot-toast';

// Android app: blob/data downloads (Excel, PDF, ZIP) → share sheet.
installNativeDownloads();

// Day / night mode before the first paint, so a night-mode user never
// sees a white flash.
applyTheme();
applyFontStep();

// لما نشتغل داخل Electron (file://) لازم HashRouter لأن BrowserRouter بيكسر
const isElectron =
  (typeof window !== 'undefined' &&
    (window.location.protocol === 'file:' ||
      /electron/i.test(window.navigator.userAgent) ||
      window.electronAPI?.isElectron));

const Router = isElectron ? HashRouter : BrowserRouter;

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <App />
      <Toaster position="top-center" containerStyle={{ zIndex: 100000 }} />
    </Router>
  </React.StrictMode>
);

// Glass looks on every page: marks the light surfaces that the page's own styles
// paint (see utils/glassSurfaces.js). Does nothing in day and night mode.
startGlassSurfaces();

// iOS look on every page: the same kind of pass, for the iPhone palette. Does
// nothing unless the iOS look is chosen.
startIosSurfaces();
