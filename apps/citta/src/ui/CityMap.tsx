/**
 * La mappa 3D. Il codice della mappa e three.js si scaricano a parte, con import():
 * qui si importano solo i tipi. La mappa legge lo stato e non lo cambia mai.
 */
import type { CittaApi } from '@taranto2127/city-map/iso/scena';
import type { GameState } from '@taranto2127/sim';
import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { LoadStep } from '../loading.js';
import { T } from '../texts.js';

/** Ciò che il resto della schermata può chiedere alla mappa. */
export interface MapControls {
  focus(id: string): void;
  select(id: string | null): void;
  /** La scena vera, per il pannello di misura. */
  scene: CittaApi;
}

/** Quanto si aspetta che il browser riattivi la grafica, prima di dire che la mappa non va. */
const CONTEXT_WAIT_MS = 5000;

const nextPaint = () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));

const loadModules = async () => {
  const [scene, life, looks, area] = await Promise.all([
    import('@taranto2127/city-map/iso/scena'),
    import('@taranto2127/city-map/iso/vita'),
    import('@taranto2127/city-map/looks'),
    import('@taranto2127/city-map/free-area'),
  ]);
  return { createCitta: scene.createCitta, vitaDaStato: life.vitaDaStato, lotLook: looks.lotLook, freeAreaFrom: area.freeAreaFrom };
};
type Modules = Awaited<ReturnType<typeof loadModules>>;

export function CityMap({
  state,
  controls,
  onStep,
  onFailure,
  onSelect,
  onTapEmpty,
}: {
  state: GameState;
  controls: MutableRefObject<MapControls | null>;
  onStep: (step: LoadStep) => void;
  onFailure: (reason: string) => void;
  onSelect: (id: string) => void;
  /** Un tocco sulla mappa che non ha preso nessun luogo. */
  onTapEmpty: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onStep, onFailure, onSelect, onTapEmpty });
  callbacks.current = { onStep, onFailure, onSelect, onTapEmpty };
  const [map, setMap] = useState<{ scene: CittaApi; modules: Modules } | null>(null);

  useEffect(() => {
    const surface = canvas.current;
    const layer = labels.current;
    if (surface === null || layer === null) return;
    let cancelled = false;
    let scene: CittaApi | null = null;
    let lostTimer: ReturnType<typeof setTimeout> | undefined;

    const fail = (reason: string) => {
      if (!cancelled) callbacks.current.onFailure(reason);
    };
    // Il telefono può sospendere la grafica in secondo piano; di solito la riattiva da solo.
    // Il tempo si conta solo con la pagina visibile: in secondo piano è normale che resti sospesa.
    let lost = false;
    const watchLost = () => {
      clearTimeout(lostTimer);
      if (lost && document.visibilityState === 'visible') lostTimer = setTimeout(() => fail(T.mapFailure.lost), CONTEXT_WAIT_MS);
    };
    const onLost = (e: Event) => {
      e.preventDefault(); // senza, il browser non prova a riattivarla
      lost = true;
      watchLost();
    };
    const onRestored = () => {
      lost = false;
      watchLost();
    };
    surface.addEventListener('webglcontextlost', onLost);
    surface.addEventListener('webglcontextrestored', onRestored);
    document.addEventListener('visibilitychange', watchLost);

    const start = async () => {
      const modules = await loadModules();
      if (cancelled) return;
      callbacks.current.onStep('map-code');
      await nextPaint(); // la barra si aggiorna prima del lavoro pesante
      if (cancelled) return;
      scene = modules.createCitta({
        canvas: surface,
        labels: layer,
        onSelect: (_kind, id) => callbacks.current.onSelect(id),
        onTapEmpty: () => callbacks.current.onTapEmpty(),
        onFallback: fail,
        // Lenta ma funziona: si continua con il dettaglio minimo.
        onSlow: () => undefined,
        areaLibera: () =>
          modules.freeAreaFrom(
            surface.getBoundingClientRect(),
            [...document.querySelectorAll<HTMLElement>('[data-hud]')].map((el) => el.getBoundingClientRect()),
          ),
        // D42: da qualche isolato con la costa (0,6) a un palazzo da vicino (3); la tela resta sopra i dati.
        vista: { ppmMin: 0.6, ppmMax: 3, dentro: true },
        paesaggioRicco: true,
      });
      const built = scene;
      controls.current = { focus: (id) => built.focus(id), select: (id) => built.setSelected(id), scene: built };
      callbacks.current.onStep('city-built');
      setMap({ scene: built, modules });
      await nextPaint();
      if (!cancelled) callbacks.current.onStep('first-frame');
    };
    start().catch((e: unknown) => fail(e instanceof Error ? e.message : String(e)));

    return () => {
      cancelled = true;
      clearTimeout(lostTimer);
      surface.removeEventListener('webglcontextlost', onLost);
      surface.removeEventListener('webglcontextrestored', onRestored);
      document.removeEventListener('visibilitychange', watchLost);
      controls.current = null;
      scene?.dispose();
    };
  }, [controls]);

  // L'aspetto dei lotti e la vita della città vengono sempre dallo stato del motore.
  useEffect(() => {
    if (map === null) return;
    const { scene, modules } = map;
    scene.setLots(Object.fromEntries(state.plantLots.map((lot) => [lot.id, modules.lotLook(state, lot.id)])));
    scene.setVita(modules.vitaDaStato(state));
  }, [map, state]);

  return (
    <div className="city-map">
      <canvas ref={canvas} role="img" aria-label={T.mapLabel} data-testid="mappa" />
      <div ref={labels} className="city-map-labels" aria-hidden="true" />
    </div>
  );
}
