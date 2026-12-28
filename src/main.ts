import { CURSORS } from './art/cursors';
import { tintAt } from './art/daylight';
import { PLAIN_LOOK, type Look } from './art/looks';
import { createSpriteStore, toCanvas } from './art/sprites';
import { GAME_NAME, SAVE_KEY } from './core/config';
import { loadGameData, type GameData } from './core/data';
import { Editor } from './core/editor';
import { Game, type GameEvent } from './core/game';
import type { ShortcutId } from './core/shortcuts';
import type { LoadedSave } from './core/save';
import { loadFrom, saveTo } from './core/storage';
import { fitsBiome, terrainAt } from './game/terrains';
import { getBuildingDef } from './game/catalog';
import {
  buildingAt,
  buildingArea,
  chunkOf,
  findBuilding,
  isLand,
  landBounds,
  touchesRoad,
  withChunk,
  type City,
} from './game/city';
import { expansionOptions } from './game/expansion';
import { buildingStatus, cityPopulation } from './game/production';
import { attachKeyboard } from './input/keyboard';
import { moveCursor } from './core/gamepad';
import { attachPadControls } from './input/pad-controls';
import { attachPointer } from './input/pointer';
import {
  createCamera,
  dragCamera,
  pinchZoom,
  screenToWorld,
  zoomCameraAt,
  type Camera,
  type ViewSize,
  visibleWorld,
  clampCamera,
  worldOrigin,
} from './iso/camera';
import { isLandmark, isUntouched } from './game/landmarks';
import { gridToWorld, worldToGrid, worldToGridExact, type Point, type Tile } from './iso/coords';
import { sortBackToFront } from './iso/sorting';
import { createEffects } from './render/effects';
import { watchViewport } from './render/viewport';
import { createWalkers } from './render/walkers';
import { createWorldRenderer, type SceneBuilding } from './render/world';
import { fitsGround, getRoadType, walkOnlyIds } from './game/road-types';
import { createDebugPanel } from './ui/debug';
import { openDialog, showFatalError } from './ui/dialogs';
import { el } from './ui/dom';
import { formatDuration, formatNumber, plural } from './ui/format';
import { createHud } from './ui/hud';
import { createMissions } from './ui/missions';
import { createToolbar } from './ui/panel';
import { downloadText, openSettings, saveFileName } from './ui/settings';
import { openDailyReward, showLevelUp } from './ui/rewards';
import { createShop } from './ui/shop';
import { installSkin } from './ui/skin';
import { createMusic } from './ui/music';
import { createSounds, type SoundName } from './ui/sounds';
import { createToasts } from './ui/toasts';
import { createTooltip } from './ui/tooltip';
import { createTutorial } from './ui/tutorial';

/** Folga entre o desenho escolhido e o painel, em pixels da página. */
const PANEL_GAP = 24;

/** Velocidade do teclado, em pixels CSS por segundo. */
const KEYBOARD_SPEED = 600;
/** Limite de tempo por quadro, para a câmera não saltar depois de uma pausa. */
const MAX_FRAME_SECONDS = 0.05;
/** Intervalo para concluir obras e ciclos e atualizar os tempos na tela. */
const TICK_MS = 500;
const AUTOSAVE_MS = 30_000;
/** Lado mínimo da área de toque dos balões, em pixels CSS. */
const TOUCH_TARGET = 44;
/** Tamanho aproximado do balão, em pixels lógicos. */
const BUBBLE_SIZE = 15;
/** Ritmo das animações ambiente. Poucos quadros por segundo combinam com pixel art e poupam bateria. */
const AMBIENT_MS = 100;
const CHEST_SIZE = 13;
/** Distância entre os pontos testados no caminho do mouse, em pixels lógicos. */
const HOVER_STEP = 8;

const EVENT_SOUNDS: Readonly<Partial<Record<GameEvent['type'], SoundName>>> = {
  collected: 'coin',
  placed: 'place',
  finished: 'finish',
  road: 'road',
  sold: 'sell',
  denied: 'denied',
  upgraded: 'upgrade',
  painted: 'tap',
  expanded: 'place',
  'level-up': 'level',
  'mission-ready': 'finish',
  'mission-claimed': 'gem',
  'chest-found': 'finish',
  chest: 'gem',
  daily: 'gem',
};

function requireElement<T extends HTMLElement>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector);
  if (!(element instanceof type)) {
    throw new Error(`Elemento "${selector}" não encontrado no index.html.`);
  }
  return element;
}

function isDialogOpen(): boolean {
  return document.querySelector('dialog[open]') !== null;
}

function requireContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Este navegador não oferece suporte a Canvas 2D.');
  return context;
}

