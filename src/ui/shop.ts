import type { PixelImage } from '../art/raster';
import { toCanvas, type SpriteStore } from '../art/sprites';
import { groundAt } from '../art/ground-art';
import { roadPicture } from '../art/terrain';
import { islandPicture, terrainPicture } from '../art/wilds';
import type { Editor } from '../core/editor';
import type { Game } from '../core/game';
import type { PurchaseProblem } from '../game/actions';
import { islandBonus, type Price } from '../game/bonus';
import { getBuildingDef, type BuildingDef } from '../game/catalog';
import { buildingArea, createCity, landBounds, type City } from '../game/city';
import { canPay, expansionCost, islandCost } from '../game/expansion';
import { cityPopulation } from '../game/production';
import type { RoadType } from '../game/road-types';
import type { Terrain } from '../game/terrains';
import { tutorialStep } from '../game/tutorial';
import { CHUNK_SIZE } from '../core/config';
import { tileKey, type Tile } from '../iso/coords';
import { surfaceMap } from '../render/ground';
import { closeAction, openDialog, type OpenDialog } from './dialogs';
import { amount, cardPicture, el, iconImage } from './dom';
import { formatDuration, formatNumber, plural } from './format';

type TabId = 'house' | 'business' | 'decoration' | 'road' | 'terrain' | 'island';

