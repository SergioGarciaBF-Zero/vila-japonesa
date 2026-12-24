import { createSpriteStore, readArt } from './art/sprites';
import { GAME_NAME } from './core/config';
import { Editor } from './core/editor';
import rawBuildings from './data/buildings.json';
import { parseCatalog } from './game/catalog';
import { buildingArea, createCity, isLand, landBounds, touchesRoad } from './game/city';
import { attachKeyboard } from './input/keyboard';
import { attachPointer } from './input/pointer';
import {
  createCamera,
  dragCamera,
  pinchZoom,
  screenToWorld,
  zoomCameraAt,
  type Camera,
  type ViewSize,
} from './iso/camera';
import { worldToGrid, worldToGridExact, type Point, type Tile } from './iso/coords';
import { sortBackToFront } from './iso/sorting';
import { watchViewport } from './render/viewport';
import { createWorldRenderer, type SceneBuilding } from './render/world';
import { createToolbar, showFatalError } from './ui/toolbar';

/** Velocidade do teclado, em pixels CSS por segundo. */
const KEYBOARD_SPEED = 600;
/** Limite de tempo por quadro, para a câmera não saltar depois de uma pausa. */
const MAX_FRAME_SECONDS = 0.05;

function requireElement<T extends HTMLElement>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector);
  if (!(element instanceof type)) {
    throw new Error(`Elemento "${selector}" não encontrado no index.html.`);
  }
  return element;
}

function requireContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Este navegador não oferece suporte a Canvas 2D.');
  return context;
}

function startGame(canvas: HTMLCanvasElement, ui: HTMLElement): void {
  const context = requireContext(canvas);
  const catalog = parseCatalog(rawBuildings, readArt);
  const sprites = createSpriteStore(catalog, invalidate);
  const renderer = createWorldRenderer(sprites);
  const editor = new Editor(catalog, createCity(), onEditorChange);
  let bounds = landBounds(editor.city);

  let view: ViewSize = { width: canvas.width, height: canvas.height };
  let camera: Camera | null = null;
  /** Posição do mouse; o tile destacado sob ele é recalculado a cada quadro. */
  let hover: Point | null = null;
  let pinchStartZoom = 1;
  /** Distância, em tiles, entre o ponteiro e o canto da prévia que está sendo arrastada. */
  let previewGrip: Tile | null = null;

  let frameRequest = 0;
  let lastFrameTime: number | null = null;

  let sceneBuildings: readonly SceneBuilding[] = [];
  let sceneCity = editor.city;
  let sceneHiddenId: number | null = null;

  /** Reordena as construções só quando a cidade muda ou uma delas entra em movimento. */
  function refreshBuildings(): void {
    const { city, mode } = editor;
    const hiddenId = mode.kind === 'moving' ? mode.buildingId : null;
    if (city === sceneCity && hiddenId === sceneHiddenId) return;
    sceneCity = city;
    sceneHiddenId = hiddenId;
    const visible = city.buildings
      .filter((building) => building.id !== hiddenId)
      .map((building) => {
        const area = buildingArea(catalog, building);
        return { id: building.id, defId: building.defId, area, hasRoad: touchesRoad(city, area) };
      });
    sceneBuildings = sortBackToFront(visible, (building) => building.area);
  }

  function onEditorChange(): void {
    bounds = landBounds(editor.city);
    refreshBuildings();
    toolbar.update();
    invalidate();
  }

  function worldAt(current: Camera, position: Point): Point {
    return screenToWorld(current, view, position);
  }

  function tileAt(current: Camera, position: Point): Tile | null {
    const world = worldAt(current, position);
    const tile = worldToGrid(world.x, world.y);
    return isLand(editor.city, tile) ? tile : null;
  }

  function hoverTile(current: Camera): Tile | null {
    return hover && !editor.preview ? tileAt(current, hover) : null;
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
    invalidate();
  }

  function draw(): void {
    if (!camera) return;
    const { mode, preview, city } = editor;
    const selectedId =
      mode.kind === 'idle' ? mode.selectedId : mode.kind === 'remove' ? mode.pendingId : null;
    renderer.draw(context, {
      camera,
      view,
      city,
      buildings: sceneBuildings,
      hoverTile: hoverTile(camera),
      selectedId,
      preview: preview && {
        defId: preview.defId,
        area: preview.area,
        isValid: preview.check === 'ok',
      },
    });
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
  }

  const toolbar = createToolbar(ui, editor, catalog, {
    onPickItem(defId) {
      const center = camera ? worldToGrid(camera.x, camera.y) : { col: 0, row: 0 };
      editor.startPlacing(defId, center);
    },
  });

  const keyboard = attachKeyboard({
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
    onCancel() {
      editor.cancel();
    },
  });

  attachPointer(canvas, {
    onDrag(deltaX, deltaY) {
      updateCamera((current) => dragCamera(current, deltaX, deltaY, bounds));
    },
    onToolStart(position) {
      if (!camera) return false;
      if (editor.mode.kind === 'road') {
        const tile = tileAt(camera, position);
        if (tile) editor.beginRoadStroke(tile);
        return tile !== null;
      }
      const { preview } = editor;
      if (!preview) return false;
      const world = worldAt(camera, position);
      if (!renderer.isOverBuilding(preview.defId, preview.area, world)) return false;
      const grabbed = worldToGridExact(world.x, world.y);
      previewGrip = {
        col: preview.area.col - grabbed.col,
        row: preview.area.row - grabbed.row,
      };
      return true;
    },
    onToolDrag(position) {
      if (!camera) return;
      const world = worldAt(camera, position);
      if (previewGrip) {
        const pointer = worldToGridExact(world.x, world.y);
        editor.movePreviewTo({
          col: Math.round(pointer.col + previewGrip.col),
          row: Math.round(pointer.row + previewGrip.row),
        });
      } else {
        editor.extendRoadStroke(worldToGrid(world.x, world.y));
      }
    },
    onToolEnd(interrupted) {
      previewGrip = null;
      editor.endRoadStroke(interrupted);
    },
    onTap(position) {
      if (!camera) return;
      const world = worldAt(camera, position);
      const buildingId = renderer.pickBuilding(sceneBuildings, world);
      const tile = tileAt(camera, position);
      if (tile) editor.tap(tile, buildingId);
      // Prédios altos no fundo da ilha aparecem sobre a água; o toque neles também vale.
      else if (buildingId !== null) editor.tap(worldToGrid(world.x, world.y), buildingId);
      else if (editor.mode.kind === 'idle') editor.cancel();
    },
    onHover(position) {
      const before = camera && hoverTile(camera);
      hover = position;
      const after = camera && hoverTile(camera);
      // Mover o mouse dentro do mesmo tile não muda nada na tela.
      if (before?.col !== after?.col || before?.row !== after?.row) invalidate();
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

  watchViewport(canvas, (nextView) => {
    view = nextView;
    camera ??= createCamera(view, bounds);
    // Mudar o tamanho apaga o canvas; desenhar já evita um quadro em branco.
    draw();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(frameRequest);
      frameRequest = 0;
      lastFrameTime = null;
    } else {
      invalidate();
    }
  });
}

document.title = GAME_NAME;
const ui = requireElement('#ui', HTMLElement);
try {
  startGame(requireElement('#world', HTMLCanvasElement), ui);
} catch (error) {
  showFatalError(ui, error);
  throw error;
}
