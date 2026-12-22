/**
 * Le finestre sono una pila: riceve tocchi e tasti solo quella in cima. Si chiudono
 * con X, tocco fuori, Esc e Indietro, tranne quelle che chiedono una scelta.
 */
import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import type { HoldReason } from '../clock.js';
import { T } from '../texts.js';
import { BackGuard } from './back-guard.js';

export interface Layer {
  id: string;
  /** false: la finestra chiede una scelta e non si può chiudere. */
  dismissible: boolean;
  /** Quando si è aperta, in millisecondi (performance.now()). */
  openedAt: number;
  /** false: la finestra lascia usare il resto della pagina (per esempio la scheda di un luogo). */
  modal?: boolean;
}

/**
 * Per quanto tempo una finestra appena aperta ignora i tocchi: il tocco che la apre
 * produce poco dopo un clic, che altrimenti premerebbe il pulsante comparso sotto il dito.
 */
export const TAP_GUARD_MS = 450;

export function openLayer(stack: Layer[], layer: Layer): Layer[] {
  return stack.some((l) => l.id === layer.id) ? stack : [...stack, layer];
}

export function closeTop(stack: Layer[]): Layer[] {
  const top = stack[stack.length - 1];
  return top !== undefined && top.dismissible ? stack.slice(0, -1) : stack;
}

/** true se almeno una finestra aperta blocca il resto della pagina. */
export function isModal(stack: readonly Layer[]): boolean {
  return stack.some((l) => l.modal !== false);
}

export function acceptsTap(layer: Layer, now: number): boolean {
  return now - layer.openedAt >= TAP_GUARD_MS;
}

export type RequiredLayer = 'newer-save' | 'other-tab' | 'ended' | 'dilemma';
const REQUIRED: readonly RequiredLayer[] = ['newer-save', 'other-tab', 'ended', 'dilemma'];

/** La finestra che serve per andare avanti, o null. Prima quelle che proteggono la partita. */
export function requiredLayer(holds: readonly HoldReason[]): RequiredLayer | null {
  return REQUIRED.find((id) => holds.includes(id)) ?? null;
}

/** L'identificativo del titolo di una finestra, per i lettori di schermo. */
export const titleIdOf = (layerId: string): string => `titolo-${layerId}`;

/** La testata di una finestra, con la X se si può chiudere. */
export function LayerTitle({ id, title, onClose }: { id: string; title: string; onClose?: () => void }) {
  return (
    <header className="layer-title">
      <h2 id={id}>{title}</h2>
      {onClose !== undefined && (
        <button type="button" className="icon-button close-button" aria-label={T.close} onClick={onClose} data-testid="chiudi">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      )}
    </header>
  );
}

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

/** Tiene il fuoco dentro la finestra. `inert` fa lo stesso, ma non c'è in tutti i browser che supportiamo. */
function trapFocus(e: KeyboardEvent<HTMLElement>): void {
  if (e.key !== 'Tab') return;
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (first === undefined || last === undefined) {
    e.preventDefault();
  } else if (e.shiftKey && (active === first || active === e.currentTarget)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && active === last) {
    e.preventDefault();
    first.focus();
  }
}

function LayerFrame({ layer, isTop, onDismiss, children }: { layer: Layer; isTop: boolean; onDismiss: () => void; children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    frame.current?.toggleAttribute('inert', !isTop);
  }, [isTop]);

  // All'apertura il fuoco va nella finestra, alla chiusura torna dov'era.
  useEffect(() => {
    const before = document.activeElement;
    panel.current?.focus({ preventScroll: true });
    return () => {
      // Dopo la chiusura: ciò che sta sotto non è più inerte.
      requestAnimationFrame(() => {
        if (document.activeElement !== document.body) return;
        if (before instanceof HTMLElement && before.isConnected) return before.focus({ preventScroll: true });
        // Il comando che l'aveva aperta non c'è più: il fuoco va alla finestra rimasta in cima, se c'è.
        document.querySelector<HTMLElement>('.layer:not([inert]) > .layer-panel')?.focus({ preventScroll: true });
      });
    };
  }, []);

  // I clic da tastiera (detail 0) non vengono da un tocco: passano subito.
  const guard = (e: MouseEvent) => {
    if (e.detail === 0 || acceptsTap(layer, performance.now())) return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div
      ref={frame}
      className={`layer layer-${layer.id}${layer.modal === false ? ' layer-free' : ''}`}
      onClickCapture={guard}
      onClick={(e) => {
        if (layer.dismissible && e.target === e.currentTarget) onDismiss();
      }}
      data-testid={`finestra-${layer.id}`}
    >
      <div ref={panel} className="layer-panel" role="dialog" aria-modal={layer.modal !== false} aria-labelledby={titleIdOf(layer.id)} tabIndex={-1} onKeyDown={layer.modal === false ? undefined : trapFocus}>
        {children}
      </div>
    </div>
  );
}

/** Il contenitore delle finestre: `children` è ciò che sta sotto, inerte finché ce n'è una aperta. */
export function LayerHost({
  layers,
  blocked = false,
  onDismiss,
  render,
  children,
}: {
  layers: Layer[];
  /** true: tutto è inerte, finestre comprese (telefono in verticale). */
  blocked?: boolean;
  onDismiss: () => void;
  render: (layer: Layer) => ReactNode;
  children: ReactNode;
}) {
  const base = useRef<HTMLDivElement>(null);
  const open = layers.length > 0;
  const modal = isModal(layers);
  const top = layers[layers.length - 1];

  useLayoutEffect(() => {
    base.current?.toggleAttribute('inert', modal || blocked);
  }, [modal, blocked]);

  const current = useRef({ top, blocked, onDismiss });
  current.current = { top, blocked, onDismiss };
  const back = useRef<BackGuard | null>(null);
  if (back.current === null && typeof window !== 'undefined') back.current = new BackGuard(window.history);

  useEffect(() => {
    /** Chiude la finestra in cima. false se non si può. */
    const dismiss = (): boolean => {
      const { top: layer, blocked: stopped, onDismiss: close } = current.current;
      if (layer === undefined || !layer.dismissible || stopped) return false;
      close();
      return true;
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };
    const onPop = () => {
      // Se la finestra resta aperta, la protezione si riattiva subito.
      if (back.current?.popped() === true && !dismiss()) back.current.sync(true);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('popstate', onPop);
    };
  }, []);

  useEffect(() => {
    back.current?.sync(open);
  }, [open, layers]);

  return (
    <>
      <div ref={base} className="layer-base">
        {children}
      </div>
      {layers.map((layer) => (
        <LayerFrame key={layer.id} layer={layer} isTop={layer === top && !blocked} onDismiss={onDismiss}>
          {render(layer)}
        </LayerFrame>
      ))}
    </>
  );
}
