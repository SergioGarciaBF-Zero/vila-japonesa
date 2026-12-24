import {
  gridToWorld,
  TILE_HEIGHT,
  TILE_WIDTH,
  worldToGridExact,
  type GridSize,
  type Point,
} from './coords';

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 8;

/** Quanto a pinça precisa passar do nível atual para trocar de zoom; evita oscilação. */
const PINCH_THRESHOLD = 0.6;

/**
 * Câmera do mundo. `x` e `y` são o ponto do mundo no centro da tela e podem ser
 * fracionários; o arredondamento acontece só em `worldOrigin`.
 */
export interface Camera {
  readonly x: number;
  readonly y: number;
  /** Pixels do dispositivo por pixel lógico. Sempre inteiro. */
  readonly zoom: number;
}

/** Tamanho da tela em pixels do dispositivo. */
export interface ViewSize {
  readonly width: number;
  readonly height: number;
}

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(zoom)));
}

export function initialZoom(view: ViewSize): number {
  return clampZoom(Math.floor(Math.min(view.width / 320, view.height / 240)));
}

/** Câmera inicial: centro da grade, com o zoom adequado à tela. */
export function createCamera(view: ViewSize, grid: GridSize): Camera {
  return { ...gridToWorld(grid.cols / 2, grid.rows / 2), zoom: initialZoom(view) };
}

/** Posição da origem do mundo na tela, em pixels inteiros do dispositivo. */
export function worldOrigin(camera: Camera, view: ViewSize): Point {
  return {
    x: Math.round(view.width / 2 - camera.x * camera.zoom),
    y: Math.round(view.height / 2 - camera.y * camera.zoom),
  };
}

/** Tela → mundo, coerente com o que foi desenhado (usa a mesma origem arredondada). */
export function screenToWorld(camera: Camera, view: ViewSize, screen: Point): Point {
  const origin = worldOrigin(camera, view);
  return { x: (screen.x - origin.x) / camera.zoom, y: (screen.y - origin.y) / camera.zoom };
}

/** Mantém o centro da tela dentro da grade, para o jogador não se perder na água. */
export function clampCamera(camera: Camera, grid: GridSize): Camera {
  const center = worldToGridExact(camera.x, camera.y);
  const col = Math.min(grid.cols, Math.max(0, center.col));
  const row = Math.min(grid.rows, Math.max(0, center.row));
  if (col === center.col && row === center.row) return camera;
  return { ...gridToWorld(col, row), zoom: camera.zoom };
}

/** Arrasta o mapa: o conteúdo acompanha o deslocamento, dado em pixels do dispositivo. */
export function dragCamera(camera: Camera, deltaX: number, deltaY: number, grid: GridSize): Camera {
  return clampCamera(
    {
      x: camera.x - deltaX / camera.zoom,
      y: camera.y - deltaY / camera.zoom,
      zoom: camera.zoom,
    },
    grid,
  );
}

/** Troca o zoom mantendo parado o ponto do mundo que está sob `anchor`. */
export function zoomCameraAt(
  camera: Camera,
  view: ViewSize,
  anchor: Point,
  targetZoom: number,
  grid: GridSize,
): Camera {
  const zoom = clampZoom(targetZoom);
  if (zoom === camera.zoom) return camera;
  const shift = 1 / camera.zoom - 1 / zoom;
  return clampCamera(
    {
      x: camera.x + (anchor.x - view.width / 2) * shift,
      y: camera.y + (anchor.y - view.height / 2) * shift,
      zoom,
    },
    grid,
  );
}

/** Converte o zoom contínuo da pinça em nível inteiro, com folga contra oscilação. */
export function pinchZoom(currentZoom: number, rawZoom: number): number {
  return Math.abs(rawZoom - currentZoom) < PINCH_THRESHOLD ? currentZoom : clampZoom(rawZoom);
}

/** Visita os tiles que aparecem na tela, de trás para frente dentro de cada linha. */
export function forEachVisibleTile(
  camera: Camera,
  view: ViewSize,
  grid: GridSize,
  visit: (col: number, row: number) => void,
): void {
  const topLeft = screenToWorld(camera, view, { x: 0, y: 0 });
  const bottomRight = screenToWorld(camera, view, { x: view.width, y: view.height });

  // Limites de (col - row) e (col + row) para o losango encostar na tela.
  const minAcross = (2 * topLeft.x) / TILE_WIDTH - 1;
  const maxAcross = (2 * bottomRight.x) / TILE_WIDTH + 1;
  const minDown = (2 * topLeft.y) / TILE_HEIGHT - 2;
  const maxDown = (2 * bottomRight.y) / TILE_HEIGHT;

  const firstRow = Math.max(0, Math.ceil((minDown - maxAcross) / 2));
  const lastRow = Math.min(grid.rows - 1, Math.floor((maxDown - minAcross) / 2));
  for (let row = firstRow; row <= lastRow; row++) {
    const firstCol = Math.max(0, Math.ceil(Math.max(minAcross + row, minDown - row)));
    const lastCol = Math.min(grid.cols - 1, Math.floor(Math.min(maxAcross + row, maxDown - row)));
    for (let col = firstCol; col <= lastCol; col++) visit(col, row);
  }
}