function startGame(canvas: HTMLCanvasElement, data: GameData, save: LoadedSave | null): void {
  const { catalog } = data;
  const context = requireContext(canvas);
  const ui = requireElement('#ui', HTMLElement);
  const controls = requireElement('#controls', HTMLElement);
  const isDebugging = new URLSearchParams(location.search).get('debug') === '1';

  const game = new Game(data, Date.now, save);
  const editor = new Editor(game, onChange);
  const sprites = createSpriteStore(catalog, invalidate);
  const renderer = createWorldRenderer(
    sprites,
    (defId) => ['decoration', 'landmark'].includes(getBuildingDef(catalog, defId).type),
    data.roads,
    data.terrains,
    invalidate,
  );
  let bounds = landBounds(game.city);

  let view: ViewSize = { width: canvas.width, height: canvas.height };
  let camera: Camera | null = null;
  /** Posição do mouse; o tile destacado sob ele é recalculado a cada quadro. */
  let hover: Point | null = null;
  let pinchStartZoom = 1;
  /** O que o arrasto atual faz, quando não move o mapa. */
  let toolGesture: 'road' | 'collect' | 'preview' | null = null;
  /** Distância, em tiles, entre o ponteiro e o canto da prévia que está sendo arrastada. */
  let previewGrip: Tile = { col: 0, row: 0 };

  let frameRequest = 0;
  let lastFrameTime: number | null = null;

  /** Jogando com o controle, há um cursor próprio, que faz as vezes do mouse. */
  let isPadActive = false;
  /** Tile sob o cursor do controle, para saber quando ele mudou. */
  let padTile = '';

  const walkers = createWalkers(walkOnlyIds(data.roads));
  const effects = createEffects();
  const tooltip = createTooltip(ui);
  /** Quadro das animações ambiente; não anda se o jogador pediu menos movimento. */
  let ambientFrame = 0;
  /** Cor da luz no último desenho, para redesenhar quando ela mudar mesmo sem animação. */
  let lightDrawn = '';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let sceneBuildings: readonly SceneBuilding[] = [];
  let sceneBuildingsSource: unknown = null;
  let sceneRoads: unknown = null;
  let sceneHiddenId: number | null = null;

  /** Reordena as construções só quando a cidade muda ou uma delas entra em movimento. */
  function refreshBuildings(): void {
    const { city } = game;
    const { mode } = editor;
    const hiddenId = mode.kind === 'moving' ? mode.buildingId : null;
    if (
      city.buildings === sceneBuildingsSource &&
      city.roads === sceneRoads &&
      hiddenId === sceneHiddenId
    ) {
      return;
    }
    sceneBuildingsSource = city.buildings;
    sceneRoads = city.roads;
    sceneHiddenId = hiddenId;
    const visible = city.buildings
      .filter((building) => building.id !== hiddenId)
      .map((building): SceneBuilding => {
        const area = buildingArea(catalog, building);
        return {
          id: building.id,
          defId: building.defId,
          area,
          hasRoad: touchesRoad(city, area),
          isFloating: getBuildingDef(catalog, building.defId).onlyOn === 'water',
          look: { stars: building.stars, variant: building.variant, turn: building.turn },
          status: 'idle',
          buildProgress: 0,
        };
      });
    sceneBuildings = sortBackToFront(visible, (building) => building.area);
  }

  /** Atualiza o que muda com o tempo. Devolve se algo visível mudou. */
  function refreshStatuses(): boolean {
    const now = game.now();
    let hasChanged = false;
    const sources = new Map(game.city.buildings.map((building) => [building.id, building]));
    for (const item of sceneBuildings) {
      const building = sources.get(item.id);
      if (!building) continue;
      const def = getBuildingDef(catalog, building.defId);
      const status = buildingStatus(building, def, item.hasRoad, now);
      const { buildEndsAt } = building;
      const progress =
        buildEndsAt === null ? 1 : 1 - (buildEndsAt - now) / (def.buildSeconds * 1000);
      // Passos do tamanho de um pixel da barra: menos que isso não aparece.
      const buildProgress = Math.floor(Math.min(1, Math.max(0, progress)) * 22) / 22;
      if (status === item.status && buildProgress === item.buildProgress) continue;
      item.status = status;
      item.buildProgress = buildProgress;
      hasChanged = true;
    }
    return hasChanged;
  }

  /** O que estava na mão no último aviso, para agir só quando muda. */
  let placingId: string | null = null;
  /**
   * O bioma da vegetação escolhida pode estar longe: se a prévia nasceu fora da tela, ou atrás das
   * barras, o mapa vai até ela.
   */
  function showNewPlant(): void {
    const { mode, preview } = editor;
    const defId = mode.kind === 'placing' ? mode.defId : null;
    if (defId === placingId) return;
    placingId = defId;
    if (!camera || !preview || preview.check !== 'ok') return;
    if (getBuildingDef(catalog, preview.defId).onlyOn === null) return;
    const { col, row } = preview.area;
    const spot = gridToWorld(col + 0.5, row + 0.5);
    const { min, max } = visibleWorld(camera, view);
    const marginX = (max.x - min.x) / 5;
    const marginY = (max.y - min.y) / 4;
    const isInSight =
      spot.x > min.x + marginX &&
      spot.x < max.x - marginX &&
      spot.y > min.y + marginY &&
      spot.y < max.y - marginY;
    if (!isInSight) updateCamera((current) => ({ ...spot, zoom: current.zoom }));
  }

  /** A decoração escolhida no último aviso, para subir o mapa só quando ela muda. */
  let shownDecorationId: number | null = null;
  /** Se o painel da decoração escolhida cobre o desenho dela, a câmera a leva para cima dele. */
  function showAbovePanel(): void {
    const { mode } = editor;
    const id =
      mode.kind === 'idle' ? mode.selectedId : mode.kind === 'sell' ? mode.pendingId : null;
    if (id === shownDecorationId) return;
    shownDecorationId = id;
    const building = id === null ? null : findBuilding(game.city, id);
    if (!camera || !building || !isDecoration(building.defId)) return;
    const panel = toolbar.panelBox();
    if (!panel) return;
    // Do pixel da página para o pixel do aparelho, em que a câmera trabalha.
    const frame = canvas.getBoundingClientRect();
    const ratio = canvas.width / frame.width;
    const area = buildingArea(catalog, building);
    const sprite = sprites.get(building.defId, {
      stars: building.stars,
      variant: building.variant,
      turn: building.turn,
    });
    const anchor = gridToWorld(area.col + area.cols, area.row + area.rows);
    const origin = worldOrigin(camera, view);
    const left = origin.x + (anchor.x - sprite.anchorX) * camera.zoom;
    const right = left + sprite.image.width * camera.zoom;
    const bottom = origin.y + anchor.y * camera.zoom;
    const limit = (panel.top - frame.top) * ratio - PANEL_GAP * ratio;
    const isBeside =
      right < (panel.left - frame.left) * ratio || left > (panel.right - frame.left) * ratio;
    if (isBeside || bottom <= limit) return;
    updateCamera((current) =>
      clampCamera({ ...current, y: current.y + (bottom - limit) / current.zoom }, bounds),
    );
  }

  function onChange(): void {
    showNewPlant();
    bounds = landBounds(game.city);
    refreshBuildings();
    refreshStatuses();
    hud.update();
    toolbar.update();
    showAbovePanel();
    shop.update();
    missions.update();
    tutorial.update();
    updateTooltip();
    invalidate();
  }

  /** Topo do marco da ilha no mundo, ou `null` se ela não tem um. */
  function peakY(): number | null {
    const { city } = game;
    const landmark = city.buildings.find(({ id }) => isLandmark(city, catalog, id));
    if (!landmark) return null;
    const { col, row, cols, rows } = buildingArea(catalog, landmark);
    return gridToWorld(col + cols, row + rows).y - sprites.get(landmark.defId).height;
  }

  function worldAt(current: Camera, position: Point): Point {
    return screenToWorld(current, view, position);
  }

  function tileAt(current: Camera, position: Point): Tile | null {
    const world = worldAt(current, position);
    const tile = worldToGrid(world.x, world.y);
    return isLand(game.city, tile) ? tile : null;
  }

  function isDecoration(defId: string): boolean {
    return getBuildingDef(catalog, defId).type === 'decoration';
  }

  /** Construção em um ponto do mundo. Um marco é paisagem: esconde o que está atrás e não reage. */
  function pickAt(world: Point): number | null {
    // O chão de uma decoração é sempre dela, mesmo com um prédio alto na frente.
    const owner = buildingAt(game.city, catalog, worldToGrid(world.x, world.y));
    if (owner && isDecoration(owner.defId)) return owner.id;
    const id = renderer.pickBuilding(sceneBuildings, world);
    return id === null || isLandmark(game.city, catalog, id) ? null : id;
  }

  function hoverTile(current: Camera): Tile | null {
    if (!hover || editor.preview) return null;
    const tile = tileAt(current, hover);
    const owner = tile && buildingAt(game.city, catalog, tile);
    return owner && isLandmark(game.city, catalog, owner.id) ? null : tile;
  }

  /** Construção debaixo do mouse, quando um toque nela faria algo. */
  function hoverBuilding(current: Camera): number | null {
    const canPick = ['idle', 'sell', 'pick-move'].includes(editor.mode.kind);
    if (!hover || !canPick || editor.isRoadView) return null;
    return pickAt(worldAt(current, hover));
  }

  /** Mostra quanto falta para a obra debaixo do mouse terminar. */
  function updateTooltip(): void {
    const id = camera && !isDialogOpen() ? hoverBuilding(camera) : null;
    const building = id === null ? null : findBuilding(game.city, id);
    const left = (building?.buildEndsAt ?? 0) - game.now();
    if (!hover || !building || left <= 0) {
      tooltip.hide();
      return;
    }
    const ratio = canvas.clientWidth / canvas.width;
    const { name } = getBuildingDef(catalog, building.defId);
    tooltip.show(hover.x * ratio, hover.y * ratio, name, [
      `Em obra: faltam ${formatDuration(left)}`,
    ]);
  }

  /** Quanto falta, em pixels do mundo, para algo de `size` pixels ter o tamanho de um dedo. */
  function touchMargin(current: Camera, size: number): number {
    const cssSize = (size * current.zoom) / window.devicePixelRatio;
    const margin = Math.max(0, (TOUCH_TARGET - cssSize) / 2);
    return (margin * window.devicePixelRatio) / current.zoom;
  }

  /** Baú visível nesta ilha. */
  function chestTile(): Tile | null {
    const { spot } = game.state.chest;
    return spot?.island === game.state.activeCity ? spot.tile : null;
  }

  function bubbleAt(current: Camera, position: Point): number | null {
    const margin = touchMargin(current, BUBBLE_SIZE);
    return renderer.pickBubble(sceneBuildings, worldAt(current, position), margin);
  }

  /**
   * Coleta o que está pronto debaixo do mouse, se o jogador ligou essa opção. `from` é onde
   * ele estava antes: um movimento rápido pula construções, e todo o caminho conta.
   */
  function collectUnderMouse(from: Point | null = hover): void {
    if (!camera || !hover || !from || !game.state.settings.isHoverCollect) return;
    if (editor.mode.kind !== 'idle' || editor.isRoadView || isDialogOpen()) return;
    const { x, y } = hover;
    const steps = Math.max(
      1,
      Math.ceil(Math.hypot(x - from.x, y - from.y) / (HOVER_STEP * camera.zoom)),
    );
    for (let i = 1; i <= steps; i++) {
      if (!sceneBuildings.some(({ status }) => status === 'ready')) return;
      const world = worldAt(camera, {
        x: from.x + ((x - from.x) * i) / steps,
        y: from.y + ((y - from.y) * i) / steps,
      });
      const bubbleId = renderer.pickBubble(sceneBuildings, world, 0);
      if (bubbleId !== null) game.collect(bubbleId);
      const buildingId = renderer.pickBuilding(sceneBuildings, world);
      if (buildingId !== null) game.collect(buildingId);
    }
  }

  /** Pede um redesenho. Várias chamadas no mesmo quadro geram um desenho só. */
  function invalidate(): void {
    if (frameRequest === 0 && !document.hidden) frameRequest = requestAnimationFrame(onFrame);
  }

  function updateCamera(update: (current: Camera) => Camera): void {
    if (!camera) return;
    const next = update(camera);
    if (next === camera) return;
    camera = next;
    if (isPadActive) followPadCursor();
    // O mapa andou debaixo do mouse parado.
    collectUnderMouse();
    updateTooltip();
    invalidate();
  }

  /** A prévia mostra o giro escolhido; ao mover, mantém as estrelas e a cor. */
  function previewLook(): Look {
    const { mode } = editor;
    const building = mode.kind === 'moving' ? findBuilding(game.city, mode.buildingId) : null;
    const { stars, variant } = building ?? PLAIN_LOOK;
    return { stars, variant, turn: editor.preview?.turn ?? 0 };
  }

  let expanded: { source: City; key: string; city: City } | null = null;
  /** A cidade na tela: com um bloco escolhido para comprar, ele já aparece no lugar. */
  function shownCity(): City {
    const { mode } = editor;
    const { city } = game;
    if (mode.kind !== 'expand' || !mode.chunk) return city;
    const key = `${mode.terrainId}:${mode.chunk.col},${mode.chunk.row}`;
    if (expanded?.source !== city || expanded.key !== key) {
      expanded = { source: city, key, city: withChunk(city, mode.chunk, mode.terrainId) };
    }
    return expanded.city;
  }

  /** Que chão serve para o que está na mão; `null` se não há nada para pôr no mapa. */
  function freeTileFilter(): ((tile: Tile) => boolean) | null {
    const { mode, preview } = editor;
    const { terrains } = game.data;
    if (mode.kind === 'road') {
      const type = getRoadType(game.data.roads, mode.typeId);
      return (tile) => fitsGround(type, terrainAt(game.city, terrains, tile)?.art.surface);
    }
    if (!preview) return null;
    const def = getBuildingDef(catalog, preview.defId);
    return ({ col, row }) => fitsBiome(game.city, terrains, def, { col, row, cols: 1, rows: 1 });
  }

  function draw(): void {
    if (!camera) return;
    const { mode, preview } = editor;
    const selectedId =
      mode.kind === 'idle' ? mode.selectedId : mode.kind === 'sell' ? mode.pendingId : null;
    const hoverId = hoverBuilding(camera);
    renderer.draw(context, {
      camera,
      view,
      city: shownCity(),
      buildings: sceneBuildings,
      // Sobre uma construção, o destaque é a base dela, e não um tile só.
      hoverTile: hoverId === null ? hoverTile(camera) : null,
      hoverId,
      selectedId,
      // Uma decoração escolhida ou debaixo do mouse aparece através do que a esconde.
      revealIds: [selectedId, hoverId].filter(
        (id): id is number =>
          id !== null && game.city.buildings.some((b) => b.id === id && isDecoration(b.defId)),
      ),
      frame: ambientFrame,
      walkers: walkers.sprites,
      hour: game.dayTime.hour,
      isRoadView: editor.isRoadView,
      isMoving: mode.kind === 'moving',
      effects: (drawImage) => {
        effects.draw(drawImage, performance.now());
      },
      chest: chestTile(),
      landOptions: mode.kind === 'expand' ? expansionOptions(game.city) : [],
      selectedChunk: mode.kind === 'expand' ? mode.chunk : null,
      preview: preview && {
        defId: preview.defId,
        look: previewLook(),
        area: preview.area,
        // Ao mover, a construção aparece inteira, como ao girar.
        isSolid: preview.isTurned || mode.kind === 'moving',
        isValid: preview.check === 'ok' && preview.problem === null,
        radius: getBuildingDef(catalog, preview.defId).bonus?.radius ?? null,
      },
      fitsTile: freeTileFilter(),
    });
    lightDrawn = tintAt(game.dayTime.hour).join();
    debug?.countFrame();
  }

  function onFrame(time: number): void {
    frameRequest = 0;
    const direction = keyboard.direction();
    if (direction.x !== 0 || direction.y !== 0) {
      const seconds =
        lastFrameTime === null ? 0 : Math.min(MAX_FRAME_SECONDS, (time - lastFrameTime) / 1000);
      const step = KEYBOARD_SPEED * window.devicePixelRatio * seconds;
      updateCamera((current) =>
        dragCamera(current, -direction.x * step, -direction.y * step, bounds),
      );
      lastFrameTime = time;
      invalidate();
    } else {
      lastFrameTime = null;
    }
    draw();
    if (effects.isActive(performance.now())) invalidate();
  }

  /** Resposta visual a uma ação, no lugar onde ela aconteceu. */
  function showEffect(event: GameEvent | null): void {
    if (!event) return;
    const now = performance.now();
    const building =
      'buildingId' in event && sceneBuildings.find(({ id }) => id === event.buildingId);
    if (!building) return;
    if (event.type === 'collected') {
      const gains = [
        { text: `+$${formatNumber(event.coins)}`, color: 'greenLight' },
        { text: `+${formatNumber(event.xp)} XP`, color: 'purpleLight' },
      ] as const;
      effects.float(renderer.topOf(building), gains, now);
      return;
    }
    const { col, row, cols, rows } = building.area;
    const corners = [
      gridToWorld(col, row + rows),
      gridToWorld(col + cols / 2, row + rows),
      gridToWorld(col + cols, row + rows),
      gridToWorld(col + cols, row + rows / 2),
      gridToWorld(col + cols, row),
    ];
    effects.burst(corners, event.type === 'placed' ? 'cream' : 'yellowLight', now);
  }

  const showToast = createToasts(requireElement('#top', HTMLElement));
  const showSettings = (): void => {
    openSettings(ui, game, showToast);
  };
  const isPad = (): boolean => isPadActive;
  const hud = createHud(
    requireElement('#hud', HTMLElement),
    game,
    () => {
      openDailyReward(ui, game);
    },
    () => {
      shop.open('island');
    },
    showSettings,
  );
  const missions = createMissions(ui, game);
  // A prévia nasce no centro da tela; com o controle, onde está o cursor.
  const shop = createShop(ui, game, editor, sprites, () => {
    if (!camera) return { col: 0, row: 0 };
    const { x, y } = isPadActive && hover ? worldAt(camera, hover) : camera;
    return worldToGrid(x, y);
  });
  ui.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('button')) sounds.play('tap');
  });
  const toolbar = createToolbar(controls, game, editor, isPad, [
    {
      label: 'Missões',
      icon: 'missions',
      shortcut: 'missions',
      badge: () => game.readyMissions,
      run: () => {
        missions.open();
      },
    },
  ]);
  const help = requireElement('#help', HTMLElement);
  const tutorial = createTutorial(help, game, editor, isPad, () => {
    showToast('Muito bem! Veja em Missões o que fazer agora.');
  });
  const sounds = createSounds(() => game.state.settings.isMuted);
  const music = createMusic();
  const playMusic = (): void => {
    music.play(game.state.settings.isMusicOff ? null : game.dayTime.phase.id);
  };
  playMusic();
  const debug = isDebugging ? createDebugPanel(ui, game) : null;
  if (isDebugging)
    Object.assign(window, { debugGame: { game, editor, scene: () => sceneBuildings, walkers } });

  game.subscribe((event) => {
    onChange();
    playMusic();
    showEffect(event);
    const sound = event && EVENT_SOUNDS[event.type];
    if (sound) sounds.play(sound);
    switch (event?.type) {
      case 'denied':
        showToast('Gemas insuficientes.');
        break;
      case 'level-up':
        showLevelUp(ui, sprites, event);
        sprites.warmUp(game.state.level);
        break;
      case 'mission-ready':
        showToast('Missão cumprida! Receba o prêmio em Missões.');
        break;
      case 'chest-found':
        showToast('Um baú apareceu na ilha!');
        break;
      case 'chest':
        showToast(`Baú aberto: +${plural(event.gems, 'gema', 'gemas')}.`);
        break;
      case 'island':
        editor.reset();
        camera = createCamera(view, bounds, peakY());
        invalidate();
        break;
    }
  });

  const shortcutActions: Readonly<Record<ShortcutId, () => void>> = {
    build: () => {
      editor.chooseTool('build');
    },
    sell: () => {
      editor.chooseTool('sell');
    },
    move: () => {
      editor.chooseTool('move');
    },
    missions: () => {
      missions.open();
    },
    roads: () => {
      editor.toggleRoadView();
    },
    'hover-collect': () => {
      game.setHoverCollect(!game.state.settings.isHoverCollect);
    },
    buttons: () => {
      game.setButtonsHidden(!game.state.settings.areButtonsHidden);
    },
  };

  /** Devolve se havia o que girar. */
  function rotate(): boolean {
    if (!editor.canRotate) return false;
    sounds.play('tap');
    editor.rotate();
    return true;
  }

  const keyboard = attachKeyboard({
    isBlocked: isDialogOpen,
    onMoveStart: invalidate,
    onZoomStep(direction) {
      const center = { x: view.width / 2, y: view.height / 2 };
      updateCamera((current) =>
        zoomCameraAt(current, view, center, current.zoom + direction, bounds),
      );
    },
    onConfirm() {
      editor.confirm();
    },
    onRotate: rotate,
    onEscape() {
      // Primeiro larga o que está na mão; sem nada em andamento, abre os Ajustes.
      const { mode } = editor;
      if (mode.kind === 'idle' && mode.selectedId === null) showSettings();
      else editor.cancel();
    },
    onShortcut(id) {
      sounds.play('tap');
      shortcutActions[id]();
    },
  });

  /** Um toque no mapa, com o dedo, o mouse ou o A do controle. */
  function tapAt(position: Point): void {
    if (!camera) return;
    if (editor.mode.kind === 'expand') {
      const { x, y } = worldAt(camera, position);
      editor.tap(worldToGrid(x, y), null);
      return;
    }
    if (editor.mode.kind === 'idle') {
      const chest = chestTile();
      const isOnChest =
        chest !== null &&
        renderer.isOverChest(chest, worldAt(camera, position), touchMargin(camera, CHEST_SIZE));
      if (isOnChest && game.openChest()) return;
      const bubbleId = editor.isRoadView ? null : bubbleAt(camera, position);
      if (bubbleId !== null && game.collect(bubbleId)) return;
    }
    const world = worldAt(camera, position);
    // Na visão das ruas, o toque atravessa as construções e chega ao chão.
    const buildingId = editor.isRoadView ? null : pickAt(world);
    // Tocar no próprio prédio também coleta, se houver algo pronto.
    if (editor.mode.kind === 'idle' && buildingId !== null && game.collect(buildingId)) return;
    const tile = tileAt(camera, position);
    // Prédios altos no fundo da ilha aparecem sobre a água; o toque neles também vale.
    if (tile || buildingId !== null) {
      editor.tap(tile ?? worldToGrid(world.x, world.y), buildingId);
    } else if (editor.mode.kind === 'idle') {
      editor.cancel();
    }
  }

  attachPointer(canvas, {
    onDrag(deltaX, deltaY) {
      updateCamera((current) => dragCamera(current, deltaX, deltaY, bounds));
    },
    onToolStart(position) {
      toolGesture = null;
      if (!camera) return false;
      const { mode, preview } = editor;
      if (mode.kind === 'road') {
        const tile = tileAt(camera, position);
        if (!tile) return false;
        toolGesture = 'road';
        editor.beginRoadStroke(tile);
        return true;
      }
      if (mode.kind === 'idle' && !editor.isRoadView) {
        // Arrastar a partir de um balão coleta; de qualquer outro lugar, move o mapa.
        const id = bubbleAt(camera, position);
        if (id === null) return false;
        toolGesture = 'collect';
        game.collect(id);
        return true;
      }
      if (!preview) return false;
      const world = worldAt(camera, position);
      if (!renderer.isOverBuilding(preview.defId, previewLook(), preview.area, world)) return false;
      const grabbed = worldToGridExact(world.x, world.y);
      previewGrip = { col: preview.area.col - grabbed.col, row: preview.area.row - grabbed.row };
      toolGesture = 'preview';
      return true;
    },
    onToolDrag(position) {
      if (!camera) return;
      const world = worldAt(camera, position);
      if (toolGesture === 'collect') {
        const id = bubbleAt(camera, position);
        if (id !== null) game.collect(id);
      } else if (toolGesture === 'road') {
        editor.extendRoadStroke(worldToGrid(world.x, world.y));
      } else if (toolGesture === 'preview') {
        const pointer = worldToGridExact(world.x, world.y);
        editor.movePreviewTo({
          col: Math.round(pointer.col + previewGrip.col),
          row: Math.round(pointer.row + previewGrip.row),
        });
      }
    },
    onToolEnd(interrupted) {
      if (toolGesture === 'road') editor.endRoadStroke(interrupted);
      toolGesture = null;
    },
    onTap: tapAt,
    onHover(position, isPressed) {
      const before = camera && hoverTile(camera);
      const beforeId = camera && hoverBuilding(camera);
      const from = hover ?? position;
      hover = position;
      if (!isPressed) collectUnderMouse(from);
      const after = camera && hoverTile(camera);
      updateTooltip();
      // Mover o mouse dentro do mesmo tile ou da mesma construção não muda nada na tela.
      const isSameTile = before?.col === after?.col && before?.row === after?.row;
      if (!isSameTile || beforeId !== (camera && hoverBuilding(camera))) invalidate();
    },
    onPinch(center, scale, isStart) {
      updateCamera((current) => {
        if (isStart) pinchStartZoom = current.zoom;
        const zoom = pinchZoom(current.zoom, pinchStartZoom * scale);
        return zoomCameraAt(current, view, center, zoom, bounds);
      });
    },
    onZoomStep(position, direction) {
      updateCamera((current) =>
        zoomCameraAt(current, view, position, current.zoom + direction, bounds),
      );
    },
  });

  const screenCenter = (): Point => ({ x: view.width / 2, y: view.height / 2 });
  const cursorTile = (current: Camera, position: Point): Tile => {
    const { x, y } = worldAt(current, position);
    return worldToGrid(x, y);
  };
  /** A prévia e o traço de rua acompanham o cursor do controle. */
  function followPadCursor(): void {
    if (!camera || !hover) return;
    const tile = cursorTile(camera, hover);
    const key = `${tile.col},${tile.row}`;
    if (key === padTile) return;
    padTile = key;
    if (toolGesture === 'road') editor.extendRoadStroke(tile);
    else if (editor.preview) editor.tap(tile, null);
  }

  /** A no mapa: confirma o que está esperando ou faz o mesmo que um toque no cursor. */
  function pressOnMap(): void {
    if (!camera || !hover) return;
    const { mode } = editor;
    const tile = cursorTile(camera, hover);
    padTile = `${tile.col},${tile.row}`;
    toolGesture = null;
    if (mode.kind === 'road') {
      if (!isLand(game.city, tile)) return;
      toolGesture = 'road';
      editor.beginRoadStroke(tile);
      return;
    }
    const chunk = chunkOf(tile);
    const isChosenChunk =
      mode.kind === 'expand' && mode.chunk?.col === chunk.col && mode.chunk.row === chunk.row;
    const isPendingSale =
      mode.kind === 'sell' &&
      mode.pendingId !== null &&
      pickAt(worldAt(camera, hover)) === mode.pendingId;
    if (editor.preview || isChosenChunk || isPendingSale) editor.confirm();
    else tapAt(hover);
  }

  const padCursor = el('img', 'pad-cursor');
  padCursor.alt = '';
  padCursor.src = toCanvas(CURSORS.arrow.image).toDataURL();
  padCursor.style.width = `calc(${CURSORS.arrow.image.width} * var(--px))`;
  ui.append(padCursor);

  /** Põe o cursor do controle em um ponto da tela, em pixels do aparelho. */
  function placeCursor(position: Point): void {
    hover = position;
    const ratio = canvas.clientWidth / canvas.width;
    padCursor.style.left = `${position.x * ratio}px`;
    padCursor.style.top = `${position.y * ratio}px`;
  }

  const panBy = (deltaX: number, deltaY: number): void => {
    updateCamera((current) => dragCamera(current, -deltaX, -deltaY, bounds));
  };

  attachPadControls({
    onActiveChange(isActive) {
      isPadActive = isActive;
      padTile = '';
      if (isActive) placeCursor(screenCenter());
      else hover = null;
      onChange();
    },
    onConnect() {
      showToast('Controle conectado.');
    },
    onCursor(direction, distance) {
      if (!hover) return;
      const from = hover;
      const step = distance * window.devicePixelRatio;
      const delta = { x: direction.x * step, y: direction.y * step };
      const { cursor, overflow } = moveCursor(from, delta, view);
      placeCursor(cursor);
      // Na borda, o cursor empurra o mapa.
      if (overflow.x !== 0 || overflow.y !== 0) panBy(overflow.x, overflow.y);
      followPadCursor();
      collectUnderMouse(from);
      updateTooltip();
      invalidate();
    },
    onPan(direction, distance) {
      const step = distance * window.devicePixelRatio;
      panBy(direction.x * step, direction.y * step);
    },
    onZoomStep(direction) {
      updateCamera((current) =>
        zoomCameraAt(current, view, hover ?? screenCenter(), current.zoom + direction, bounds),
      );
    },
    onPress: pressOnMap,
    onRelease() {
      if (toolGesture !== 'road') return;
      editor.endRoadStroke(false);
      toolGesture = null;
    },
    onBack() {
      const { mode } = editor;
      if (mode.kind !== 'idle' || mode.selectedId !== null) editor.cancel();
      else if (editor.isRoadView) editor.toggleRoadView();
    },
    onShortcut(id) {
      sounds.play('tap');
      shortcutActions[id]();
    },
    onSettings: showSettings,
    onRotate: rotate,
    keepsPanelFocus() {
      const { mode } = editor;
      return (
        (mode.kind === 'idle' && mode.selectedId !== null) ||
        (mode.kind === 'sell' && mode.pendingId !== null)
      );
    },
  });

  onChange();
  watchViewport(canvas, (nextView) => {
    view = nextView;
    camera ??= createCamera(view, bounds, peakY());
    // Mudar o tamanho apaga o canvas; desenhar já evita um quadro em branco.
    draw();
  });

  function update(): void {
    game.tick();
    if (refreshStatuses() || tintAt(game.dayTime.hour).join() !== lightDrawn) invalidate();
    toolbar.update();
    hud.update();
    playMusic();
    // Algo pode ter ficado pronto debaixo do mouse parado.
    collectUnderMouse();
    updateTooltip();
  }
  window.setInterval(() => {
    if (!document.hidden) update();
  }, TICK_MS);

  window.setInterval(() => {
    if (document.hidden || reducedMotion.matches) return;
    ambientFrame++;
    walkers.step(
      game.city.roads,
      cityPopulation(game.city, catalog).total,
      AMBIENT_MS / 1000,
      ambientFrame,
      game.dayTime.hour,
    );
    invalidate();
  }, AMBIENT_MS);

  startSaving(ui, game, showToast);
  sprites.warmUp(game.state.level);
  // Quem está começando vê primeiro a ilha; o presente fica no topo da tela.
  const isStarting = game.state.cities.every((city) => isUntouched(city, catalog));
  if (game.dailyGems > 0 && !isStarting) openDailyReward(ui, game);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(frameRequest);
      frameRequest = 0;
      lastFrameTime = null;
    } else {
      update();
      invalidate();
    }
  });
}

