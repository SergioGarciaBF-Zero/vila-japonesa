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
import { isLandmark } from '../game/landmarks';
import { canPay, expansionCost, islandCost } from '../game/expansion';
import { cityPopulation } from '../game/production';
import type { RoadType } from '../game/road-types';
import { getTerrain, surfaceLabel, type Terrain } from '../game/terrains';
import { tutorialStep } from '../game/tutorial';
import { CHUNK_SIZE } from '../core/config';
import { tileKey, type Tile } from '../iso/coords';
import { surfaceMap } from '../render/ground';
import { closeAction, openDialog, type OpenDialog } from './dialogs';
import { amount, cardPicture, el, iconImage, padKey } from './dom';
import { toUnits } from './skin';
import { createTooltip } from './tooltip';
import { formatDuration, formatNumber, money, plural } from './format';

type TabId = 'house' | 'business' | 'decoration' | 'plant' | 'road' | 'terrain' | 'island';

const TABS: readonly { readonly id: TabId; readonly label: string }[] = [
  { id: 'house', label: 'Casas' },
  { id: 'business', label: 'Empreendimentos' },
  { id: 'decoration', label: 'Decoração' },
  { id: 'plant', label: 'Vegetação' },
  { id: 'road', label: 'Caminhos' },
  { id: 'terrain', label: 'Expansão' },
  { id: 'island', label: 'Ilhas' },
];

export function problemText(problem: PurchaseProblem): string {
  switch (problem.kind) {
    case 'level':
      return `libera no nível ${problem.level}`;
    case 'coins':
      return `faltam ${money(problem.missing)}`;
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
    ...(coins > 0 ? [amount('cash', formatNumber(coins), 'Preço em dinheiro')] : []),
    ...(gems > 0 ? [amount('gem', formatNumber(gems), 'Preço em gemas')] : []),
  ];
}

interface Drawing {
  readonly image: { readonly width: number; readonly height: number };
  readonly url: string;
}

interface CardOptions {
  readonly picture: HTMLElement;
  readonly title: string;
  readonly price?: readonly HTMLElement[];
  /** Nível exigido, só enquanto o item está bloqueado. */
  readonly lockLevel?: number;
  /** Falta dinheiro. */
  readonly isShort?: boolean;
}

/** Movimento da roda, em pixels, a partir do qual ele é um clique inteiro de um mouse comum. */
const WHEEL_CLICK = 50;

/**
 * Cada clique da roda anda uma linha. Sem isso, a lista, que só para em linha cheia, voltaria para
 * onde estava, porque um clique é menor que um cartão.
 */
function scrollByRow(list: HTMLElement): void {
  let target: number | null = null;
  let rest = 0;
  list.addEventListener('scrollend', () => {
    target = null;
  });
  list.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || event.deltaY === 0) return;
      event.preventDefault();
      const rows = [
        ...new Set([...list.children].map((card) => (card as HTMLElement).offsetTop)),
      ].map((top, _, [first = 0]) => top - first);
      const [, step = 0] = rows;
      if (step === 0) return;
      const isLine = event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL;
      const isClick = isLine || Math.abs(event.deltaY) >= WHEEL_CLICK;
      // Em um touchpad, os movimentos são pequenos e se somam.
      if (Math.sign(rest) !== Math.sign(event.deltaY)) rest = 0;
      rest += event.deltaY;
      if (!isClick && Math.abs(rest) < step / 3) return;
      rest = 0;
      const last = Math.max(0, rows.length - 2);
      const from = target ?? Math.round(list.scrollTop / step);
      target = Math.min(last, Math.max(0, from + Math.sign(event.deltaY)));
      const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      list.scrollTo({ top: rows[target] ?? 0, behavior: isCalm ? 'auto' : 'smooth' });
    },
    { passive: false },
  );
}

/**
 * Marca um cartão que não pode ser usado. Não é `disabled`: assim o controle ainda passa por ele,
 * para o jogador ver o que vem pela frente.
 */
