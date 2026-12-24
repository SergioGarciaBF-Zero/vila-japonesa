import type { IconName } from '../art/icons';
import type { Game } from '../core/game';
import { cityPopulation } from '../game/production';
import { xpForNextLevel } from '../game/progression';
import { button, el, iconImage } from './dom';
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

export function createHud(
  root: HTMLElement,
  game: Game,
  openDaily: () => void,
  openIslands: () => void,
): { update(): void } {
  const level = el('span', 'counter-value');
  const xpBar = el('progress', 'xp-bar');
  const levelBox = el('div', 'counter', iconImage('star'), level, xpBar);
  const gift = button({ label: 'Presente', icon: 'gift', style: 'primary', run: openDaily });
  gift.classList.add('gift');
  const island = button({ label: 'Ilha 1', run: openIslands });
  island.classList.add('gift');
  const coins = createCounter('coin', 'Moedas');
  const gems = createCounter('gem', 'Gemas');
  const people = createCounter('person', 'Habitantes livres / total');
  root.append(levelBox, coins.element, gems.element, people.element, island, gift);

  const update = (): void => {
    const { state, city, catalog } = game;
    const { total, used } = cityPopulation(city, catalog);
    const needed = xpForNextLevel(state.level);
    level.textContent = String(state.level);
    xpBar.max = needed;
    xpBar.value = state.xp;
    levelBox.title = `Nível ${state.level}: ${formatNumber(state.xp)} de ${formatNumber(needed)} XP`;
    xpBar.setAttribute('aria-label', levelBox.title);
    gift.hidden = game.dailyGems === 0;
    island.hidden = state.cities.length < 2 && state.level < game.data.levels.features.islands;
    const islandName = `Ilha ${state.activeCity + 1}`;
    if (island.textContent !== islandName) island.textContent = islandName;
    coins.set(formatNumber(state.coins));
    gems.set(formatNumber(state.gems));
    people.set(`${formatNumber(Math.max(0, total - used))}/${formatNumber(total)}`);
  };
  update();
  return { update };
}
