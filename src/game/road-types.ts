import type { RoadArt } from '../art/road-art';

/** Um tipo de rua. Todos servem igual às construções; mudam preço, aparência e quem passa. */
export interface RoadType {
  readonly id: string;
  readonly name: string;
  readonly level: number;
  /** Preço de um tile, em dinheiro. */
  readonly cost: number;
  readonly art: RoadArt;
  /** Chão sobre o qual pode ser feito, como "water"; `null` vale em qualquer um. */
  readonly onlyOn: string | null;
  /** Chão sobre o qual não pode ser feito; `null` não recusa nenhum. */
  readonly notOn: string | null;
  /** Caminho só de pessoas: os carros não entram. */
  readonly isWalkOnly: boolean;
}

/** Tipos de rua, na ordem da loja. O primeiro é o padrão. */
export type RoadTypes = readonly [RoadType, ...RoadType[]];

/** Lê e valida o campo "art"; quem conhece os desenhos é a camada de arte. */
export type RoadArtParser = (
  raw: unknown,
  report: (field: string, expected: string) => void,
) => RoadArt;

/** Valida o conteúdo de roads.json e lista todos os problemas de uma vez. */
export function parseRoadTypes(raw: unknown, parseArt: RoadArtParser): RoadTypes {
  const problems: string[] = [];
  const list: unknown[] = Array.isArray(raw) ? raw : [];
  const types = list.map((entry, i): RoadType => {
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
    const integer = (key: string): number => {
      const value = source[key];
      if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 1) return value;
      report(key, 'um número inteiro a partir de 1');
      return 1;
    };
    const onlyOn = source['onlyOn'] === undefined ? null : text('onlyOn', /\S/, 'um chão');
    const notOn = source['notOn'] === undefined ? null : text('notOn', /\S/, 'um chão');
    const walkOnly = source['walkOnly'] ?? false;
    if (typeof walkOnly !== 'boolean') report('walkOnly', 'true ou false');
    return {
      onlyOn,
      notOn,
      isWalkOnly: walkOnly === true,
      id: text('id', /^[a-z][a-z0-9_]*$/, 'um texto em minúsculas, como "dirt"'),
      name: text('name', /\S/, 'um texto não vazio'),
      level: integer('level'),
      cost: integer('cost'),
      art: parseArt(source['art'], report),
    };
  });
  if (new Set(types.map(({ id }) => id)).size < types.length) problems.push('há "id" repetido.');
  const [first, ...rest] = types;
  if (!first) problems.push('a lista está vazia.');
  if (!first || problems.length > 0) {
    throw new Error(`Problemas em roads.json:\n- ${problems.join('\n- ')}`);
  }
  return [first, ...rest];
}

/** Diz se o tipo aceita o chão, como "water". */
export function fitsGround({ onlyOn, notOn }: RoadType, ground: string | undefined): boolean {
  return (onlyOn === null || ground === onlyOn) && (notOn === null || ground !== notOn);
}

/** Os ids dos caminhos que boiam na água, sem deck por baixo. */
export function floatingIds(types: RoadTypes): ReadonlySet<string> {
  return new Set(types.filter((type) => type.onlyOn === 'water').map((type) => type.id));
}

/** Os ids dos caminhos por onde os carros não passam. */
export function walkOnlyIds(types: RoadTypes): ReadonlySet<string> {
  return new Set(types.filter((type) => type.isWalkOnly).map((type) => type.id));
}

/** Tipo de uma rua do mapa. Um tipo que saiu do jogo vira o padrão. */
export function getRoadType(types: RoadTypes, id: string | undefined): RoadType {
  return types.find((type) => type.id === id) ?? types[0];
}
