import { describe, expect, it } from 'vitest';
import {
  gridToWorld,
  isInsideGrid,
  TILE_HEIGHT,
  TILE_WIDTH,
  worldToGrid,
  worldToGridExact,
} from '../src/iso/coords';

describe('gridToWorld', () => {
  it('segue as fórmulas da seção 5 do CLAUDE.md', () => {
    expect(gridToWorld(0, 0)).toEqual({ x: 0, y: 0 });
    expect(gridToWorld(1, 0)).toEqual({ x: 16, y: 8 });
    expect(gridToWorld(0, 1)).toEqual({ x: -16, y: 8 });
    expect(gridToWorld(5, 2)).toEqual({ x: 48, y: 56 });
  });
});

describe('worldToGrid', () => {
  it('desfaz gridToWorld em todos os tiles, inclusive negativos', () => {
    for (let row = -30; row <= 30; row++) {
      for (let col = -30; col <= 30; col++) {
        const { x, y } = gridToWorld(col, row);
        // O vértice superior e o centro pertencem ao próprio tile.
        expect(worldToGrid(x, y)).toEqual({ col, row });
        expect(worldToGrid(x, y + TILE_HEIGHT / 2)).toEqual({ col, row });
      }
    }
  });

  it('separa os vizinhos nas quatro bordas do losango', () => {
    const center = { x: 0, y: 8 };
    const cases = [
      { dx: -7.9, dy: -3.9, tile: { col: 0, row: 0 } },
      { dx: -8.1, dy: -4.1, tile: { col: -1, row: 0 } },
      { dx: 7.9, dy: -3.9, tile: { col: 0, row: 0 } },
      { dx: 8.1, dy: -4.1, tile: { col: 0, row: -1 } },
      { dx: 7.9, dy: 3.9, tile: { col: 0, row: 0 } },
      { dx: 8.1, dy: 4.1, tile: { col: 1, row: 0 } },
      { dx: -7.9, dy: 3.9, tile: { col: 0, row: 0 } },
      { dx: -8.1, dy: 4.1, tile: { col: 0, row: 1 } },
    ];
    for (const { dx, dy, tile } of cases) {
      expect(worldToGrid(center.x + dx, center.y + dy)).toEqual(tile);
    }
  });

  it('dá a cada tile exatamente metade dos pixels do seu retângulo', () => {
    // Garante que os losangos se encaixam sem buracos nem sobreposição.
    let count = 0;
    for (let y = 0; y < TILE_HEIGHT; y++) {
      for (let x = -TILE_WIDTH / 2; x < TILE_WIDTH / 2; x++) {
        const tile = worldToGrid(x + 0.5, y + 0.5);
        if (tile.col === 0 && tile.row === 0) count++;
      }
    }
    expect(count).toBe((TILE_WIDTH * TILE_HEIGHT) / 2);
  });
});

describe('worldToGridExact', () => {
  it('preserva posições fracionárias', () => {
    const { x, y } = gridToWorld(3.25, -1.5);
    expect(worldToGridExact(x, y)).toEqual({ col: 3.25, row: -1.5 });
  });
});

describe('isInsideGrid', () => {
  it('aceita só os tiles do mapa', () => {
    const grid = { cols: 24, rows: 16 };
    expect(isInsideGrid({ col: 0, row: 0 }, grid)).toBe(true);
    expect(isInsideGrid({ col: 23, row: 15 }, grid)).toBe(true);
    expect(isInsideGrid({ col: 24, row: 0 }, grid)).toBe(false);
    expect(isInsideGrid({ col: 0, row: 16 }, grid)).toBe(false);
    expect(isInsideGrid({ col: -1, row: 0 }, grid)).toBe(false);
  });
});