function block(card: HTMLElement): void {
  card.ariaDisabled = 'true';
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
  const tooltip = createTooltip(root);
  let activeTab: TabId = 'house';
  /** Aba pedida por outro botão da tela, que vale só para a próxima abertura. */
  let requestedTab: TabId | null = null;

  // São muitos cartões: cada desenho só é gerado quando está para aparecer, já com o espaço que
  // o cartão deixou para ele.
  const pending = new Map<Element, () => Drawing>();
  let observer: IntersectionObserver | null = null;
  const watchPictures = (list: HTMLElement): void => {
    observer = new IntersectionObserver(
      (entries, self) => {
        for (const { isIntersecting, target } of entries) {
          const draw = pending.get(target);
          if (!isIntersecting || !draw) continue;
          self.unobserve(target);
          pending.delete(target);
          const space = {
            width: toUnits(target.clientWidth),
            height: toUnits(target.clientHeight),
          };
          const { image, url } = draw();
          target.append(cardPicture(image, url, space));
        }
      },
      { root: list, rootMargin: '50% 0px' },
    );
  };
  const pictureBox = (draw: () => Drawing): HTMLElement => {
    const box = el('span', 'card-art');
    pending.set(box, draw);
    observer?.observe(box);
    return box;
  };

  // Ruas, terrenos e ilhas: desenhados uma vez só, enquanto não mudarem.
  const pictures = new WeakMap<object, Drawing>();
  const drawnPicture = (source: object, create: () => PixelImage): HTMLElement =>
    pictureBox(() => {
      let picture = pictures.get(source);
      if (!picture) {
        const image = create();
        picture = { image, url: toCanvas(image).toDataURL() };
        pictures.set(source, picture);
      }
      return picture;
    });

  /** Um cartão: o desenho e, embaixo ou ao lado, os textos. */
  const createCard = (
    { picture, title, price = [], lockLevel, isShort = false }: CardOptions,
    ...lines: (HTMLElement | false | null)[]
  ): HTMLButtonElement => {
    const isLocked = lockLevel !== undefined;
    const lock = isLocked && el('span', 'card-lock', iconImage('lock'), `Nível ${lockLevel}`);
    const cost = price.length > 0 && el('span', 'card-price', ...price);
    if (cost && isShort) cost.classList.add('card-problem');
    const card = el(
      'button',
      'card',
      picture,
      el('span', 'card-text', el('strong', '', title), cost, ...lines),
      lock,
    );
    card.type = 'button';
    if (isLocked) block(card);
    // Vem antes dos outros ouvintes: um cartão bloqueado não faz nada.
    card.addEventListener(
      'click',
      (event) => {
        if (card.ariaDisabled === 'true') event.stopImmediatePropagation();
      },
      { capture: true },
    );
    card.classList.toggle('is-locked', isLocked);
    card.classList.toggle('is-unavailable', !isLocked && isShort);
    return card;
  };

  const itemCard = (def: BuildingDef): HTMLElement => {
    const problem = game.problemWith(def.id);
    const { income, cycleSeconds, buildSeconds, bonus, population, populationRequired } = def;
    const duration = formatDuration(cycleSeconds * 1000);
    const people = population > 0 ? `+${formatNumber(population)}` : `Exige ${populationRequired}`;
    const peopleLine =
      population + populationRequired > 0 && el('small', 'card-line', iconImage('person'), people);
    const isPeopleShort = problem?.kind === 'people';
    const biome = def.onlyOn === null ? null : surfaceLabel(game.data.terrains, def.onlyOn);
    // Sem nenhum bloco do bioma nesta ilha, o cartão avisa em vermelho.
    const hasBiome = [...game.city.chunks.values()].some(
      (id) => getTerrain(game.data.terrains, id).art.surface === def.onlyOn,
    );
    if (peopleLine && isPeopleShort) peopleLine.classList.add('card-problem');
    const card = createCard(
      {
        picture: pictureBox(() => sprites.get(def.id)),
        title: def.name,
        price: priceNodes(def.cost),
        isShort: problem?.kind === 'coins' || problem?.kind === 'gems',
        ...(problem?.kind === 'level' && { lockLevel: problem.level }),
      },
      income > 0 && el('small', 'card-line', `+${formatNumber(income)} / ${duration}`),
      peopleLine,
      biome !== null &&
        el('small', hasBiome ? 'card-line' : 'card-line card-problem', `Só em ${biome}`),
      bonus && el('small', 'card-line', `Bônus +${bonus.percent}%`),
      bonus && el('small', 'card-line', `Alcance ${plural(bonus.radius, 'tile', 'tiles')}`),
    );
    if (isPeopleShort) card.classList.add('is-unavailable');
    // Os cartões são curtos; o mouse em cima mostra as frases inteiras e o tempo da obra.
    const lines = [
      def.era && `Época: ${def.era.name}, ${def.era.years}`,
      biome !== null &&
        `Só pode ser plantada em ${biome}${hasBiome ? '' : ': compre um terreno em Expansão'}`,
      buildSeconds > 0
        ? `Tempo de construção: ${formatDuration(buildSeconds * 1000)}`
        : 'Fica pronta na hora',
      income > 0 && `Rende ${formatNumber(income)} a cada ${duration}`,
      population > 0 && `Traz ${plural(population, 'habitante', 'habitantes')}`,
      populationRequired > 0 &&
        `Precisa de ${plural(populationRequired, 'habitante', 'habitantes')}`,
      bonus && `+${bonus.percent}% de rendimento a até ${plural(bonus.radius, 'tile', 'tiles')}`,
      problem && problemText(problem),
    ].filter((line) => typeof line === 'string');
    card.setAttribute('aria-description', lines.join('; '));
    const showDetails = (event: PointerEvent): void => {
      if (event.pointerType !== 'mouse') return;
      tooltip.show(event.clientX, event.clientY, def.name, lines);
    };
    card.addEventListener('pointerenter', showDetails);
    card.addEventListener('pointermove', showDetails);
    card.addEventListener('pointerleave', tooltip.hide);
    // Com o controle, o balão acompanha o cartão escolhido.
    card.addEventListener('focus', () => {
      if (!document.body.classList.contains('using-gamepad')) return;
      const { right, top } = card.getBoundingClientRect();
      // O balão se afasta 20 pixels do ponto: assim ele começa na beira do cartão.
      tooltip.show(right - 20, top, def.name, lines);
    });
    card.addEventListener('blur', tooltip.hide);
    card.addEventListener('click', () => {
      editor.startPlacing(def.id, centerTile());
    });
    return card;
  };

  const lockOf = (level: number): { lockLevel?: number } =>
    level > game.state.level ? { lockLevel: level } : {};

  const roadCard = (type: RoadType): HTMLElement => {
    const ground = game.data.terrains
      .find((terrain) => terrain.art.surface === type.onlyOn)
      ?.name.toLowerCase();
    const card = createCard(
      {
        picture: drawnPicture(type, () => roadPicture(type.art)),
        title: type.name,
        price: [amount('cash', formatNumber(type.cost), 'Preço por tile')],
        isShort: game.state.coins < type.cost,
        ...lockOf(type.level),
      },
      el('small', '', ground ? `Só em ${ground}` : type.notOn ? 'Só em terra' : 'Preço por tile'),
    );
    card.addEventListener('click', () => {
      editor.startRoad(type.id);
    });
    return card;
  };

  const terrainCard = (terrain: Terrain): HTMLElement => {
    const cost = expansionCost(game.city, terrain.priceFactor);
    const card = createCard(
      {
        picture: drawnPicture(terrain, () => terrainPicture(terrain.art)),
        title: terrain.name,
        price: priceNodes(cost),
        isShort: !canPay(game.state, cost),
        ...lockOf(terrain.level),
      },
      el('small', '', terrain.description),
    );
    card.addEventListener('click', () => {
      editor.startExpanding(terrain.id);
    });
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
    const bonusLine = (index: number): HTMLElement | false => {
      const bonus = Math.round(islandBonus(index) * 100);
      return bonus > 0 && el('small', 'card-line', `Rende +${bonus}%`);
    };
    const owned = state.cities.map((city, index) => {
      const built = city.buildings.filter(({ id }) => !isLandmark(city, catalog, id)).length;
      const isHere = index === state.activeCity;
      const people = formatNumber(cityPopulation(city, catalog).total);
      const card = createCard(
        { picture: drawnPicture(city, () => cityPicture(city)), title: `Ilha ${index + 1}` },
        el('small', 'card-line', plural(built, 'construção', 'construções')),
        el('small', 'card-line', iconImage('person'), people),
        bonusLine(index),
        el('span', isHere ? 'card-here' : 'card-go', isHere ? 'Você está aqui' : 'Visitar'),
      );
      if (isHere) block(card);
      card.addEventListener('click', () => {
        game.visitIsland(index);
      });
      return card;
    });

    const cost = islandCost(state);
    const unlockLevel = data.levels.features.islands;
    const name = `Ilha ${state.cities.length + 1}`;
    const isAffordable = canPay(state, cost);
    const next = createCard(
      {
        picture: drawnPicture(islandCards, () => cityPicture(createCity())),
        title: name,
        price: priceNodes(cost),
        isShort: !isAffordable,
        ...lockOf(unlockLevel),
      },
      bonusLine(state.cities.length),
      el('small', 'card-line', 'Terra nova'),
    );
    if (!isAffordable) {
      const missing = Math.ceil(cost.coins - state.coins);
      next.title = `Faltam ${money(missing)}`;
      block(next);
    }
    next.addEventListener('click', () => {
      openDialog(root, {
        title: `Comprar a ${name}?`,
        body: [`Ela custa ${money(cost.coins)}, e você vai direto para lá.`],
        actions: [
          closeAction('Agora não'),
          {
            label: 'Comprar',
            icon: 'cash',
            style: 'primary',
            run: () => {
              game.buyIsland();
            },
          },
        ],
      });
    });
    return [...owned, next];
  };

  const buildingCards = (type: BuildingDef['type']): HTMLElement[] =>
    game.catalog.items
      .filter((def) => def.type === type && def.onlyOn === null)
      .sort(byInterest(game.state.level))
      .map(itemCard);
  /** A vegetação vem agrupada por bioma, na ordem dos terrenos. */
  const plantCards = (): HTMLElement[] =>
    game.data.terrains.flatMap(({ art }) =>
      game.catalog.items.filter((def) => def.onlyOn === art.surface).map(itemCard),
    );
  const cardsOf: Readonly<Record<TabId, () => HTMLElement[]>> = {
    house: () => buildingCards('house'),
    business: () => buildingCards('business'),
    decoration: () => buildingCards('decoration'),
    plant: plantCards,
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
    scrollByRow(list);
    const tabs = el('div', 'tabs');
    tabs.setAttribute('role', 'tablist');
    const selectTab = (id: TabId): void => {
      activeTab = id;
      for (const tab of tabs.children) {
        tab.setAttribute('aria-selected', String((tab as HTMLElement).dataset['tab'] === id));
      }
      observer?.disconnect();
      pending.clear();
      tooltip.hide();
      list.replaceChildren(...cardsOf[id]());
      list.scrollTop = 0;
    };
    // Virar o aparelho muda o espaço de cada desenho.
    const refresh = (): void => {
      const { scrollTop, scrollHeight } = list;
      selectTab(activeTab);
      list.scrollTop = (scrollTop / scrollHeight) * list.scrollHeight;
    };
    window.addEventListener('resize', refresh);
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
      body: [el('div', 'tab-bar', padKey('LB'), tabs, padKey('RB')), list],
      actions: [closeAction()],
      onClose: () => {
        open = null;
        tooltip.hide();
        window.removeEventListener('resize', refresh);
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
