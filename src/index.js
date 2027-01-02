import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import './styles/globals.css';
import './styles/theme-ios.css';
import './utils/authFetch';
import { applyTheme } from './utils/theme';
import { startIosSurfaces } from './utils/iosSurfaces';
import { applyFontStep } from './utils/fontScale';
import { installNativeDownloads } from './utils/nativeDownloads';
import { Toaster } from 'react-hot-toast';
import { MotionConfig } from 'motion/react';

// Android app: blob/data downloads (Excel, PDF, ZIP) → share sheet.
installNativeDownloads();

// The iOS look, before the first paint.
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
    <MotionConfig reducedMotion="user">
      <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
        <Toaster position="top-center" containerStyle={{ zIndex: 100000 }} />
      </Router>
    </MotionConfig>
  </React.StrictMode>
);

// iOS look on every page: marks the light surfaces and solid accents that the
// page's own styles paint (see utils/iosSurfaces.js).
startIosSurfaces();
