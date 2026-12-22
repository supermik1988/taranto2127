/**
 * Anteprima della città nuova in stile «gioco» (C4, D43): solo la mappa, senza partita, con le
 * misure di fluidità in vista. Si apre con `?mappa=gioco`; `?dettaglio=pc`, `leggero` o `telefono`
 * forza il livello. Il resto del gioco resta sulla mappa di oggi finché la città nuova non è completa.
 */
import type { GameSceneApi, GameSceneInfo } from '@taranto2127/city-map/gioco/scene';
import type { Detail } from '@taranto2127/city-map/gioco/detail';
import { useEffect, useRef, useState } from 'react';
import { markStarted } from '../boot.js';
import { T } from '../texts.js';
import { watchContext } from './context-loss.js';
import { Credits } from './Menu.js';
import { measureLines } from './scene-measures.js';

type Status = 'loading' | 'ready' | 'failed';

const loadModules = async () => {
  const [scene, data, detail] = await Promise.all([
    import('@taranto2127/city-map/gioco/scene'),
    import('@taranto2127/city-map/gioco/data'),
    import('@taranto2127/city-map/gioco/detail'),
  ]);
  return { createGameScene: scene.createGameScene, loadCityData: data.loadCityData, chooseDetail: detail.chooseDetail, gpuName: detail.gpuName };
};

/** Le misure in una riga, per chi guarda la fluidità sul proprio dispositivo. */
function measureText(i: GameSceneInfo): string {
  return [`${Math.round(i.fps)} img/s · 95° percentile ${i.p95.toFixed(1)} ms${i.resting ? ' · a riposo' : ''}`, ...measureLines(i)].join('\n');
}

export function NewMapPreview() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<GameSceneApi | null>(null);
  const creditsButton = useRef<HTMLButtonElement>(null);
  const creditsPanel = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [detail, setDetail] = useState<Detail>('pc');
  const [measures, setMeasures] = useState('');
  const [credits, setCredits] = useState(false);
  const [portrait, setPortrait] = useState(false);

  // La pagina è partita: la sentinella d'avvio di index.html non deve più coprirla.
  useEffect(() => markStarted(), []);

  // Con i crediti aperti la tastiera è loro: Esc chiude, i tasti non muovono la mappa, il fuoco torna sul pulsante.
  useEffect(() => {
    if (!credits) return;
    const button = creditsButton.current;
    sceneRef.current?.setKeyboard(false);
    creditsPanel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCredits(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      sceneRef.current?.setKeyboard(true);
      button?.focus();
    };
  }, [credits]);

  useEffect(() => {
    const surface = canvas.current;
    if (surface === null) return;
    let cancelled = false;
    let api: GameSceneApi | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    const fail = () => {
      if (!cancelled) setStatus('failed');
    };
    // Un errore nel disegno ferma la mappa: il ritorno della grafica non la fa ripartire.
    let broken = false;
    const unwatch = watchContext(surface, {
      onGone: fail,
      onBack: () => {
        if (!cancelled && !broken && api !== null) setStatus('ready');
      },
    });

    (async () => {
      const modules = await loadModules();
      const chosen = modules.chooseDetail(window.matchMedia('(pointer: coarse)').matches, new URLSearchParams(location.search).get('dettaglio'), modules.gpuName());
      const data = await modules.loadCityData();
      if (cancelled) return;
      api = modules.createGameScene({
        canvas: surface,
        data,
        detail: chosen,
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        onError: () => {
          broken = true;
          fail();
        },
      });
      (window as unknown as { taranto2127Gioco?: GameSceneApi }).taranto2127Gioco = api;
      sceneRef.current = api;
      setDetail(chosen);
      setStatus('ready');
      const built = api;
      timer = setInterval(() => setMeasures(measureText(built.info())), 500);
    })().catch((e: unknown) => {
      console.error(e);
      fail();
    });

    return () => {
      cancelled = true;
      clearInterval(timer);
      unwatch();
      delete (window as unknown as { taranto2127Gioco?: GameSceneApi }).taranto2127Gioco;
      sceneRef.current = null;
      api?.dispose();
    };
  }, []);

  // Sul telefono in verticale si chiede di girarlo (regola 9).
  useEffect(() => {
    const vertical = window.matchMedia('(orientation: portrait)');
    const coarse = window.matchMedia('(pointer: coarse)');
    const update = () => setPortrait(vertical.matches && coarse.matches);
    update();
    vertical.addEventListener('change', update);
    coarse.addEventListener('change', update);
    return () => {
      vertical.removeEventListener('change', update);
      coarse.removeEventListener('change', update);
    };
  }, []);

  return (
    <div className="new-map">
      <canvas ref={canvas} role="img" aria-label={T.newMap.label} data-testid="mappa-gioco" />
      {status === 'loading' && (
        <p className="new-map-loading" data-testid="caricamento-gioco">
          {T.newMap.loading}
        </p>
      )}
      {status === 'failed' && (
        <p className="new-map-loading" role="alert" data-testid="guasto-gioco">
          {T.newMap.failure}
        </p>
      )}
      {status === 'ready' && (
        <>
          <pre className="new-map-measures" data-testid="misure-gioco">
            {measures}
          </pre>
        </>
      )}
      <div className="new-map-footer">
        {status === 'ready' && (
          <p className="new-map-help">
            <strong>{T.newMap.title}</strong> · {detail === 'telefono' ? T.newMap.help.phone : T.newMap.help.pc}
          </p>
        )}
        <button type="button" ref={creditsButton} className="new-map-credits-button" onClick={() => setCredits(true)} data-testid="crediti-gioco">
          {T.menu.credits}
        </button>
      </div>
      {credits && (
        <div className="layer" onClick={(e) => e.target === e.currentTarget && setCredits(false)}>
          <div ref={creditsPanel} tabIndex={-1} className="layer-panel" role="dialog" aria-modal="true" aria-labelledby="titolo-crediti-gioco">
            <Credits titleId="titolo-crediti-gioco" onClose={() => setCredits(false)} />
          </div>
        </div>
      )}
      {portrait && (
        <div className="portrait-notice" role="alert" data-testid="gira-telefono">
          <h2>{T.portrait.title}</h2>
          <p>{T.newMap.portrait}</p>
        </div>
      )}
    </div>
  );
}
