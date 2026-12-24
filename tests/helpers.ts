import { readArt } from '../src/art/sprites';
import { parseCatalog, type Catalog } from '../src/game/catalog';

export function testCatalog(raw: unknown): Catalog {
  return parseCatalog(raw, readArt);
}

/** Item mínimo válido de catálogo, para testes que só dependem da área. */
export function testItem(
  id: string,
  cols: number,
  rows: number,
  changes: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id,
    type: 'house',
    name: id,
    level: 1,
    footprint: [cols, rows],
    cost: { coins: 1 },
    buildSeconds: 1,
    cycleSeconds: 1,
    income: 1,
    population: 1,
    xp: 1,
    art: {},
    ...changes,
  };
}

/** Gerador pseudoaleatório com semente, para testes que sempre se repetem igual. */
export function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}
