/**
 * La mappa 3D. Il codice della mappa e three.js si scaricano a parte, con import():
 * qui si importano solo i tipi. La mappa legge lo stato e non lo cambia mai.
 */
import type { CittaApi } from '@taranto2127/city-map/iso/scena';
import type { GameState } from '@taranto2127/sim';
import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { LoadStep } from '../loading.js';
import { T } from '../texts.js';
import { watchContext } from './context-loss.js';

/** Ciò che il resto della schermata può chiedere alla mappa. */
export interface MapControls {
  focus(id: string): void;
  select(id: string | null): void;
  /** Accende o spegne i tasti della telecamera, dove ci sono: spenti con una finestra aperta. */
  setKeyboard(on: boolean): void;
  /** Tempi delle ultime immagini, in millisecondi, e righe sulla scena, per il pannello di misura. */
  measures(): { times: readonly number[]; lines: string[] };
  resetMeasures(): void;
  /** La scena vera, per le prove nel browser. */
  scene: unknown;
}

export interface CityMapProps {
  state: GameState;
  controls: MutableRefObject<MapControls | null>;
  onStep: (step: LoadStep) => void;
  onFailure: (reason: string) => void;
  onSelect: (id: string) => void;
  /** Un tocco sulla mappa che non ha preso nessun luogo. */
  onTapEmpty: () => void;
}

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

export function CityMap({ state, controls, onStep, onFailure, onSelect, onTapEmpty }: CityMapProps) {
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
    const fail = (reason: string) => {
      if (!cancelled) callbacks.current.onFailure(reason);
    };
    const unwatch = watchContext(surface, { onGone: () => fail(T.mapFailure.lost) });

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
      controls.current = {
        focus: (id) => built.focus(id),
        select: (id) => built.setSelected(id),
        setKeyboard: () => undefined, // questa mappa non ascolta la tastiera
        measures: () => ({ times: built.tempi(), lines: [`Dettaglio: ${built.livello()}`, `Zoom: ${built.info().ppm.toFixed(2)} pixel per metro`] }),
        resetMeasures: () => built.azzeraTempi(),
        scene: built,
      };
      callbacks.current.onStep('city-built');
      setMap({ scene: built, modules });
      await nextPaint();
      if (!cancelled) callbacks.current.onStep('first-frame');
    };
    start().catch((e: unknown) => fail(e instanceof Error ? e.message : String(e)));

    return () => {
      cancelled = true;
      unwatch();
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
