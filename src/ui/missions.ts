import type { Game } from '../core/game';
import {
  isMissionDone,
  missionProgress,
  SWAP_COST_GEMS,
  type ActiveMission,
  type Goal,
  type MissionReward,
} from '../game/missions';
import type { Catalog } from '../game/catalog';
import { closeAction, openDialog } from './dialogs';
import { amount, button, el } from './dom';
import { formatNumber, plural } from './format';

/** Texto da meta, sempre no imperativo: "Construa 2 casas". */
export function goalText({ kind, target, amount: count }: Goal, catalog: Catalog): string {
  switch (kind) {
    case 'build': {
      if (target === 'house') return `Construa ${plural(count, 'casa', 'casas')}`;
      if (target === 'business') {
        return `Construa ${plural(count, 'empreendimento', 'empreendimentos')}`;
      }
      if (target === 'decoration') return `Coloque ${plural(count, 'decoração', 'decorações')}`;
      const name = target === null ? null : (catalog.byId.get(target)?.name ?? target);
      if (name === null) return `Construa ${plural(count, 'construção', 'construções')}`;
      return count === 1 ? `Construa: ${name}` : `Construa ${formatNumber(count)}x: ${name}`;
    }
    case 'collect':
      return `Faça ${plural(count, 'coleta', 'coletas')}`;
    case 'earn':
      return `Ganhe ${plural(count, 'moeda', 'moedas')} em coletas`;
    case 'road':
      return `Abra ${plural(count, 'pedaço de rua', 'pedaços de rua')}`;
    case 'upgrade':
      return `Compre ${plural(count, 'estrela', 'estrelas')} para suas construções`;
    case 'expand':
      return `Compre ${plural(count, 'terreno novo', 'terrenos novos')}`;
    case 'level':
      return `Chegue ao nível ${count}`;
    case 'population':
      return `Tenha ${plural(count, 'habitante', 'habitantes')}`;
  }
}

function rewardNodes({ coins, gems, xp }: MissionReward): HTMLElement[] {
  return [
    ...(coins > 0 ? [amount('cash', formatNumber(coins), 'Moedas')] : []),
    ...(gems > 0 ? [amount('gem', formatNumber(gems), 'Gemas')] : []),
    ...(xp > 0 ? [el('span', '', `${formatNumber(xp)} XP`)] : []),
  ];
}

/** Janela das missões. `update` deve ser chamado sempre que o jogo mudar. */
export function createMissions(root: HTMLElement, game: Game): { open(): void; update(): void } {
  const list = el('div', 'missions');
  let isOpen = false;
  let shown: unknown = null;

  const missionCard = (mission: ActiveMission, index: number): HTMLElement => {
    const { state, catalog } = game;
    const done = isMissionDone(state, catalog, mission);
    const progress = missionProgress(state, catalog, mission);
    const bar = el('progress', 'xp-bar');
    bar.max = mission.goal.amount;
    bar.value = progress;
    bar.setAttribute('aria-label', 'Andamento');
    const card = el(
      'div',
      'mission',
      el('strong', '', goalText(mission.goal, catalog)),
      el(
        'div',
        'mission-progress',
        bar,
        `${formatNumber(progress)}/${formatNumber(mission.goal.amount)}`,
      ),
      el(
        'div',
        'mission-row',
        el('div', 'reward', ...rewardNodes(mission.reward)),
        done
          ? button({
              label: 'Receber',
              style: 'primary',
              run: () => {
                game.claimMission(index);
              },
            })
          : button({
              label: `Trocar (${SWAP_COST_GEMS})`,
              icon: 'gem',
              isDisabled: state.gems < SWAP_COST_GEMS,
              run: () => {
                game.swapMission(index);
              },
            }),
      ),
    );
    card.classList.toggle('is-done', done);
    return card;
  };

  const update = (): void => {
    if (!isOpen || shown === game.state) return;
    shown = game.state;
    list.replaceChildren(...game.state.missions.active.map(missionCard));
  };

  return {
    update,
    open() {
      isOpen = true;
      shown = null;
      update();
      openDialog(root, {
        title: 'Missões',
        body: [list],
        actions: [closeAction()],
        onClose: () => {
          isOpen = false;
        },
      });
    },
  };
}
