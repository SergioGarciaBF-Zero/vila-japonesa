import { describe, expect, it } from 'vitest';
import { noise } from '../src/art/noise';
import {
  buildRoadNetwork,
  CAR_LENGTH,
  CAR_WIDTH,
  laneLines,
  SIDEWALK,
  type RoadNetwork,
} from '../src/game/roads';
import { createTraffic, type Walker } from '../src/game/traffic';
import { carImage, headingOf, residentImage } from '../src/art/critters';
import { gridToWorld, tileKey } from '../src/iso/coords';

/** Mapa em texto: cada `#` é uma rua. */
function roadsFrom(...rows: string[]): ReadonlySet<string> {
  const keys = rows.flatMap((line, row) =>
    [...line].flatMap((symbol, col) => (symbol === '#' ? [tileKey(col, row)] : [])),
  );
  return new Set(keys);
}

const lanesOf = (network: RoadNetwork, col: number, row: number): readonly number[] => {
  const lane = network.get(tileKey(col, row))?.lane;
  return [lane?.col ?? NaN, lane?.row ?? NaN];
};

const linesOf = (network: RoadNetwork, col: number, row: number): readonly number[] => {
  const road = network.get(tileKey(col, row));
  return road ? laneLines(network, road) : [];
};

describe('ruas de mão dupla', () => {
  it('uma rua sozinha continua simples', () => {
    const network = buildRoadNetwork(roadsFrom('.....', '#####', '.....'));
    expect(lanesOf(network, 2, 1)).toEqual([0, 0]);
    expect(linesOf(network, 2, 1)).toEqual([0, 0, 0, 0]);
  });

  it('duas ruas lado a lado viram mão dupla, com trânsito pela direita', () => {
    const alongCols = buildRoadNetwork(roadsFrom('#####', '#####'));
    expect(lanesOf(alongCols, 2, 0)).toEqual([-1, 0]);
    expect(lanesOf(alongCols, 2, 1)).toEqual([1, 0]);
    expect(linesOf(alongCols, 2, 0)).toEqual([0, 2, 0, 0]);
    expect(linesOf(alongCols, 2, 1)).toEqual([0, 0, 0, 2]);

    const alongRows = buildRoadNetwork(roadsFrom('##', '##', '##', '##', '##'));
    expect(lanesOf(alongRows, 0, 2)).toEqual([0, 1]);
    expect(lanesOf(alongRows, 1, 2)).toEqual([0, -1]);
  });

  it('quatro ruas lado a lado têm duas faixas em cada sentido', () => {
    const network = buildRoadNetwork(roadsFrom('######', '######', '######', '######'));
    expect([0, 1, 2, 3].map((row) => lanesOf(network, 2, row)[0])).toEqual([-1, -1, 1, 1]);
    expect(linesOf(network, 2, 0)[1]).toBe(1);
    expect(linesOf(network, 2, 1)[1]).toBe(2);
  });

  it('só o trecho em que as duas andam juntas é de mão dupla', () => {
    const network = buildRoadNetwork(roadsFrom('########', '....####'));
    expect(lanesOf(network, 1, 0)).toEqual([0, 0]);
    expect(lanesOf(network, 6, 0)).toEqual([-1, 0]);
  });

  it('uma rua que chega em outra não vira mão dupla', () => {
    const network = buildRoadNetwork(roadsFrom('#####', '..#..', '..#..', '..#..'));
    for (const { lane } of network.values()) expect(lane).toEqual({ col: 0, row: 0 });
  });

  it('o cruzamento de duas ruas duplas tem sentidos nos dois eixos e nenhuma linha', () => {
    const network = buildRoadNetwork(
      roadsFrom('..##..', '..##..', '######', '######', '..##..', '..##..'),
    );
    expect(lanesOf(network, 2, 2)).toEqual([-1, 1]);
    expect(lanesOf(network, 3, 3)).toEqual([1, -1]);
    expect(linesOf(network, 2, 2)).toEqual([0, 0, 0, 0]);
  });
});