/** Salva depois de cada ação, a cada 30 s e ao esconder a aba. */
function startSaving(ui: HTMLElement, game: Game, showToast: (text: string) => void): void {
  let isPending = false;
  let isActive = true;
  let hasWarned = false;

  const save = (): void => {
    isPending = false;
    if (!isActive) return;
    if (saveTo(localStorage, game.serialize()) || hasWarned) return;
    hasWarned = true;
    showToast('Este navegador não está deixando salvar. Exporte a cidade em Ajustes.');
  };
  game.subscribe(() => {
    // Junta as mudanças de um mesmo gesto em um salvamento só.
    if (isPending) return;
    isPending = true;
    window.setTimeout(save, 200);
  });
  window.setInterval(save, AUTOSAVE_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save();
  });
  window.addEventListener('pagehide', save);
  window.addEventListener('storage', (event) => {
    if (event.key !== SAVE_KEY || !isActive) return;
    // Duas abas salvando ao mesmo tempo apagariam o progresso uma da outra.
    isActive = false;
    openDialog(ui, {
      title: 'Jogo aberto em outra aba',
      body: ['Esta aba parou de salvar para não apagar o seu progresso.'],
      isDismissable: false,
      actions: [
        {
          label: 'Continuar aqui',
          style: 'primary',
          run: () => {
            location.reload();
          },
        },
      ],
    });
  });
}

