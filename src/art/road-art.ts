import { PALETTE, type ColorName } from './palette';

/**
 * Desenho do piso: liso, gramado com duas trilhas de roda, batido (trilhas largas e dois tons) ou
 * de pedras encaixadas.
 */
export const ROAD_SURFACES = ['smooth', 'grassy', 'worn', 'cobbles'] as const;
export type RoadSurface = (typeof ROAD_SURFACES)[number];

/** Receita de um tipo de rua. Todas as cores são da paleta. */
export interface RoadArt {
  readonly surface: RoadSurface;
  readonly base: ColorName;
  /** Trilhas de roda ou juntas das pedras. */
  readonly detail: ColorName;
  /** Calçada. Nos pisos gramado e batido, que não têm calçada, é o segundo tom da pista. */
  readonly walk: ColorName;
  /** Sem borda, as beiras são o próprio chão do terreno e a pista acaba em uma linha irregular. */
  readonly border: ColorName | null;
  /** Se as ruas de mão dupla ganham linhas pintadas. */
  readonly hasLines: boolean;
}

/** Rua comum, para desenhos que não dizem o tipo. */
export const PLAIN_ROAD: RoadArt = {
  surface: 'smooth',
  base: 'slate',
  detail: 'slate',
  walk: 'creamLight',
  border: 'steel',
  hasLines: true,
};

export function parseRoadArt(
  raw: unknown,
  report: (field: string, expected: string) => void,
): RoadArt {
  const source =
    typeof raw === 'object' && raw !== null && !Array.isArray(raw)
      ? (raw as Readonly<Record<string, unknown>>)
      : {};
  const color = (key: string): ColorName => {
    const value = source[key];
    if (typeof value === 'string' && Object.hasOwn(PALETTE, value)) return value as ColorName;
    report(`art.${key}`, 'o nome de uma cor da paleta');
    return 'slate';
  };
  const surface = ROAD_SURFACES.find((name) => name === source['surface']);
  if (!surface) report('art.surface', `um destes valores: ${ROAD_SURFACES.join(', ')}`);
  const lines = source['lines'] ?? false;
  if (typeof lines !== 'boolean') report('art.lines', 'true ou false');
  return {
    surface: surface ?? 'smooth',
    base: color('base'),
    detail: color('detail'),
    walk: color('walk'),
    border: source['border'] === undefined ? null : color('border'),
    hasLines: lines === true,
  };
}
