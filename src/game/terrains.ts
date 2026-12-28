import type { TerrainArt } from '../art/wilds';
import { tileKey, type Area, type Tile } from '../iso/coords';
import type { BuildingDef } from './catalog';
import { chunkOf, type City, type PlacementCheck } from './city';

/** Um tipo de terreno. Todos servem igual às construções; mudam preço e aparência. */
export interface Terrain {
  readonly id: string;
  readonly name: string;
  /** Frase curta para o cartão da loja. */
  readonly description: string;
  readonly level: number;
  /** Multiplica o preço em dinheiro do bloco. */
  readonly priceFactor: number;
  readonly art: TerrainArt;
}

/** Terrenos, na ordem da loja. O primeiro é o padrão. */
export type Terrains = readonly [Terrain, ...Terrain[]];

/** Lê e valida o campo "art"; quem conhece os desenhos é a camada de arte. */
export type TerrainArtParser = (
  raw: unknown,
  report: (field: string, expected: string) => void,
) => TerrainArt;

/** Valida o conteúdo de terrains.json e lista todos os problemas de uma vez. */
export function parseTerrains(raw: unknown, parseArt: TerrainArtParser): Terrains {
  const problems: string[] = [];
  const list: unknown[] = Array.isArray(raw) ? raw : [];
  const terrains = list.map((entry, i): Terrain => {
    const source = (typeof entry === 'object' && entry !== null ? entry : {}) as Readonly<
      Record<string, unknown>
    >;
    const report = (field: string, expected: string): void => {
      problems.push(`item ${i + 1}: "${field}" deve ser ${expected}.`);
    };
    const text = (key: string, pattern: RegExp, expected: string): string => {
      const value = source[key];
      if (typeof value === 'string' && pattern.test(value)) return value;
      report(key, expected);
      return '';
    };
    const number = (key: string, isValid: (value: number) => boolean, expected: string): number => {
      const value = source[key];
      if (typeof value === 'number' && isValid(value)) return value;
      report(key, expected);
      return 1;
    };
    return {
      id: text('id', /^[a-z][a-z0-9_]*$/, 'um texto em minúsculas, como "forest"'),
      name: text('name', /\S/, 'um texto não vazio'),
      description: text('description', /\S/, 'um texto não vazio'),
      level: number(
        'level',
        (value) => Number.isSafeInteger(value) && value >= 1,
        'um número inteiro a partir de 1',
      ),
      priceFactor: number(
        'priceFactor',
        (value) => Number.isFinite(value) && value >= 1,
        'um número a partir de 1',
      ),
      art: parseArt(source['art'], report),
    };
  });
  if (new Set(terrains.map(({ id }) => id)).size < terrains.length) {
    problems.push('há "id" repetido.');
  }
  const [first, ...rest] = terrains;
  if (!first) problems.push('a lista está vazia.');
  if (!first || problems.length > 0) {
    throw new Error(`Problemas em terrains.json:\n- ${problems.join('\n- ')}`);
  }
  return [first, ...rest];
}

/** Terreno de um bloco do mapa. Um que saiu do jogo vira o padrão. */
export function getTerrain(terrains: Terrains, id: string | undefined): Terrain {
  return terrains.find((terrain) => terrain.id === id) ?? terrains[0];
}

/** Terreno do bloco em que está um tile, ou `null` no mar. */
export function terrainAt(city: City, terrains: Terrains, tile: Tile): Terrain | null {
  const chunk = chunkOf(tile);
  const id = city.chunks.get(tileKey(chunk.col, chunk.row));
  return id === undefined ? null : getTerrain(terrains, id);
}

/** Diz se toda a área está no chão que a construção pede. Quem não pede nenhum cabe em todos. */
export function fitsBiome(
  city: City,
  terrains: Terrains,
  { onlyOn }: BuildingDef,
  area: Area,
): boolean {
  if (onlyOn === null) return true;
  for (let row = area.row; row < area.row + area.rows; row++) {
    for (let col = area.col; col < area.col + area.cols; col++) {
      if (terrainAt(city, terrains, { col, row })?.art.surface !== onlyOn) return false;
    }
  }
  return true;
}

/** O resultado de `checkPlacement` levando em conta também o bioma. */
export function checkBiome(
  check: PlacementCheck,
  city: City,
  terrains: Terrains,
  def: BuildingDef,
  area: Area,
): PlacementCheck {
  return check === 'ok' && !fitsBiome(city, terrains, def, area) ? 'biome' : check;
}

/** Nome do primeiro terreno com esse chão, para os textos. */
export function surfaceLabel(terrains: Terrains, surface: string): string {
  return terrains.find(({ art }) => art.surface === surface)?.name ?? surface;
}
