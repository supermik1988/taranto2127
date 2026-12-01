import type { LoadedContent } from '@taranto2127/content';
import { describeOption } from '@taranto2127/play/describe';
import { yearOfTurn, type GameState } from '@taranto2127/sim';
import { useState } from 'react';
import { T } from '../texts.js';
import { LayerTitle } from './layers.js';

/**
 * Il dilemma, in una forma semplice: nella tappa 5 comparirà sulla mappa. Prima si
 * sceglie e poi si conferma. Non dice mai quali opzioni sono nascoste (describeOption).
 */
export function DilemmaWindow({
  state,
  content,
  titleId,
  onAnswer,
  onMenu,
}: {
  state: GameState;
  content: LoadedContent;
  titleId: string;
  /** Dà false se il motore ha rifiutato la risposta. */
  onAnswer: (dilemmaId: string, optionId: string) => boolean | void;
  onMenu: () => void;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const id = state.openDilemmaId;
  const definition = id === null ? undefined : content.rules.dilemmas[id];
  const text = id === null ? undefined : content.texts.dilemmas[id];
  if (id === null || definition === undefined || text === undefined) return null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (chosen !== null) setFailed(onAnswer(id, chosen) === false);
      }}
      data-testid="dilemma"
    >
      <p className="kicker">{T.dilemma.kicker(yearOfTurn(state.turn))}</p>
      <LayerTitle id={titleId} title={text.titolo} />
      <p>{text.testo}</p>
      <fieldset className="options">
        <legend className="visually-hidden">{text.titolo}</legend>
        {Object.entries(definition.options).map(([optionId, option]) => {
          const optionText = text.options[optionId]!;
          const [label, ...lines] = describeOption(option, optionText.etichetta, optionText.conseguenze, content);
          return (
            <label key={optionId} className="option" data-testid="opzione">
              <input type="radio" name="opzione" value={optionId} checked={chosen === optionId} onChange={() => setChosen(optionId)} />
              <span>
                <strong>{label}</strong>
                {lines.map((line, i) => (
                  <span key={i} className="option-line">
                    {line.trim()}
                  </span>
                ))}
              </span>
            </label>
          );
        })}
      </fieldset>
      {failed && <p role="alert">{T.dilemma.failed}</p>}
      <div className="layer-buttons">
        <button type="submit" className="primary" disabled={chosen === null} data-testid="conferma-scelta">
          {T.dilemma.confirm}
        </button>
        <button type="button" onClick={onMenu} data-testid="menu-dal-dilemma">
          {T.menu.title}
        </button>
      </div>
    </form>
  );
}
