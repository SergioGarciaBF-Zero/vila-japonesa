import { describe, expect, it } from 'vitest';
import {
  clampCamera,
  createCamera,
  dragCamera,
  forEachVisibleTile,
  initialZoom,
  MAX_ZOOM,
  MIN_ZOOM,
  pinchZoom,
  screenToWorld,
  worldOrigin,
  zoomCameraAt,
  type Camera,
  type ViewSize,
} from '../src/iso/camera';
import { gridToWorld, TILE_HEIGHT, TILE_WIDTH, worldToGridExact } from '../src/iso/coords';

const grid = { cols: 24, rows: 24 };
const view: ViewSize = { width: 1171, height: 843 };

describe('initialZoom', () => {
  it.each([
    [320, 568, 1],
    [640, 1136, 2],
    [1170, 2532, 3],
    [2532, 1170, 4],
    [1920, 1080, 4],
    [3840, 2160, 8],
    [200, 100, 1],
  ])('em %i x %i px usa zoom %i', (width, height, zoom) => {
    expect(initialZoom({ width, height })).toBe(zoom);
  });
});

describe('createCamera', () => {
  it('começa com o centro do mapa no centro da tela', () => {
    const camera = createCamera(view, grid);
    expect(worldToGridExact(camera.x, camera.y)).toEqual({ col: 12, row: 12 });
  });
});

describe('worldOrigin', () => {
  it('é sempre inteira, mesmo com câmera fracionária e tela ímpar', () => {
    for (let zoom = MIN_ZOOM; zoom <= MAX_ZOOM; zoom++) {
      const origin = worldOrigin({ x: 10.37, y: 191.73, zoom }, view);
      expect(Number.isInteger(origin.x)).toBe(true);
      expect(Number.isInteger(origin.y)).toBe(true);
    }
  });
});

describe('dragCamera', () => {
  it('move o conteúdo junto com o ponteiro', () => {
    const before = createCamera(view, grid);
    const after = dragCamera(before, 37, -21, grid);
    const a = worldOrigin(before, view);
    const b = worldOrigin(after, view);
    expect({ x: b.x - a.x, y: b.y - a.y }).toEqual({ x: 37, y: -21 });
  });

  it('não acumula erro em muitos passos pequenos', () => {
    const start = createCamera(view, grid);
    let camera = start;
    for (let i = 0; i < 100; i++) camera = dragCamera(camera, 1, 0.5, grid);
    for (let i = 0; i < 100; i++) camera = dragCamera(camera, -1, -0.5, grid);
    expect(camera.x).toBeCloseTo(start.x, 6);
    expect(camera.y).toBeCloseTo(start.y, 6);
  });
});

describe('clampCamera', () => {
  it('não altera a câmera que já está dentro do mapa', () => {
    const camera = createCamera(view, grid);
    expect(clampCamera(camera, grid)).toBe(camera);
  });

  it.each([
    [1e6, 0],
    [-1e6, 0],
    [0, 1e6],
    [0, -1e6],
    [1e6, 1e6],
  ])('prende o centro da tela no mapa ao arrastar (%i, %i)', (dx, dy) => {
    const camera = dragCamera(createCamera(view, grid), dx, dy, grid);
    const center = worldToGridExact(camera.x, camera.y);
    expect(center.col).toBeGreaterThanOrEqual(0);
    expect(center.col).toBeLessThanOrEqual(grid.cols);
    expect(center.row).toBeGreaterThanOrEqual(0);
    expect(center.row).toBeLessThanOrEqual(grid.rows);
  });
});

describe('zoomCameraAt', () => {
  it('mantém parado o ponto sob o cursor', () => {
    const start: Camera = { ...gridToWorld(12, 12), zoom: 3 };
    const anchor = { x: 700, y: 300 };
    const before = screenToWorld(start, view, anchor);
    for (let zoom = MIN_ZOOM; zoom <= MAX_ZOOM; zoom++) {
      const after = screenToWorld(zoomCameraAt(start, view, anchor, zoom, grid), view, anchor);
      // Tolerância de um pixel lógico: a origem é arredondada para pixels inteiros.
      expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
    }
  });

  it('respeita os limites e só usa níveis inteiros', () => {
    const camera = createCamera(view, grid);
    const anchor = { x: 0, y: 0 };
    expect(zoomCameraAt(camera, view, anchor, 99, grid).zoom).toBe(MAX_ZOOM);
    expect(zoomCameraAt(camera, view, anchor, -5, grid).zoom).toBe(MIN_ZOOM);
    expect(zoomCameraAt(camera, view, anchor, 4.4, grid).zoom).toBe(4);
  });
});

describe('pinchZoom', () => {
  it('troca de nível em degraus, com folga para não oscilar', () => {
    expect(pinchZoom(3, 3.5)).toBe(3);
    expect(pinchZoom(3, 3.7)).toBe(4);
    expect(pinchZoom(4, 3.5)).toBe(4);
    expect(pinchZoom(4, 3.3)).toBe(3);
    expect(pinchZoom(8, 20)).toBe(MAX_ZOOM);
    expect(pinchZoom(1, 0.1)).toBe(MIN_ZOOM);
  });
});

describe('forEachVisibleTile', () => {
  const cameras: Camera[] = [
    { ...gridToWorld(12, 12), zoom: 1 },
    { ...gridToWorld(12, 12), zoom: 4 },
    { ...gridToWorld(0, 0), zoom: 8 },
    { ...gridToWorld(24, 3.3), zoom: 5 },
  ];

  it.each(cameras)('visita uma vez cada tile que aparece na tela (câmera %#)', (camera) => {
    const visited: string[] = [];
    forEachVisibleTile(camera, view, grid, (col, row) => visited.push(`${col},${row}`));
    const unique = new Set(visited);
    expect(unique.size).toBe(visited.length);

    // Confere com a busca exaustiva, tile a tile. Encostar na borda é aceito, mas não exigido.
    const origin = worldOrigin(camera, view);
    for (let row = 0; row < grid.rows; row++) {
      for (let col = 0; col < grid.cols; col++) {
        const world = gridToWorld(col, row);
        const left = origin.x + (world.x - TILE_WIDTH / 2) * camera.zoom;
        const top = origin.y + world.y * camera.zoom;
        const right = left + TILE_WIDTH * camera.zoom;
        const bottom = top + TILE_HEIGHT * camera.zoom;
        const id = `${col},${row}`;
        if (left < view.width && right > 0 && top < view.height && bottom > 0) {
          expect(unique).toContain(id);
        }
        if (left > view.width || right < 0 || top > view.height || bottom < 0) {
          expect(unique).not.toContain(id);
        }
      }
    }
  });
});