/** Números repetíveis, para o teste falhar sempre no mesmo lugar. */
function seededRandom(seed: number): () => number {
  let turn = 0;
  return () => noise(turn++, seed, 77);
}

/** Cidade inventada: traços retos de várias larguras. */
function randomRoads(seed: number): ReadonlySet<string> {
  const random = seededRandom(seed * 31 + 5);
  const int = (max: number): number => Math.floor(random() * max);
  const roads = new Set<string>();
  const strokes = 2 + int(6);
  for (let i = 0; i < strokes; i++) {
    const isAlongCols = random() < 0.5;
    const start = int(12);
    const across = int(16);
    const length = 3 + int(12);
    const width = 1 + int(3);
    for (let along = start; along < start + length; along++) {
      for (let side = across; side < across + width; side++) {
        roads.add(isAlongCols ? tileKey(along, side) : tileKey(side, along));
      }
    }
  }
  return roads;
}

const CITIES: Readonly<Record<string, ReadonlySet<string>>> = {
  'rua sem saída': roadsFrom('########'),
  'rua dupla': roadsFrom('########', '########'),
  quarteirão: roadsFrom('######', '#....#', '#....#', '######'),
  'cruzamento simples': roadsFrom('...#...', '...#...', '#######', '...#...', '...#...'),
  'cruzamento duplo': roadsFrom('..##..', '..##..', '######', '######', '..##..', '..##..'),
  'dupla que afina': roadsFrom('########', '....####'),
  'dupla que afina do outro lado': roadsFrom('....####', '########'),
  curva: roadsFrom('#####', '#####', '##...', '##...', '##...'),
  ...Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`cidade ${i}`, randomRoads(i)])),
};

interface Box {
  readonly col0: number;
  readonly col1: number;
  readonly row0: number;
  readonly row1: number;
}

function carBox({ col, row, heading }: Walker): Box {
  const [cols, rows] = heading.col === 0 ? [CAR_WIDTH, CAR_LENGTH] : [CAR_LENGTH, CAR_WIDTH];
  return { col0: col - cols / 2, col1: col + cols / 2, row0: row - rows / 2, row1: row + rows / 2 };
}

const overlaps = (a: Box, b: Box): boolean =>
  a.col0 < b.col1 && b.col0 < a.col1 && a.row0 < b.row1 && b.row0 < a.row1;

/** O ponto está no asfalto, fora da calçada e das esquinas dela. */
function isAsphalt(roads: ReadonlySet<string>, col: number, row: number): boolean {
  const reach = SIDEWALK - 1e-6;
  return [-reach, 0, reach].every((dc) =>
    [-reach, 0, reach].every((dr) =>
      roads.has(tileKey(Math.floor(col + dc), Math.floor(row + dr))),
    ),
  );
}

/** Pontos da tela cobertos por um morador ou carro, com as mesmas contas do desenho. */
function paintedPixels({ isCar, heading, col, row, yaw = 0 }: Walker): {
  readonly isCar: boolean;
  readonly pixels: ReadonlySet<string>;
} {
  const ground = gridToWorld(col, row);
  const car = isCar ? carImage(0, heading, yaw) : null;
  const image = car ?? residentImage(0, 0, headingOf(heading));
  const left = Math.round(ground.x) - (car ? car.width / 2 : 3);
  const top = Math.round(ground.y) - (car ? 8 + car.originY : image.height);
  const pixels = new Set<string>();
  image.data.forEach((color, i) => {
    if (color > 0) {
      pixels.add(`${left + (i % image.width)},${top + Math.floor(i / image.width)}`);
    }
  });
  return { isCar, pixels };
}

