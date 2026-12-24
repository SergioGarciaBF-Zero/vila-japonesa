import type { Game } from '../core/game';
import { islandBonus } from '../game/bonus';
import { canPay, islandCost } from '../game/expansion';
import { cityPopulation } from '../game/production';
import { closeAction, openDialog } from './dialogs';
import { button, el } from './dom';
import { formatNumber, plural } from './format';

/** Lista de ilhas, para visitar ou comprar a próxima. */
export function openIslands(root: HTMLElement, game: Game): void {
  const { state, catalog, data } = game;
  const unlockLevel = data.levels.features.islands;
  const cost = islandCost(state);
  const nextBonus = Math.round(islandBonus(state.cities.length) * 100);
  const isLocked = state.level < unlockLevel;

  const go = (action: () => void) => (): void => {
    dialog.close();
    action();
  };
  const islands = state.cities.map((city, index) => {
    const isHere = index === state.activeCity;
    const bonus = Math.round(islandBonus(index) * 100);
    return el(
      'div',
      'mission',
      el('strong', '', `Ilha ${index + 1}`),
      el(
        'span',
        '',
        `${plural(city.buildings.length, 'construção', 'construções')}, ` +
          plural(cityPopulation(city, catalog).total, 'habitante', 'habitantes') +
          (bonus > 0 ? `, rende +${bonus}%` : ''),
      ),
      button({
        label: isHere ? 'Você está aqui' : 'Visitar',
        isDisabled: isHere,
        run: go(() => {
          game.visitIsland(index);
        }),
      }),
    );
  });
  const dialog = openDialog(root, {
    title: 'Ilhas',
    body: [
      el(
        'div',
        'missions',
        ...islands,
        el(
          'div',
          'mission',
          el('strong', '', `Ilha ${state.cities.length + 1}`),
          el('span', '', `Terra nova, com habitantes próprios. Tudo rende +${nextBonus}%.`),
          button({
            label: isLocked
              ? `Libera no nível ${unlockLevel}`
              : `Comprar por ${formatNumber(cost.coins)}`,
            icon: isLocked ? 'lock' : 'coin',
            style: 'primary',
            isDisabled: isLocked || !canPay(state, cost),
            run: go(() => {
              game.buyIsland();
            }),
          }),
        ),
      ),
    ],
    actions: [closeAction()],
  });
}
