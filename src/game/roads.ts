import { parseTileKey, tileKey, type Tile } from '../iso/coords';

export type Sign = -1 | 0 | 1;

/** Passo para um tile vizinho. */
export interface Step {
  readonly col: Sign;
  readonly row: Sign;
}

export const STEPS: readonly Step[] = [
  { col: 1, row: 0 },
  { col: 0, row: 1 },
  { col: -1, row: 0 },
  { col: 0, row: -1 },
];

/** Tiles com rua, no formato de `tileKey`. Serve um conjunto ou um mapa de tipos. */
export interface RoadTiles {
  readonly size: number;
  has(key: string): boolean;
  keys(): Iterable<string>;
  /** O tipo da rua, quando o conjunto guarda isso. */
  get?(key: string): string | undefined;
}

/** Separa as ruas, onde andam os carros, dos caminhos só de pessoas. */
export function splitRoads(
  roads: RoadTiles,
  walkOnly: ReadonlySet<string>,
): { readonly streets: ReadonlySet<string>; readonly paths: ReadonlySet<string> } {
  const streets = new Set<string>();
  const paths = new Set<string>();
  for (const key of roads.keys()) {
    (walkOnly.has(roads.get?.(key) ?? '') ? paths : streets).add(key);
  }
  return { streets, paths };
}

export type Axis = 'col' | 'row';

export const axisOf = (step: Step): Axis => (step.col !== 0 ? 'col' : 'row');
export const signOf = (step: Step): Sign => (step.col !== 0 ? step.col : step.row);
export const crossAxis = (axis: Axis): Axis => (axis === 'col' ? 'row' : 'col');
export const reverse = ({ col, row }: Step): Step => ({ col: -col as Sign, row: -row as Sign });
export const isSameStep = (a: Step, b: Step): boolean => a.col === b.col && a.row === b.row;
export const neighbor = ({ col, row }: Tile, step: Step): Tile => ({
  col: col + step.col,
  row: row + step.row,
});

const stepAlong = (axis: Axis, sign: Sign): Step =>
  axis === 'col' ? { col: sign, row: 0 } : { col: 0, row: sign };

export interface RoadTile {
  readonly key: string;
  readonly tile: Tile;
  /** Sentido obrigatório em cada eixo; 0 quando o tile não faz parte de uma rua dupla. */
  readonly lane: Readonly<Record<Axis, Sign>>;
  /** Eixo de uma rua simples reta, onde dois carros passam lado a lado; `null` nos outros. */
  readonly narrow: Axis | null;
}

export type RoadNetwork = ReadonlyMap<string, RoadTile>;

/** Tamanho da fila de ruas que passa por cada tile em um eixo. */
function measureRuns(roads: RoadTiles, axis: Axis): Map<string, readonly string[]> {
  const runs = new Map<string, readonly string[]>();
  const forward = stepAlong(axis, 1);
  const backward = stepAlong(axis, -1);
  for (const key of roads.keys()) {
    let tile = parseTileKey(key);
    const before = neighbor(tile, backward);
    if (roads.has(tileKey(before.col, before.row))) continue;
    const run: string[] = [];
    while (roads.has(tileKey(tile.col, tile.row))) {
      run.push(tileKey(tile.col, tile.row));
      tile = neighbor(tile, forward);
    }
    for (const member of run) runs.set(member, run);
  }
  return runs;
}

/**
 * Descobre as ruas duplas, os sentidos e as ruas estreitas.
 *
 * Duas ruas lado a lado viram uma de mão dupla, com trânsito pela direita. Uma rua sozinha
 * é estreita: os carros andam pelo centro e encostam na direita para passar um pelo outro.
 */