describe('trânsito', () => {
  it.each(Object.entries(CITIES))('%s: cada um no seu lugar', (_, roads) => {
    const traffic = createTraffic(5, seededRandom(roads.size));
    const visited = new Set<string>();
    const problems = new Set<string>();
    for (let i = 0; i < 1500; i++) {
      traffic.step(roads, 500, 0.1);
      const boxes: Box[] = [];
      for (const walker of traffic.walkers()) {
        const { col, row, isCar } = walker;
        const tile = tileKey(Math.floor(col), Math.floor(row));
        if (!roads.has(tile)) problems.add(`fora da rua em ${tile}`);
        if (!isCar) {
          if (isAsphalt(roads, col, row)) problems.add(`morador no asfalto em ${tile}`);
          continue;
        }
        visited.add(tile);
        const box = carBox(walker);
        const isOnAsphalt = [box.col0, box.col1].every((c) =>
          [box.row0, box.row1].every((r) => isAsphalt(roads, c, r)),
        );
        if (!isOnAsphalt) problems.add(`carro na calçada em ${tile}`);
        if (boxes.some((other) => overlaps(box, other))) problems.add(`batida em ${tile}`);
        boxes.push(box);
      }
    }
    expect([...problems]).toEqual([]);
    // Ninguém fica preso: os carros conhecem boa parte da cidade. Ruas soltas podem ficar vazias.
    expect(visited.size).toBeGreaterThan(roads.size * 0.4);
  });

  it.each([
    ['rua simples', roadsFrom('############')],
    ['rua dupla', roadsFrom('############', '############')],
  ])('%s: carros e moradores quase não se encostam na tela', (_, roads) => {
    const traffic = createTraffic(5, seededRandom(4));
    let worst = 0;
    for (let i = 0; i < 3000; i++) {
      traffic.step(roads, 500, 0.1);
      const walkers = traffic.walkers().map(paintedPixels);
      const cars = walkers.filter(({ isCar }) => isCar);
      for (const resident of walkers) {
        if (resident.isCar) continue;
        for (const car of cars) {
          worst = Math.max(worst, [...resident.pixels].filter((key) => car.pixels.has(key)).length);
        }
      }
    }
    // Um morador tem mais de 40 pontos: no pior caso, só o cabelo passa na frente do carro. Na
    // diagonal, no meio de um retorno, o carro é um ponto mais largo.
    expect(worst).toBeLessThanOrEqual(16);
  });

  it('em ruas simples movimentadas, os carros dobram as esquinas em vez de travar', () => {
    const branch = '..#...#...#...#...#..';
    const branches = [branch, branch, branch, branch];
    const roads = roadsFrom(...branches, '#'.repeat(21), ...branches);
    // Com tantos tipos, cada carro tem o seu e dá para segui-lo.
    const traffic = createTraffic(1_000_000, seededRandom(3));
    let last = new Map<number, Walker>();
    let turns = 0;
    let vanished = 0;
    for (let i = 0; i < 3000; i++) {
      traffic.step(roads, 5000, 0.1);
      const cars = traffic.walkers().filter(({ isCar }) => isCar);
      const now = new Map(cars.map((car) => [car.kind, car]));
      for (const [kind, before] of last) {
        const after = now.get(kind);
        if (!after) vanished++;
        else if ((before.heading.col === 0) !== (after.heading.col === 0)) turns++;
      }
      last = now;
    }
    expect(last.size).toBeGreaterThan(5);
    expect(turns).toBeGreaterThan(150);
    expect(vanished).toBeLessThan(5);
  });

  it.each([
    ['rua simples', roadsFrom('########')],
    ['rua dupla', roadsFrom('########', '########')],
  ])('%s: na ponta, o carro faz o retorno girando aos poucos', (_, roads) => {
    const traffic = createTraffic(1_000_000, seededRandom(5));
    let last = new Map<number, number>();
    let turning = 0;
    let worst = 0;
    for (let i = 0; i < 2000; i++) {
      traffic.step(roads, 24, 0.1);
      const now = new Map<number, number>();
      for (const { isCar, kind, heading, yaw = 0 } of traffic.walkers()) {
        if (!isCar) continue;
        if (yaw !== 0) turning++;
        const angle = Math.atan2(heading.row, heading.col) + yaw;
        now.set(kind, angle);
        const before = last.get(kind);
        if (before === undefined) continue;
        const change = Math.atan2(Math.sin(angle - before), Math.cos(angle - before));
        worst = Math.max(worst, Math.abs(change));
      }
      last = now;
    }
    expect(turning).toBeGreaterThan(50);
    // Sozinho na rua dupla, o carro só muda de faixa pelo retorno: nunca dá meia-volta de uma vez.
    expect(worst).toBeLessThanOrEqual(Math.PI / 2 + 1e-6);
  });

  it('os carros respeitam o sentido das ruas duplas', () => {
    const roads = roadsFrom('################', '################');
    const traffic = createTraffic(5, seededRandom(3));
    for (let i = 0; i < 1000; i++) {
      traffic.step(roads, 500, 0.1);
      for (const { isCar, heading, row } of traffic.walkers()) {
        if (isCar && heading.col !== 0) expect(heading.col).toBe(row < 1 ? -1 : 1);
      }
    }
  });

  it('aguenta ruas apagadas e abertas no meio do passeio', () => {
    const traffic = createTraffic(5, seededRandom(9));
    for (let i = 0; i < 600; i++) {
      const roads = randomRoads(Math.floor(i / 20));
      traffic.step(roads, 500, 0.1);
      for (const { col, row } of traffic.walkers()) {
        expect(roads.has(tileKey(Math.floor(col), Math.floor(row)))).toBe(true);
      }
    }
  });

  it('com pouco movimento, sobram poucos, mas a rua não fica vazia', () => {
    const count = (roads: ReadonlySet<string>, activity: number): readonly number[] => {
      const traffic = createTraffic(5, seededRandom(7));
      for (let i = 0; i < 600; i++) traffic.step(roads, 500, 0.1);
      for (let i = 0; i < 600; i++) traffic.step(roads, 500, 0.1, activity);
      const cars = traffic.walkers().filter(({ isCar }) => isCar).length;
      return [cars, traffic.walkers().length - cars];
    };
    const big = roadsFrom(...Array.from({ length: 12 }, () => '############'));
    const [dayCars = 0, dayResidents = 0] = count(big, 1);
    const [nightCars = 0, nightResidents = 0] = count(big, 0.2);
    expect(nightCars).toBeGreaterThan(0);
    expect(nightCars).toBeLessThanOrEqual(dayCars * 0.2);
    expect(nightResidents).toBeGreaterThan(0);
    expect(nightResidents).toBeLessThanOrEqual(dayResidents * 0.2);
    expect(count(roadsFrom('########'), 0.1)).toEqual([1, 1]);
  });

  it('sem ruas, não há ninguém', () => {
    const traffic = createTraffic(5);
    traffic.step(new Set(), 500, 0.1);
    expect(traffic.walkers()).toEqual([]);
  });
});

