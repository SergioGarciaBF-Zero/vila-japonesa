import type { PixelImage } from '../art/raster';
import { toCanvas, type SpriteStore } from '../art/sprites';
import { landPicture } from '../art/sea';
import { roadPicture } from '../art/terrain';
import type { Editor } from '../core/editor';
import type { Game } from '../core/game';
import type { PurchaseProblem } from '../game/actions';
import type { Price } from '../game/bonus';
import type { BuildingDef } from '../game/catalog';
import { canPay, expansionCost } from '../game/expansion';
import type { RoadType } from '../game/road-types';
import { tutorialStep } from '../game/tutorial';
import type { Tile } from '../iso/coords';
import { closeAction, openDialog, type OpenDialog } from './dialogs';
import { amount, cardPicture, el, iconImage } from './dom';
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

/** Primeiro o que já dá para construir, do mais novo ao mais antigo; depois, o que vem a seguir. */
function byInterest(level: number): (a: BuildingDef, b: BuildingDef) => number {
  return (a, b) => {
    const isLocked = a.level > level;
    if (isLocked !== b.level > level) return isLocked ? 1 : -1;
    return isLocked ? a.level - b.level : b.level - a.level;
  };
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

  // São muitos cartões: cada desenho só é gerado quando está para aparecer.
  const pending = new Map<Element, string>();
  let observer: IntersectionObserver | null = null;
  const watchPictures = (list: HTMLElement): void => {
    observer = new IntersectionObserver(
      (entries, self) => {
        for (const { isIntersecting, target } of entries) {
          const defId = pending.get(target);
          if (!isIntersecting || defId === undefined) continue;
          self.unobserve(target);
          pending.delete(target);
          const { image, url } = sprites.get(defId);
          target.replaceWith(cardPicture(image, url));
        }
      },
      { root: list, rootMargin: '50% 0px' },
    );
  };
  const buildingImage = (def: BuildingDef): HTMLElement => {
    const width = (def.footprint[0] + def.footprint[1]) * 16;
    const picture = cardPicture({ width, height: width });
    pending.set(picture, def.id);
    observer?.observe(picture);
    return picture;
  };

  const terrainUrls = new Map<string, string>();
  const terrainPicture = (name: string, create: () => PixelImage): HTMLElement => {
    const image = create();
    const url = terrainUrls.get(name) ?? toCanvas(image).toDataURL();
    terrainUrls.set(name, url);
    return cardPicture(image, url);
  };

  const itemCard = (def: BuildingDef): HTMLElement => {
    const problem = game.problemWith(def.id);
    const card = el(
      'button',
      'card',
      buildingImage(def),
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
    picture: HTMLElement,
    title: string,
    text: string,
    price: readonly HTMLElement[],
    run: () => void,
  ): HTMLButtonElement => {
    const card = el(
      'button',
      'card',
      picture,
      el('strong', '', title),
      price.length > 0 && el('span', 'card-price', ...price),
      el('small', '', text),
    );
    card.type = 'button';
    card.addEventListener('click', run);
    return card;
  };

  const roadCard = (type: RoadType): HTMLElement => {
    const isLocked = type.level > game.state.level;
    const card = actionCard(
      terrainPicture(type.id, () => roadPicture(type.art)),
      type.name,
      isLocked ? `Nível ${type.level}` : 'Preço por tile',
      [amount('coin', formatNumber(type.cost), 'Preço por tile')],
      () => {
        editor.startRoad(type.id);
      },
    );
    card.disabled = isLocked;
    card.classList.toggle('is-locked', isLocked);
    card.classList.toggle('is-unavailable', !isLocked && game.state.coins < type.cost);
    return card;
  };

  const landCards = (): HTMLElement[] => {
    const cost = expansionCost(game.city);
    const land = actionCard(
      terrainPicture('land', () => landPicture(false)),
      'Novo terreno',
      'Um bloco de 8x8 tiles, encostado na ilha.',
      priceNodes(cost),
      () => {
        editor.startExpanding();
      },
    );
    land.classList.toggle('is-unavailable', !canPay(game.state, cost));
    return [
      ...game.data.roads.map(roadCard),
      land,
      actionCard(
        terrainPicture('island', () => landPicture(true)),
        'Ilhas',
        'Visite suas ilhas ou compre outra.',
        [],
        () => {
          editor.cancel();
          openIslands();
        },
      ),
    ];
  };

  const show = (): void => {
    const step = tutorialStep(game.state, game.catalog);
    // No tutorial, a loja já abre na aba do passo atual.
    if (step === 'house' || step === 'business') activeTab = step;
    if (step === 'road') activeTab = 'land';
    const list = el('div', 'cards');
    watchPictures(list);
    const tabs = el('div', 'tabs');
    tabs.setAttribute('role', 'tablist');
    const selectTab = (id: TabId): void => {
      activeTab = id;
      for (const tab of tabs.children) {
        tab.setAttribute('aria-selected', String((tab as HTMLElement).dataset['tab'] === id));
      }
      observer?.disconnect();
      pending.clear();
      const cards =
        id === 'land'
          ? landCards()
          : game.catalog.items
              .filter((def) => def.type === id)
              .sort(byInterest(game.state.level))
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
        observer?.disconnect();
        pending.clear();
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
