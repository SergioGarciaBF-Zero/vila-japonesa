import { describe, expect, it } from 'vitest';
import { areasOverlap, type Area } from '../src/iso/coords';
import { sortBackToFront } from '../src/iso/sorting';
import { seededRandom } from './helpers';

const FOOTPRINTS = [
  [1, 1],
  [2, 2],
  [3, 2],
  [2, 3],
  [3, 3],
  [4, 3],
  [4, 4],
  [1, 6],
  [6, 1],
] as const;

function randomCity(seed: number, size: number, target: number): Area[] {
  const random = seededRandom(seed);
  const areas: Area[] = [];
  for (let attempt = 0; attempt < target * 60 && areas.length < target; attempt++) {
    const [cols, rows] = FOOTPRINTS[Math.floor(random() * FOOTPRINTS.length)] ?? [1, 1];
    const area = {
      col: Math.floor(random() * (size - cols + 1)),
      row: Math.floor(random() * (size - rows + 1)),
      cols,
      rows,
    };
    if (!areas.some((other) => areasOverlap(area, other))) areas.push(area);
  }
  return areas;
}

/**
 * Conferência independente do algoritmo: percorre cada faixa vertical da tela
 * (col - row = k + 0,5) e exige que as áreas cruzadas apareçam da mais distante à mais próxima.
 */
function expectCorrectOrder(sorted: readonly Area[], size: number): void {
  for (let k = -size; k < size; k++) {
    const line = k + 0.5;
    let previousExit = -Infinity;
    for (const area of sorted) {
      const enter = Math.max(area.col, area.row + line);
      const exit = Math.min(area.col + area.cols, area.row + area.rows + line);
      if (enter >= exit) continue;
      expect(enter).toBeGreaterThanOrEqual(previousExit);
      previousExit = exit;
    }
  }
}

const sort = (areas: readonly Area[]): Area[] => sortBackToFront(areas, (area) => area);

describe('sortBackToFront', () => {
  it('acerta o caso em que ordenar por col + row falha', () => {
    // A área comprida tem col + row menor, mas fica na frente da pequena.
    const long = { col: 0, row: 3, cols: 6, rows: 1 };
    const small = { col: 4, row: 2, cols: 1, rows: 1 };
    expect(long.col + long.row).toBeLessThan(small.col + small.row);
    expect(sort([long, small])).toEqual([small, long]);
  });

  it('ordena cidades aleatórias com todos os tamanhos', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const areas = randomCity(seed, 24, 60);
      const sorted = sort(areas);
      expect(sorted).toHaveLength(areas.length);
      expectCorrectOrder(sorted, 24);
    }
  });

  it('ordena 500 construções', () => {
    const areas = randomCity(7, 90, 500);
    expect(areas).toHaveLength(500);
    expectCorrectOrder(sort(areas), 90);
  });

  it('não depende da ordem de entrada', () => {
    const areas = randomCity(3, 24, 60);
    expect(sort([...areas].reverse())).toEqual(sort(areas));
  });

  it('aceita lista vazia', () => {
    expect(sort([])).toEqual([]);
  });
});
