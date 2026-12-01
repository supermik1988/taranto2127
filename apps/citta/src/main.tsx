// Prima di tutto: i sostituti delle funzioni recenti. I moduli si eseguono nell'ordine degli import.
import '@taranto2127/web-compat/compat';
import { loadContent } from '@taranto2127/content';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary, GAME_VERSION } from './boot.js';
import { Session } from './session.js';
import { browserStorage } from './storage.js';
import { App } from './ui/App.js';
import './styles.css';

const content = loadContent();
const session = new Session({
  content,
  store: browserStorage(),
  gameVersion: GAME_VERSION,
  now: () => new Date(),
  // Il caso dell'interfaccia non entra nel motore: il motore riceve solo il seme.
  newSeed: () => Date.now() % 1_000_000,
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App session={session} content={content} />
    </ErrorBoundary>
  </StrictMode>,
);
