import { CHUNK_SIZE, GAME_NAME, START_CHUNKS_PER_SIDE } from './core/config';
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
import { isInsideGrid, worldToGrid, type GridSize, type Point, type Tile } from './iso/coords';
import { watchViewport } from './render/viewport';
import { createWorldRenderer } from './render/world';

/** Velocidade do teclado, em pixels CSS por segundo. */
const KEYBOARD_SPEED = 600;
/** Limite de tempo por quadro, para a câmera não saltar depois de uma pausa. */
const MAX_FRAME_SECONDS = 0.05;

const grid: GridSize = {
  cols: CHUNK_SIZE * START_CHUNKS_PER_SIDE,
  rows: CHUNK_SIZE * START_CHUNKS_PER_SIDE,
};

function requireCanvas(selector: string): HTMLCanvasElement {
  const element = document.querySelector(selector);
  if (!(element instanceof HTMLCanvasElement)) {
    throw new Error(`Elemento "${selector}" não encontrado no index.html.`);
  }
  return element;
}

function requireContext(target: HTMLCanvasElement): CanvasRenderingContext2D {
  const result = target.getContext('2d', { alpha: false });
  if (!result) throw new Error('Este navegador não oferece suporte a Canvas 2D.');
  return result;
}

const canvas = requireCanvas('#world');
const context = requireContext(canvas);
const drawWorld = createWorldRenderer();

let view: ViewSize = { width: canvas.width, height: canvas.height };
let camera: Camera | null = null;
/** Posição do mouse; o tile destacado sob ele é recalculado a cada quadro. */
let hover: Point | null = null;
/** Último tile tocado com o dedo. */
let tappedTile: Tile | null = null;
let pinchStartZoom = 1;

let frameRequest = 0;
let lastFrameTime: number | null = null;

function tileAt(current: Camera, position: Point): Tile | null {
  const world = screenToWorld(current, view, position);
  const tile = worldToGrid(world.x, world.y);
  return isInsideGrid(tile, grid) ? tile : null;
}

function highlightedTile(current: Camera): Tile | null {
  return hover ? tileAt(current, hover) : tappedTile;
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
  drawWorld(context, { camera, view, grid, highlight: highlightedTile(camera) });
}

function onFrame(time: number): void {
  frameRequest = 0;
  const direction = keyboard.direction();
  if (direction.x !== 0 || direction.y !== 0) {
    const seconds =
      lastFrameTime === null ? 0 : Math.min(MAX_FRAME_SECONDS, (time - lastFrameTime) / 1000);
    const step = KEYBOARD_SPEED * window.devicePixelRatio * seconds;
    updateCamera((current) => dragCamera(current, -direction.x * step, -direction.y * step, grid));
    lastFrameTime = time;
    invalidate();
  } else {
    lastFrameTime = null;
  }
  draw();
}

const keyboard = attachKeyboard({
  onMoveStart: invalidate,
  onZoomStep(direction) {
    const center = { x: view.width / 2, y: view.height / 2 };
    updateCamera((current) => zoomCameraAt(current, view, center, current.zoom + direction, grid));
  },
});

attachPointer(canvas, {
  onDrag(deltaX, deltaY) {
    updateCamera((current) => dragCamera(current, deltaX, deltaY, grid));
  },
  onTap(position) {
    tappedTile = camera && tileAt(camera, position);
    invalidate();
  },
  onHover(position) {
    const before = camera && highlightedTile(camera);
    hover = position;
    const after = camera && highlightedTile(camera);
    // Mover o mouse dentro do mesmo tile não muda nada na tela.
    if (before?.col !== after?.col || before?.row !== after?.row) invalidate();
  },
  onPinch(center, scale, isStart) {
    updateCamera((current) => {
      if (isStart) pinchStartZoom = current.zoom;
      const zoom = pinchZoom(current.zoom, pinchStartZoom * scale);
      return zoomCameraAt(current, view, center, zoom, grid);
    });
  },
  onZoomStep(position, direction) {
    updateCamera((current) =>
      zoomCameraAt(current, view, position, current.zoom + direction, grid),
    );
  },
});

watchViewport(canvas, (nextView) => {
  view = nextView;
  camera ??= createCamera(view, grid);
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

document.title = GAME_NAME;
