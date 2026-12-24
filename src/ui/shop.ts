import type { SpriteStore } from '../art/sprites';
import type { Editor } from '../core/editor';
import type { Game } from '../core/game';
import { ROAD_COST, type PurchaseProblem } from '../game/actions';
import type { Price } from '../game/bonus';
import type { BuildingDef } from '../game/catalog';
import { canPay, expansionCost } from '../game/expansion';
import { tutorialStep } from '../game/tutorial';
import type { Tile } from '../iso/coords';
import { closeAction, openDialog, type OpenDialog } from './dialogs';
import { amount, el, iconImage } from './dom';
import { formatDuration, formatNumber, plural } from './format';

type TabId = 'house' | 'business' | 'decoration' | 'land';

const TABS: readonly { readonly id: TabId; readonly label: string }[] = [
  { id: 'house', label: 'Casas' },
  { id: 'business', label: 'Empreendimentos' },
  { id: 'decoration', label: 'Decoração' },
  { id: 'land', label: 'Ruas e terras' },
];

export function problemText(problem: PurchaseProblem): string {
  switch (problem.kind) {
    case 'level':
      return `libera no nível ${problem.level}`;
    case 'coins':
      return `faltam ${plural(problem.missing, 'moeda', 'moedas')}`;
    case 'gems':
      return `faltam ${plural(problem.missing, 'gema', 'gemas')}`;
    case 'people':
      return `faltam ${plural(problem.missing, 'habitante livre', 'habitantes livres')}`;
  }
}

function priceNodes({ coins, gems }: Price): HTMLElement[] {
  return [
    ...(coins > 0 ? [amount('coin', formatNumber(coins), 'Preço em moedas')] : []),
    ...(gems > 0 ? [amount('gem', formatNumber(gems), 'Preço em gemas')] : []),
  ];
}

/** Janela da loja. Abre e fecha conforme o modo do editor. */
export function createShop(
  root: HTMLElement,
  game: Game,
  editor: Editor,
  sprites: SpriteStore,
  centerTile: () => Tile,
  openIslands: () => void,
): { update(): void } {
  let open: OpenDialog | null = null;
  let activeTab: TabId = 'house';

  const itemCard = (def: BuildingDef): HTMLElement => {
    const problem = game.problemWith(def.id);
    const picture = el('img', 'card-picture');
    picture.src = sprites.get(def.id).url;
    picture.alt = '';
    const card = el(
      'button',
      'card',
      picture,
      el('strong', '', def.name),
      el('span', 'card-price', ...priceNodes(def.cost)),
      def.income > 0 &&
        el(
          'small',
          '',
          `Rende ${formatNumber(def.income)} a cada ${formatDuration(def.cycleSeconds * 1000)}`,
        ),
      def.bonus &&
        el(
          'small',
          '',
          `+${def.bonus.percent}% de rendimento a até ${plural(def.bonus.radius, 'tile', 'tiles')}`,
        ),
      def.population > 0 &&
        el('small', '', `+${plural(def.population, 'habitante', 'habitantes')}`),
      def.populationRequired > 0 &&
        el('small', '', `Precisa de ${plural(def.populationRequired, 'habitante', 'habitantes')}`),
      problem?.kind === 'level'
        ? el('small', 'card-lock', iconImage('lock'), `Nível ${problem.level}`)
        : problem && el('small', 'card-problem', problemText(problem)),
    );
    card.type = 'button';
    const isLocked = problem?.kind === 'level';
    card.disabled = isLocked;
    card.classList.toggle('is-locked', isLocked);
    card.classList.toggle('is-unavailable', problem !== null && !isLocked);
    card.addEventListener('click', () => {
      editor.startPlacing(def.id, centerTile());
    });
    return card;
  };

  const actionCard = (
    title: string,
    text: string,
    price: readonly HTMLElement[],
    run: () => void,
  ): HTMLElement => {
    const card = el(
      'button',
      'card',
      el('strong', '', title),
      price.length > 0 && el('span', 'card-price', ...price),
      el('small', '', text),
    );
    card.type = 'button';
    card.addEventListener('click', run);
    return card;
  };

  const landCards = (): HTMLElement[] => {
    const cost = expansionCost(game.city);
    const land = actionCard(
      'Novo terreno',
      'Um bloco de 8x8 tiles, encostado na ilha.',
      priceNodes(cost),
      () => {
        editor.startExpanding();
      },
    );
    land.classList.toggle('is-unavailable', !canPay(game.state, cost));
    return [
      actionCard(
        'Rua',
        'Construções só rendem encostadas em uma rua.',
        [amount('coin', String(ROAD_COST), 'Preço por tile')],
        () => {
          editor.startRoad();
        },
      ),
      land,
      actionCard('Ilhas', 'Visite suas ilhas ou compre outra.', [], () => {
        editor.cancel();
        openIslands();
      }),
    ];
  };

  const show = (): void => {
    const step = tutorialStep(game.state, game.catalog);
    // No tutorial, a loja já abre na aba do passo atual.
    if (step === 'house' || step === 'business') activeTab = step;
    if (step === 'road') activeTab = 'land';
    const list = el('div', 'cards');
    const tabs = el('div', 'tabs');
    tabs.setAttribute('role', 'tablist');
    const selectTab = (id: TabId): void => {
      activeTab = id;
      for (const tab of tabs.children) {
        tab.setAttribute('aria-selected', String((tab as HTMLElement).dataset['tab'] === id));
      }
      const cards =
        id === 'land'
          ? landCards()
          : game.catalog.items
              .filter((def) => def.type === id)
              .sort((a, b) => a.level - b.level)
              .map(itemCard);
      list.replaceChildren(...cards);
      list.scrollTop = 0;
    };
    for (const { id, label } of TABS) {
      const tab = el('button', 'button tab', label);
      tab.type = 'button';
      tab.dataset['tab'] = id;
      tab.setAttribute('role', 'tab');
      tab.addEventListener('click', () => {
        selectTab(id);
      });
      tabs.append(tab);
    }
    selectTab(activeTab);
    open = openDialog(root, {
      title: 'Construir',
      className: 'shop',
      body: [tabs, list],
      actions: [closeAction()],
      onClose: () => {
        open = null;
        if (editor.mode.kind === 'shop') editor.cancel();
      },
    });
  };

  return {
    update() {
      const isShopping = editor.mode.kind === 'shop';
      if (isShopping && !open) show();
      else if (!isShopping && open) open.close();
    },
  };
}
