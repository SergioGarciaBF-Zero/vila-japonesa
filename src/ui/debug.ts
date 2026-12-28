import type { Game } from '../core/game';
import { button, el } from './dom';

export interface DebugPanel {
  /** Informa que um quadro foi desenhado, para o contador de fps. */
  countFrame(): void;
}

const HOUR = 3_600_000;

/** Atalhos de teste, visíveis só com `?debug=1`. */
export function createDebugPanel(root: HTMLElement, game: Game): DebugPanel {
  const fps = el('span', '', '0 fps');
  const tools: readonly [string, () => void][] = [
    [
      '+100 mil de dinheiro',
      () => {
        game.grant({ coins: 100_000 });
      },
    ],
    [
      '+100 gemas',
      () => {
        game.grant({ gems: 100 });
      },
    ],
    [
      '+1 nível',
      () => {
        game.skipLevel();
      },
    ],
    [
      'Baú na vila',
      () => {
        game.spawnChest();
      },
    ],
    [
      '+1min',
      () => {
        game.skipTime(HOUR / 60);
      },
    ],
    [
      '+1h',
      () => {
        game.skipTime(HOUR);
      },
    ],
    [
      '+8h',
      () => {
        game.skipTime(8 * HOUR);
      },
    ],
  ];
  const panel = el(
    'details',
    'debug',
    el('summary', '', 'Depuração ', fps),
    el('div', 'stack', ...tools.map(([label, run]) => button({ label, run }))),
  );
  root.append(panel);

  let frames = 0;
  window.setInterval(() => {
    fps.textContent = `${frames} fps`;
    frames = 0;
  }, 1000);
  return {
    countFrame() {
      frames++;
    },
  };
}