describe('caminho só de pessoas', () => {
  /** Uma rua em cima e, encostado nela, um caminho que desce. */
  const mixed = new Map<string, string>([
    ...Array.from({ length: 12 }, (_, col) => [tileKey(col, 0), 'asphalt'] as const),
    ...Array.from({ length: 9 }, (_, i) => [tileKey(5, i + 1), 'lily'] as const),
  ]);

  it('leva gente pelo meio e nunca um carro', () => {
    const traffic = createTraffic(5, seededRandom(11), new Set(['lily']));
    let onPath = 0;
    for (let i = 0; i < 1500; i++) {
      traffic.step(mixed, 200, 0.05);
      for (const { isCar, col, row } of traffic.walkers()) {
        if (row < 1) continue;
        expect(isCar).toBe(false);
        expect(col).toBeCloseTo(5.5);
        onPath++;
      }
    }
    expect(onPath).toBeGreaterThan(0);
  });

  it('esvazia quando o caminho é vendido', () => {
    const traffic = createTraffic(5, seededRandom(2), new Set(['lily']));
    for (let i = 0; i < 50; i++) traffic.step(mixed, 200, 0.05);
    const streets = new Map([...mixed].filter(([, type]) => type !== 'lily'));
    traffic.step(streets, 200, 0.05);
    expect(traffic.walkers().every(({ row }) => row < 1)).toBe(true);
  });
});
