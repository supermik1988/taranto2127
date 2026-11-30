// Prima di tutto: i sostituti delle funzioni recenti. I moduli si eseguono nell'ordine degli import.
import '@taranto2127/web-compat/compat';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from './boot.js';
import { App } from './ui/App.js';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
