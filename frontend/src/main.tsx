import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/public-sans/400.css';
import '@fontsource/public-sans/500.css';
import '@fontsource/public-sans/600.css';
import '@fontsource/public-sans/700.css';
import '@fontsource/spline-sans-mono/400.css';
import '@fontsource/spline-sans-mono/500.css';
import '@fontsource/spline-sans-mono/600.css';
import { App } from './App';
import './index.css';

async function start() {
  // Frontend-only sample data for local previews (the cloud backend is offline).
  // Off unless VITE_MOCK_API=true; production builds never include it otherwise.
  if (import.meta.env.VITE_MOCK_API === 'true') {
    const { installMockApi } = await import('./mocks/mockApi');
    installMockApi();
  }

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}

start();
