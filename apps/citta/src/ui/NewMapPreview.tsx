/**
 * Anteprima della città nuova in stile «gioco» (C4, D43): solo la mappa, senza partita, con le
 * misure di fluidità in vista. Si apre con `?mappa=gioco`; `?dettaglio=pc`, `leggero` o `telefono`
 * forza il livello. Il resto del gioco resta sulla mappa di oggi finché la città nuova non è completa.
 */
import type { GameSceneApi, GameSceneInfo } from '@taranto2127/city-map/gioco/scene';
import { useEffect, useRef, useState } from 'react';
import { markStarted } from '../boot.js';
import { T } from '../texts.js';

type Status = 'loading' | 'ready' | 'failed';

/** Quanto si aspetta che il browser riattivi la grafica, a pagina visibile. */
const CONTEXT_WAIT_MS = 5000;
const DETAIL_NAMES = { pc: 'PC', leggero: 'leggero', telefono: 'telefono' } as const;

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
  const deg = (r: number) => Math.round((r * 180) / Math.PI);
  return [
    `${Math.round(i.fps)} img/s · 95° percentile ${i.p95.toFixed(1)} ms${i.resting ? ' · a riposo' : ''}`,
    `${(i.triangles / 1e6).toFixed(2)} M triangoli · ${i.calls} disegni`,
    `distanza ${Math.round(i.view.distance)} m · inclinazione ${deg(i.view.tilt)}° · dettaglio ${DETAIL_NAMES[i.detail]}, risoluzione ${Math.round(i.resolution * 100)}%`,
    ...(i.gpu === '' ? [] : [i.gpu.replace(/^ANGLE \((.*)\)$/, '$1').slice(0, 60)]),
  ].join('\n');
}

export function NewMapPreview() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [detail, setDetail] = useState<keyof typeof DETAIL_NAMES>('pc');
  const [measures, setMeasures] = useState('');
  const [portrait, setPortrait] = useState(false);

  // La pagina è partita: la sentinella d'avvio di index.html non deve più coprirla.
  useEffect(() => markStarted(), []);

  useEffect(() => {
    const surface = canvas.current;
    if (surface === null) return;
    let cancelled = false;
    let api: GameSceneApi | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    const fail = () => {
      if (!cancelled) setStatus('failed');
    };
    // Il telefono può sospendere la grafica in secondo piano e riattivarla al ritorno: il tempo si
    // conta solo a pagina visibile, e se la mappa torna il messaggio sparisce.
    let lostTimer: ReturnType<typeof setTimeout> | undefined;
    let lost = false;
    // Un errore nel disegno ferma la mappa: il ritorno della grafica non la fa ripartire.
    let broken = false;
    const watchLost = () => {
      clearTimeout(lostTimer);
      if (lost && document.visibilityState === 'visible') lostTimer = setTimeout(fail, CONTEXT_WAIT_MS);
    };
    const onLost = (e: Event) => {
      e.preventDefault(); // senza, il browser non prova a riattivarla
      lost = true;
      watchLost();
    };
    const onRestored = () => {
      lost = false;
      clearTimeout(lostTimer);
      if (!cancelled && !broken && api !== null) setStatus('ready');
    };
    surface.addEventListener('webglcontextlost', onLost);
    surface.addEventListener('webglcontextrestored', onRestored);
    document.addEventListener('visibilitychange', watchLost);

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
      clearTimeout(lostTimer);
      surface.removeEventListener('webglcontextlost', onLost);
      surface.removeEventListener('webglcontextrestored', onRestored);
      document.removeEventListener('visibilitychange', watchLost);
      delete (window as unknown as { taranto2127Gioco?: GameSceneApi }).taranto2127Gioco;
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
        <p className="new-map-credits">{T.newMap.credits}</p>
      </div>
      {portrait && (
        <div className="portrait-notice" role="alert" data-testid="gira-telefono">
          <h2>{T.portrait.title}</h2>
          <p>{T.newMap.portrait}</p>
        </div>
      )}
    </div>
  );
}
