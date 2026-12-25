import { gridToWorld, worldToGridExact, type Area, type Point } from './coords';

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

/** Espaço livre, em pixels lógicos, acima do topo do marco e abaixo do centro do mapa. */
const PEAK_MARGIN = 30;
const CENTER_MARGIN = 60;

/**
 * Câmera inicial: centro do mapa, com o zoom adequado à tela. Com `peakY`, a altura do topo de um
 * marco no mundo, ela se afasta e sobe o necessário para mostrar o marco inteiro e o centro.
 */
export function createCamera(view: ViewSize, bounds: Area, peakY: number | null = null): Camera {
  const center = gridToWorld(bounds.col + bounds.cols / 2, bounds.row + bounds.rows / 2);
  const zoom = initialZoom(view);
  if (peakY === null) return { ...center, zoom };
  const span = center.y - peakY + PEAK_MARGIN + CENTER_MARGIN;
  const farZoom = clampZoom(Math.min(zoom, Math.floor(view.height / span)));
  const y = Math.min(center.y, peakY - PEAK_MARGIN + view.height / 2 / farZoom);
  return clampCamera({ x: center.x, y, zoom: farZoom }, bounds);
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

/** Mantém o centro da tela dentro do mapa, para o jogador não se perder na água. */
export function clampCamera(camera: Camera, bounds: Area): Camera {
  const center = worldToGridExact(camera.x, camera.y);
  const col = Math.min(bounds.col + bounds.cols, Math.max(bounds.col, center.col));
  const row = Math.min(bounds.row + bounds.rows, Math.max(bounds.row, center.row));
  if (col === center.col && row === center.row) return camera;
  return { ...gridToWorld(col, row), zoom: camera.zoom };
}

/** Arrasta o mapa: o conteúdo acompanha o deslocamento, dado em pixels do dispositivo. */
export function dragCamera(camera: Camera, deltaX: number, deltaY: number, bounds: Area): Camera {
  return clampCamera(
    {
      x: camera.x - deltaX / camera.zoom,
      y: camera.y - deltaY / camera.zoom,
      zoom: camera.zoom,
    },
    bounds,
  );
}

/** Troca o zoom mantendo parado o ponto do mundo que está sob `anchor`. */
export function zoomCameraAt(
  camera: Camera,
  view: ViewSize,
  anchor: Point,
  targetZoom: number,
  bounds: Area,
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
    bounds,
  );
}

/** Converte o zoom contínuo da pinça em nível inteiro, com folga contra oscilação. */
export function pinchZoom(currentZoom: number, rawZoom: number): number {
  return Math.abs(rawZoom - currentZoom) < PINCH_THRESHOLD ? currentZoom : clampZoom(rawZoom);
}

/** Retângulo do mundo que aparece na tela, em pixels lógicos. */
export function visibleWorld(camera: Camera, view: ViewSize): { min: Point; max: Point } {
  return {
    min: screenToWorld(camera, view, { x: 0, y: 0 }),
    max: screenToWorld(camera, view, { x: view.width, y: view.height }),
  };
}