const TABS: readonly { readonly id: TabId; readonly label: string }[] = [
  { id: 'house', label: 'Casas' },
  { id: 'business', label: 'Empreendimentos' },
  { id: 'decoration', label: 'Decoração' },
  { id: 'road', label: 'Ruas' },
  { id: 'terrain', label: 'Expansão' },
  { id: 'island', label: 'Ilhas' },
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
): { update(): void; open(tab: TabId): void } {
  let open: OpenDialog | null = null;
  let activeTab: TabId = 'house';
  /** Aba pedida por outro botão da tela, que vale só para a próxima abertura. */
  let requestedTab: TabId | null = null;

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

  // Ruas, terrenos e ilhas: desenhados uma vez só, enquanto não mudarem.
  const pictures = new WeakMap<object, { image: PixelImage; url: string }>();
  const drawnPicture = (source: object, create: () => PixelImage): HTMLElement => {
    let picture = pictures.get(source);
    if (!picture) {
      const image = create();
      picture = { image, url: toCanvas(image).toDataURL() };
      pictures.set(source, picture);
    }
    return cardPicture(picture.image, picture.url);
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
      drawnPicture(type, () => roadPicture(type.art)),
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

  const terrainCard = (terrain: Terrain): HTMLElement => {
    const isLocked = terrain.level > game.state.level;
    const cost = expansionCost(game.city, terrain.priceFactor);
    const card = actionCard(
      drawnPicture(terrain, () => terrainPicture(terrain.art)),
      terrain.name,
      isLocked ? `Nível ${terrain.level}` : terrain.description,
      priceNodes(cost),
      () => {
        editor.startExpanding(terrain.id);
      },
    );
    card.disabled = isLocked;
    card.classList.toggle('is-locked', isLocked);
    card.classList.toggle('is-unavailable', !isLocked && !canPay(game.state, cost));
    return card;
  };

  /** Miniatura de uma ilha, com terrenos, ruas e construções. */
  const cityPicture = (city: City): PixelImage => {
    const { col, row, cols, rows } = landBounds(city);
    const built = new Map(
      city.buildings.flatMap((building) => {
        const { type } = getBuildingDef(game.catalog, building.defId);
        const area = buildingArea(game.catalog, building);
        return Array.from(
          { length: area.cols * area.rows },
          (_, i) =>
            [
              tileKey(area.col + (i % area.cols), area.row + Math.floor(i / area.cols)),
              type,
            ] as const,
        );
      }),
    );
    const surfaces = surfaceMap(city, game.data.terrains);
    const blocks = {
      col: col / CHUNK_SIZE,
      row: row / CHUNK_SIZE,
      cols: cols / CHUNK_SIZE,
      rows: rows / CHUNK_SIZE,
    };
    return islandPicture(blocks, (c, r) => {
      const key = tileKey(c, r);
      return built.get(key) ?? (city.roads.has(key) ? 'road' : groundAt(surfaces, c, r).kind);
    });
  };

  const islandCards = (): HTMLElement[] => {
    const { state, catalog, data } = game;
    const bonusText = (index: number): string => {
      const bonus = Math.round(islandBonus(index) * 100);
      return bonus > 0 ? `Tudo rende +${bonus}%.` : '';
    };
    const owned = state.cities.map((city, index) => {
      const isHere = index === state.activeCity;
      const card = actionCard(
        drawnPicture(city, () => cityPicture(city)),
        `Ilha ${index + 1}`,
        [
          `${plural(city.buildings.length, 'construção', 'construções')}, ` +
            `${plural(cityPopulation(city, catalog).total, 'habitante', 'habitantes')}.`,
          bonusText(index),
        ].join(' '),
        [],
        () => {
          game.visitIsland(index);
        },
      );
      card.append(
        el('span', isHere ? 'card-here' : 'card-go', isHere ? 'Você está aqui' : 'Visitar'),
      );
      card.disabled = isHere;
      return card;
    });

    const cost = islandCost(state);
    const unlockLevel = data.levels.features.islands;
    const isLocked = state.level < unlockLevel;
    const name = `Ilha ${state.cities.length + 1}`;
    const next = actionCard(
      drawnPicture(islandCards, () => cityPicture(createCity())),
      name,
      `Terra nova, com habitantes próprios. ${bonusText(state.cities.length)}`,
      priceNodes(cost),
      () => {
        openDialog(root, {
          title: `Comprar a ${name}?`,
          body: [`Ela custa ${plural(cost.coins, 'moeda', 'moedas')}, e você vai direto para lá.`],
          actions: [
            closeAction('Agora não'),
            {
              label: 'Comprar',
              icon: 'coin',
              style: 'primary',
              run: () => {
                game.buyIsland();
              },
            },
          ],
        });
      },
    );
    const isAffordable = canPay(state, cost);
    if (isLocked) next.append(el('small', 'card-lock', iconImage('lock'), `Nível ${unlockLevel}`));
    else if (!isAffordable) {
      const missing = plural(Math.ceil(cost.coins - state.coins), 'moeda', 'moedas');
      next.append(el('small', 'card-problem', `faltam ${missing}`));
    }
    next.disabled = isLocked || !isAffordable;
    next.classList.toggle('is-locked', isLocked);
    next.classList.toggle('is-unavailable', !isLocked && !isAffordable);
    return [...owned, next];
  };

  const buildingCards = (type: BuildingDef['type']): HTMLElement[] =>
    game.catalog.items
      .filter((def) => def.type === type)
      .sort(byInterest(game.state.level))
      .map(itemCard);
  const cardsOf: Readonly<Record<TabId, () => HTMLElement[]>> = {
    house: () => buildingCards('house'),
    business: () => buildingCards('business'),
    decoration: () => buildingCards('decoration'),
    road: () => game.data.roads.map(roadCard),
    terrain: () => game.data.terrains.map(terrainCard),
    island: islandCards,
  };

  const show = (): void => {
    const step = tutorialStep(game.state, game.catalog);
    // No tutorial, a loja já abre na aba do passo atual.
    if (step === 'house' || step === 'business') activeTab = step;
    if (step === 'road') activeTab = 'road';
    activeTab = requestedTab ?? activeTab;
    requestedTab = null;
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
      list.replaceChildren(...cardsOf[id]());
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
    open(tab) {
      requestedTab = tab;
      if (open) open.close();
      editor.chooseTool('build');
    },
    update() {
      const isShopping = editor.mode.kind === 'shop';
      if (isShopping && !open) show();
      else if (!isShopping && open) open.close();
    },
  };
}
