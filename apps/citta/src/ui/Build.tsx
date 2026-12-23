/** Le finestre per costruire su un lotto (T2b): si confronta, si guarda l'anteprima, si conferma. */
import type { LoadedContent } from '@taranto2127/content';
import { fmt } from '@taranto2127/play/describe';
import { officeCapacity, type Action, type ActivePath, type BuildPhase, type GameState } from '@taranto2127/sim';
import { useMemo, useState, type ReactNode } from 'react';
import { AIR_SAME, canBuild, lotOptions, lotPlan, lotProgress, shortcutOn, stopOn, type PlaceEffects } from '../build.js';
import { T } from '../texts.js';
import { LayerTitle } from './layers.js';

interface Props {
  state: GameState;
  content: LoadedContent;
  lotId: string;
}

interface WindowProps extends Props {
  titleId: string;
  onClose: () => void;
}

/** Dà false se il motore ha rifiutato l'azione. */
type Act = (action: Action) => boolean;

const range = (min: number, max: number): string => (fmt(min) === fmt(max) ? fmt(min) : `${fmt(min)}-${fmt(max)}`);
const signed = (value: number): string => `${value > 0 ? '+' : ''}${fmt(value, 1)}`;

/** Nella scheda del lotto: a che punto è il cantiere e che cosa si può fare. */
export function LotWorks({ state, content, lotId, onBuild, onSkip, onStop }: Props & { onBuild: () => void; onSkip: () => void; onStop: () => void }) {
  const progress = useMemo(() => lotProgress(state, content, lotId), [state, content, lotId]);
  const open = progress?.project.phase === 'operating';
  return (
    <>
      {progress !== null && (
        <>
          <ol className="phases" data-testid="fasi">
            {progress.phases.map(({ phase, status }) => (
              <li key={phase} className={`phase-${status}`} aria-current={status === 'now' ? 'step' : undefined} data-fase={phase}>
                {T.build.phases[phase]}
                <span className="visually-hidden">: {T.build.phaseStates[status]}</span>
              </li>
            ))}
          </ol>
          {!open && progress.blocked === null && (
            <p role="status" data-testid="anni-fase">
              <span className="visually-hidden">{T.lots.phases[progress.project.phase as BuildPhase]}. </span>
              {T.build.left(progress.yearsLeft)}
            </p>
          )}
          {progress.blocked !== null && (
            <p className="warning" data-testid="cantiere-fermo">
              {progress.blocked}
            </p>
          )}
        </>
      )}
      {canBuild(state) && (
        <div className="lot-actions">
          <button type="button" className={progress === null ? 'primary' : undefined} onClick={onBuild} data-testid="trasforma">
            {progress === null ? T.build.transform : T.build.change}
          </button>
          {progress?.canSkip === true && (
            <button type="button" onClick={onSkip} data-testid="salta-fase">
              {T.build.skip}
            </button>
          )}
          {progress !== null && (
            <button type="button" onClick={onStop} data-testid="ferma">
              {open ? T.build.stopOpen : T.build.stopWorks}
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** Il confronto fra le strade: per ognuna gli stessi quattro dati. Toccare una strada apre l'anteprima e non spende nulla. */
export function CompareWindow({ state, content, lotId, lotName, titleId, onClose, onChoose }: WindowProps & { lotName: string; onChoose: (path: ActivePath) => void }) {
  const options = useMemo(() => lotOptions(state, content, lotId), [state, content, lotId]);
  const capacity = useMemo(() => officeCapacity(state, content.rules), [state, content]);
  // Solo i fondi che almeno una strada usa.
  const funds = useMemo(() => [...new Set(options.flatMap((o) => lotPlan(state, content, lotId, o.path).costs.map((c) => c.fund)))], [options, state, content, lotId]);
  return (
    <div data-testid="confronto">
      <LayerTitle id={titleId} title={T.build.compare(lotName)} onClose={onClose} />
      <div className="paths">
        {options.map((o) => (
          <button key={o.path} type="button" className="path" aria-disabled={o.impossible !== null} onClick={o.impossible === null ? () => onChoose(o.path) : undefined} data-testid={`strada-${o.path}`}>
            <strong>{T.build.paths[o.path]}</strong>
            {o.impossible !== null ? (
              <span className="path-why">{o.impossible}</span>
            ) : (
              <span className="path-facts">
                <Fact name={T.build.years}>{T.build.yearRange(o.minYears, o.maxYears)}</Fact>
                <Fact name={T.build.cost}>
                  {range(o.minCost, o.maxCost)} {T.top.millions}
                </Fact>
                <Fact name={T.build.steadyJobs}>{o.steadyJobs > 0 ? T.build.upTo(fmt(o.steadyJobs)) : T.build.noJobs}</Fact>
                {o.air !== null && <Fact name={T.build.air(o.air.district)}>{Math.abs(o.air.change) < AIR_SAME ? T.build.airSame : signed(o.air.change)}</Fact>}
              </span>
            )}
          </button>
        ))}
      </div>
      <p className="fine">
        {T.build.money}: {funds.map((f) => `${T.build.funds[f].toLowerCase()} ${fmt(state.economy.funds[f])} ${T.top.millions}`).join(' · ')}. {T.build.offices(fmt(capacity.free), fmt(capacity.total))}
      </p>
    </div>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <span className="fact">
      <span>{name}</span>
      <b>{children}</b>
    </span>
  );
}

/** L'anteprima di una strada: durata, costo per fondo, vantaggi e svantaggi per quartiere. Solo qui si conferma. */
export function PlanWindow({ state, content, lotId, lotName, path, titleId, onClose, onAct }: WindowProps & { lotName: string; path: ActivePath; onAct: Act }) {
  const plan = useMemo(() => lotPlan(state, content, lotId, path), [state, content, lotId, path]);
  const [failed, setFailed] = useState(false);
  return (
    <div data-testid="anteprima-strada" data-strada={path}>
      <LayerTitle id={titleId} title={`${T.build.paths[path]} · ${lotName}`} onClose={onClose} />
      {plan.warnings.map((w) => (
        <p key={w} className="warning" data-testid="avvertenza">
          {w}
        </p>
      ))}
      <p>
        <strong>
          {T.build.years}: {T.build.yearRange(plan.minYears, plan.maxYears)}
        </strong>{' '}
        ({plan.phases.map((p) => `${T.build.phases[p.phase].toLowerCase()} ${range(p.min, p.max)}`).join(', ')})
      </p>
      {plan.costs.map((c) => (
        <p key={c.fund} data-testid={`costo-${c.fund}`}>
          <strong>{T.build.costFrom(T.build.funds[c.fund], range(c.minCost, c.maxCost), fmt(c.available))}</strong>
        </p>
      ))}
      <EffectTable effects={plan.effects} />
      <p className="fine">{T.build.opens}</p>
      {plan.costs.map((c) => (
        <p key={c.fund}>
          {T.build.funds[c.fund]}: {T.build.peak(fmt(c.peakYear))}
        </p>
      ))}
      <p>{T.build.worksJobs(fmt(plan.worksJobs))}</p>
      <p>{plan.description}</p>
      {(failed || plan.impossible !== null) && <p role="alert">{plan.impossible ?? T.build.failed}</p>}
      <div className="layer-buttons layer-buttons-stuck">
        <button type="button" onClick={onClose} data-testid="torna-confronto">
          {T.build.back}
        </button>
        <button type="button" className="primary" disabled={plan.impossible !== null} onClick={() => setFailed(!onAct({ kind: 'convert-lot', lotId, path }))} data-testid="avvia-cantiere">
          {T.build.start}
        </button>
      </div>
    </div>
  );
}

/** Vantaggi e svantaggi, quartiere per quartiere. */
function EffectTable({ effects }: { effects: PlaceEffects[] }) {
  return (
    <table className="effects">
      <thead>
        <tr>
          <td />
          <th scope="col">{T.build.good}</th>
          <th scope="col">{T.build.bad}</th>
        </tr>
      </thead>
      <tbody>
        {effects.map((e) => (
          <tr key={e.district ?? 'citta'} data-testid={`effetti-${e.district ?? 'citta'}`}>
            <th scope="row">{e.name}</th>
            <EffectCell texts={e.good} />
            <EffectCell texts={e.bad} />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function EffectCell({ texts }: { texts: string[] }) {
  return (
    <td>
      {texts.length === 0 ? (
        <span className="fine">{T.build.none}</span>
      ) : (
        texts.map((t) => (
          <span key={t} className="effect">
            {t}
          </span>
        ))
      )}
    </td>
  );
}

/** Al posto di una domanda che non vale più: mai una finestra vuota. */
function NotNow({ titleId, onClose }: { titleId: string; onClose: () => void }) {
  return <LayerTitle id={titleId} title={T.build.impossible} onClose={onClose} />;
}

/** Una domanda con le sue conseguenze, prima di un'azione che non si annulla. */
function Ask({ titleId, title, lines, yes, action, onAct, onClose, testId, children }: { titleId: string; title: string; lines: string[]; yes: string; action: Action; onAct: Act; onClose: () => void; testId: string; children?: ReactNode }) {
  const [failed, setFailed] = useState(false);
  return (
    <div data-testid={testId}>
      <LayerTitle id={titleId} title={title} onClose={onClose} />
      {lines.map((l) => (
        <p key={l}>{l}</p>
      ))}
      {children}
      {failed && <p role="alert">{T.build.failed}</p>}
      <div className="layer-buttons">
        <button type="button" onClick={onClose} data-testid="annulla">
          {T.cancel}
        </button>
        <button type="button" onClick={() => setFailed(!onAct(action))} data-testid="conferma">
          {yes}
        </button>
      </div>
    </div>
  );
}

/** Saltare una fase: che cosa si salta e che cosa si guadagna, mai quanto si rischia. */
export function SkipWindow({ state, content, lotId, titleId, onClose, onAct }: WindowProps & { onAct: Act }) {
  const shortcut = shortcutOn(state, content, lotId);
  if (shortcut === null) return <NotNow titleId={titleId} onClose={onClose} />;
  return (
    <Ask
      testId="scorciatoia"
      titleId={titleId}
      title={T.build.skipTitle[shortcut.phase]}
      lines={[T.build.skipWhat[shortcut.phase], T.build.skipGain(shortcut.years, fmt(shortcut.saved, 1)), T.build.skipRule]}
      yes={T.build.skipYes}
      action={shortcut.action}
      onAct={onAct}
      onClose={onClose}
    />
  );
}

/** Fermare il cantiere o chiudere l'opera. */
export function StopWindow({ state, content, lotId, titleId, onClose, onAct }: WindowProps & { onAct: Act }) {
  const stop = stopOn(state, content, lotId);
  if (stop === null) return <NotNow titleId={titleId} onClose={onClose} />;
  return (
    <Ask
      testId="fermata"
      titleId={titleId}
      title={stop.open ? T.build.stopOpenTitle : T.build.stopWorksTitle}
      lines={[stop.open ? T.build.replacesOpen : T.build.replacesWorks, ...(stop.jobsLost > 0 ? [T.build.jobsLost(fmt(stop.jobsLost))] : []), T.build.stopResult]}
      yes={stop.open ? T.build.closeYes : T.build.stopYes}
      action={stop.action}
      onAct={onAct}
      onClose={onClose}
    >
      {stop.effects.length > 0 && <EffectTable effects={stop.effects} />}
    </Ask>
  );
}