export function buildRoadNetwork(roads: RoadTiles): RoadNetwork {
  const runs = { col: measureRuns(roads, 'col'), row: measureRuns(roads, 'row') };
  const has = (tile: Tile): boolean => roads.has(tileKey(tile.col, tile.row));

  // Uma fila só é uma rua naquele eixo se for mais comprida que larga em algum ponto. Sem isso,
  // a largura de uma rua dupla pareceria uma rua atravessada.
  const streets: Record<Axis, Set<string>> = { col: new Set(), row: new Set() };
  for (const axis of ['col', 'row'] as const) {
    const others = runs[crossAxis(axis)];
    for (const run of new Set(runs[axis].values())) {
      const width = Math.min(...run.map((key) => others.get(key)?.length ?? 1));
      if (run.length >= 2 && run.length > width) for (const key of run) streets[axis].add(key);
    }
  }

  /** Sentido em um eixo, pela posição do tile na largura da rua. */
  const laneOf = (tile: Tile, axis: Axis): Sign => {
    const isStreet = (at: Tile): boolean => streets[axis].has(tileKey(at.col, at.row));
    if (!isStreet(tile)) return 0;
    // Ruas são vizinhas de verdade quando andam juntas por pelo menos dois tiles.
    const isParallel = (from: Tile, side: Step): boolean =>
      isStreet(neighbor(from, side)) &&
      ([-1, 1] as const).some((sign) => {
        const along = neighbor(from, stepAlong(axis, sign));
        return isStreet(along) && isStreet(neighbor(along, side));
      });
    const count = (sign: Sign): number => {
      const side = stepAlong(crossAxis(axis), sign);
      let total = 0;
      for (let at = tile; isParallel(at, side); at = neighbor(at, side)) total++;
      return total;
    };
    const before = count(-1);
    const after = count(1);
    if (before === 0 && after === 0) return 0;
    // Mão direita: quem vai na direção positiva das colunas anda na linha da frente; nas
    // linhas, é o contrário, porque o mapa é visto na diagonal.
    const isFirstHalf = before < after;
    if (axis === 'col') return isFirstHalf ? -1 : 1;
    return isFirstHalf ? 1 : -1;
  };

  const lanes = new Map<string, Record<Axis, Sign>>();
  for (const key of roads.keys()) {
    const tile = parseTileKey(key);
    lanes.set(key, { col: laneOf(tile, 'col'), row: laneOf(tile, 'row') });
  }

  /** Rua simples que só continua para a frente e para trás. */
  const narrowAxis = (tile: Tile, lane: Record<Axis, Sign>): Axis | null => {
    if (lane.col !== 0 || lane.row !== 0) return null;
    const axes = new Set(STEPS.filter((step) => has(neighbor(tile, step))).map(axisOf));
    return axes.size === 1 ? ([...axes][0] ?? null) : null;
  };

  return new Map(
    [...lanes].map(([key, lane]) => {
      const tile = parseTileKey(key);
      return [key, { key, tile, lane, narrow: narrowAxis(tile, lane) }];
    }),
  );
}

/** Medidas da rua dentro de um tile, em frações dele. */
export const SIDEWALK = 4 / 16;
export const CAR_LENGTH = 6 / 16;
export const CAR_WIDTH = 3.6 / 16;

/** Posição da faixa na largura do tile, para quem anda ao longo de `axis`. */
export function lanePosition(network: RoadNetwork, { tile, lane }: RoadTile, axis: Axis): number {
  const [before, after] = ([-1, 1] as const).map((sign) => {
    const { col, row } = neighbor(tile, stepAlong(crossAxis(axis), sign));
    return network.get(tileKey(col, row));
  });
  if (lane[axis] === 0) {
    // Longe da ponta e das calçadas, para o carro não encobrir quem passa por elas. A calçada da
    // frente pede mais espaço, por causa da altura dos moradores.
    if (before && after) return 7 / 16;
    if (before) return 6 / 16;
    return after ? 8.5 / 16 : 6.5 / 16;
  }
  const hasBefore = (before?.lane[axis] ?? 0) !== 0;
  const hasAfter = (after?.lane[axis] ?? 0) !== 0;
  if (hasBefore && hasAfter) return 0.5;
  // Mais perto da linha do meio, mas ainda dentro do asfalto de uma rua simples: assim o carro
  // não sobe na calçada onde a rua dupla afina.
  return hasAfter ? 10 / 16 : 6 / 16;
}

/** Onde fica quem encosta na direita para deixar outro passar em uma rua estreita. */
export function passingPosition(heading: Step): number {
  // Mão direita, como nas ruas duplas: veja `laneOf`.
  const isBack = axisOf(heading) === 'col' ? signOf(heading) < 0 : signOf(heading) > 0;
  return isBack ? 6 / 16 : 10 / 16;
}

/**
 * Para onde um carro pode seguir ao chegar em `from` andando para `heading`.
 * Quem está preso (`isStuck`) também pode voltar pela outra faixa de uma rua dupla.
 */
