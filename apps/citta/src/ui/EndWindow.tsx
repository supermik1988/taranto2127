import { yearOfTurn, type GameState } from '@taranto2127/sim';
import { T } from '../texts.js';
import { LayerTitle } from './layers.js';

/** La fine della partita, per ora solo anno e motivo: il ritratto arriva nella tappa 6. */
export function EndWindow({ state, titleId, onNewGame, onMenu }: { state: GameState; titleId: string; onNewGame: () => void; onMenu: () => void }) {
  if (state.status === 'running') return null;
  return (
    <div data-testid="finale">
      <LayerTitle id={titleId} title={T.end.title(yearOfTurn(state.turn))} />
      <p>{T.end.reasons[state.status]}</p>
      <div className="layer-buttons">
        <button type="button" className="primary" onClick={onNewGame} data-testid="nuova-dalla-fine">
          {T.menu.newGame}
        </button>
        <button type="button" onClick={onMenu}>
          {T.menu.title}
        </button>
      </div>
    </div>
  );
}
