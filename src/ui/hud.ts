import type { IconName } from '../art/icons';
import type { Game } from '../core/game';
import { cityPopulation } from '../game/production';
import { el, iconImage } from './dom';
import { formatNumber } from './format';

interface Counter {
  readonly element: HTMLElement;
  set(text: string): void;
}

function createCounter(icon: IconName, label: string): Counter {
  const value = el('span', 'counter-value');
  const element = el('div', 'counter', iconImage(icon), value);
  element.title = label;
  return {
    element,
    set(text) {
      if (value.textContent === text) return;
      value.textContent = text;
      element.setAttribute('aria-label', `${label}: ${text}`);
    },
  };
}

export function createHud(root: HTMLElement, game: Game): { update(): void } {
  const coins = createCounter('coin', 'Moedas');
  const gems = createCounter('gem', 'Gemas');
  const people = createCounter('person', 'Habitantes livres / total');
  root.append(coins.element, gems.element, people.element);

  const update = (): void => {
    const { state, city, catalog } = game;
    const { total, used } = cityPopulation(city, catalog);
    coins.set(formatNumber(state.coins));
    gems.set(formatNumber(state.gems));
    people.set(`${formatNumber(Math.max(0, total - used))}/${formatNumber(total)}`);
  };
  update();
  return { update };
}