export function roadExits(
  network: RoadNetwork,
  from: RoadTile,
  heading: Step,
  isStuck = false,
): readonly Step[] {
  const at = (tile: Tile): RoadTile | undefined => network.get(tileKey(tile.col, tile.row));
  const isAllowed = (road: RoadTile, step: Step): boolean => {
    const lane = road.lane[axisOf(step)];
    return lane === 0 || lane === signOf(step);
  };
  /** A rua dupla acaba aqui e continua simples para o lado `step`. */
  const narrowsTo = (road: RoadTile, step: Step): boolean =>
    at(neighbor(road.tile, step))?.lane[axisOf(step)] === 0;

  // Entrou pela contramão, onde uma rua simples vira dupla: passa logo para a faixa certa.
  if (!isAllowed(from, heading)) {
    const lanes = siblingLanes(network, from, heading);
    if (lanes.length > 0) return lanes;
  }

  const exits: Step[] = [];
  const crossings: Step[] = [];
  for (const step of STEPS) {
    if (isSameStep(step, reverse(heading))) continue;
    const next = at(neighbor(from.tile, step));
    if (!next) continue;
    const isTurning = axisOf(step) !== axisOf(heading);
    if (!isAllowed(from, step)) {
      // Quem veio da outra faixa pode entrar na rua simples que continua esta.
      if (isTurning && narrowsTo(from, step)) exits.push(step);
      continue;
    }
    if (!isAllowed(next, step)) {
      if (siblingLanes(network, next, step).length > 0) exits.push(step);
      continue;
    }
    // Mudar para a outra faixa só vale para chegar a uma rua do outro lado.
    const along = axisOf(heading);
    if (
      isTurning &&
      from.lane[along] !== 0 &&
      next.lane[along] !== 0 &&
      from.lane[axisOf(step)] === 0
    ) {
      crossings.push(step);
      let beyond: RoadTile | undefined = next;
      let leadsOut = false;
      while (beyond && beyond.lane[along] !== 0) {
        leadsOut ||= narrowsTo(beyond, heading);
        beyond = at(neighbor(beyond.tile, step));
      }
      if (!beyond && !leadsOut) continue;
    }
    exits.push(step);
  }
  // Em uma ponta sem saída não há nenhuma das duas: cai no retorno, mais abaixo.
  if (isStuck && exits.length + crossings.length > 0) return [...new Set([...exits, ...crossings])];
  if (exits.length > 0) return exits;
  // Fim de uma rua dupla: volta pela outra faixa.
  if (crossings.length > 0) return crossings;
  // Desenhos de rua que deixam a faixa sem saída: escapa para o lado, ou volta por onde veio.
  const sides = STEPS.filter((step) => at(neighbor(from.tile, step)));
  const ahead = sides.filter((step) => !isSameStep(step, reverse(heading)));
  return ahead.length > 0 ? ahead : sides;
}

/** Lados em que a faixa vizinha segue no sentido `heading`. */
function siblingLanes(network: RoadNetwork, road: RoadTile, heading: Step): Step[] {
  const axis = axisOf(heading);
  return ([-1, 1] as const)
    .map((sign) => stepAlong(crossAxis(axis), sign))
    .filter((side) => {
      const { col, row } = neighbor(road.tile, side);
      return network.get(tileKey(col, row))?.lane[axis] === signOf(heading);
    });
}

/** Linha pintada em um lado do tile: nenhuma, tracejada entre faixas iguais ou divisa de sentidos. */
export type LaneLine = 0 | 1 | 2;

/** Linhas em cada lado de um tile, na ordem de `STEPS`. Cruzamentos não têm linhas. */
export function laneLines(network: RoadNetwork, road: RoadTile): readonly LaneLine[] {
  const at = (tile: Tile): RoadTile | undefined => network.get(tileKey(tile.col, tile.row));
  return STEPS.map((side) => {
    const across = axisOf(side);
    const axis = crossAxis(across);
    const next = at(neighbor(road.tile, side));
    if (!next || road.lane[axis] === 0 || next.lane[axis] === 0) return 0;
    if (road.lane[across] !== 0 || next.lane[across] !== 0) return 0;
    const isOpen = [side, reverse(side)].some((step) => {
      let other: RoadTile | undefined = road;
      while (other && other.lane[axis] !== 0) other = at(neighbor(other.tile, step));
      return other !== undefined;
    });
    if (isOpen) return 0;
    return road.lane[axis] === next.lane[axis] ? 1 : 2;
  });
}

/** Um pedaço de calçada: o lado `side` de um tile de rua, percorrido na direção `move`. */
export interface Footpath {
  readonly tile: Tile;
  readonly side: Step;
  readonly move: Step;
}

/**
 * Próximo pedaço de calçada e quanto andar além do fim deste tile (negativo: parar antes).
 * A calçada contorna o quarteirão inteiro, então ninguém precisa pisar no asfalto.
 */
export function nextFootpath(
  roads: RoadTiles,
  { tile, side, move }: Footpath,
  inset: number,
): { readonly path: Footpath; readonly overshoot: number } {
  const has = ({ col, row }: Tile): boolean => roads.has(tileKey(col, row));
  const ahead = neighbor(tile, move);
  if (!has(ahead)) {
    return { path: { tile, side: move, move: reverse(side) }, overshoot: -inset };
  }
  const outside = neighbor(ahead, side);
  if (has(outside)) {
    return { path: { tile: outside, side: reverse(move), move: side }, overshoot: inset };
  }
  return { path: { tile: ahead, side, move }, overshoot: 0 };
}

/** O tile tem calçada desse lado. */
export function hasSidewalk(roads: RoadTiles, tile: Tile, side: Step): boolean {
  const { col, row } = neighbor(tile, side);
  return roads.has(tileKey(tile.col, tile.row)) && !roads.has(tileKey(col, row));
}