function boot(): void {
  document.title = GAME_NAME;
  const ui = requireElement('#ui', HTMLElement);
  installSkin();
  try {
    const canvas = requireElement('#world', HTMLCanvasElement);
    const data = loadGameData();
    const loaded = loadFrom(localStorage, data.catalog, Date.now());
    if (loaded.kind !== 'corrupt') {
      startGame(canvas, data, loaded.kind === 'loaded' ? loaded.save : null);
      return;
    }
    openDialog(ui, {
      title: 'Não foi possível abrir a cidade salva',
      body: [
        `${loaded.reason} Uma cópia ficou guardada neste navegador. ` +
          'Baixe o arquivo antes de recomeçar, se quiser tentar recuperar depois.',
      ],
      isDismissable: false,
      actions: [
        {
          label: 'Baixar cópia e recomeçar',
          style: 'primary',
          run: () => {
            downloadText(loaded.text, `copia-${saveFileName()}`);
            startGame(canvas, data, null);
          },
        },
        {
          label: 'Só recomeçar',
          run: () => {
            startGame(canvas, data, null);
          },
        },
      ],
    });
  } catch (error) {
    showFatalError(ui, error);
    throw error;
  }
}

boot();

// Guarda o jogo no aparelho para abrir sem internet. Só na versão publicada: no
// desenvolvimento, arquivos guardados esconderiam as mudanças.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    console.warn('O jogo não vai abrir sem internet neste navegador.');
  });
}
