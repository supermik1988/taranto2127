import { useEffect } from 'react';
import { markStarted } from '../boot.js';
import { T } from '../texts.js';

export function App() {
  useEffect(markStarted, []);
  return (
    <main className="stage">
      <h1>{T.title}</h1>
      <p className="preview-badge">{T.preview}</p>
    </main>
  );
}
