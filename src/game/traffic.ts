import { gridToWorld, parseTileKey, tileKey, type Tile } from '../iso/coords';
import {
  axisOf,
  buildRoadNetwork,
  crossAxis,
  hasSidewalk,
  isSameStep,
  lanePosition,
  neighbor,
  nextFootpath,
  passingPosition,
  reverse,
  roadExits,
  signOf,
  splitRoads,
  STEPS,
  type Axis,
  type Footpath,
  type RoadNetwork,
  type RoadTile,
  type RoadTiles,
  type Sign,
  type Step,
} from './roads';

/** Quem passeia pela cidade. `col` e `row` são a posição exata dos pés ou do centro do carro. */
export interface Walker extends Tile {
  readonly isCar: boolean;
  readonly kind: number;
  readonly heading: Step;
  /** Só carros fazendo o retorno: quanto estão virados além de `heading`, em radianos. */
  readonly yaw?: number;
}

/** Um retorno em andamento: de onde o carro saiu e em que faixa vai terminar. */
interface Turn {
  /** De 0 a 1. */
  done: number;
  readonly along: number;
  readonly across: number;
  readonly endAcross: number;
}

interface Car {
  readonly kind: number;
  /** Tiles por segundo. */
  readonly speed: number;
  /** Posição do centro, em tiles. */
  readonly at: Record<Axis, number>;
  from: RoadTile;
  /** `null` enquanto espera a vez. */
  to: RoadTile | null;
  heading: Step;
  /** Enquanto faz o retorno, `heading` ainda é a direção em que chegou. */
  turn: Turn | null;
  /** Acabou o retorno e ainda não saiu do tile em que o fez. */
  isLeaving: boolean;
  /** Segundos parado. */
  waited: number;
}

interface Resident {
  readonly kind: number;
  readonly speed: number;
  /** Distância até a borda da rua, em tiles. */
  readonly inset: number;
  path: Footpath;
  /** Quanto já andou neste pedaço de calçada, em tiles. */
  walked: number;
}

const MAX_RESIDENTS = 60;
const MAX_CARS = 20;
const MAX_STROLLERS = 30;
const TILES_PER_STROLLER = 3;
const TILES_PER_RESIDENT = 4;
const TILES_PER_CAR = 7;
/** Segundos parado até aceitar voltar pela outra faixa e, sem jeito, até sair da rua. */
const PATIENCE = 1.5;
const MAX_WAIT = 6;
/** A que distância, em tiles, dois carros de frente encostam para passar um pelo outro. */
const MEETING_AHEAD = 1.8;
const MEETING_BEHIND = 0.5;
/** Tiles por segundo ao mudar de lado. */
const SIDE_SPEED = 0.8;
/** Duração de um retorno. */
const TURN_SECONDS = 1;
/** Quanto o retorno avança além do ponto em que começa, em tiles. */
const TURN_DEPTH = 1.5 / 16;
/** Por onde passa, na largura da rua, o meio do retorno de uma rua simples. */
const TURN_MIDDLE = 7.5 / 16;
/** Quem vai e quem vem pela mesma calçada passam lado a lado. */
const INSETS = [0.8 / 16, 1.5 / 16] as const;

/** Quem anda pelo meio de um caminho só de pessoas, de um tile para o vizinho. */
interface Stroller {
  readonly kind: number;
  readonly speed: number;
  from: Tile;
  to: Tile;
  /** Quanto já andou até `to`, de 0 a 1. */
  walked: number;
}

export interface Traffic {
  /**
   * Avança `seconds` e ajusta a quantidade às ruas e à população. `activity`, de 0 a 1, é a
   * parte dela que está na rua; mesmo baixa, deixa ao menos um de cada onde caberia alguém.
   */
  step(roads: RoadTiles, population: number, seconds: number, activity?: number): void;
  /** Todos, de trás para frente. */
  walkers(): readonly Walker[];
}

/**
 * Moradores e carros que passeiam pela cidade. São só enfeite: não entram no save.
 *
 * Os moradores contornam os quarteirões pela calçada e nunca atravessam a rua. Nos caminhos só de
 * pessoas (tipos em `walkOnly`), eles vão pelo meio e nenhum carro entra. Cada carro
 * reserva o tile para onde vai, então dois carros nunca ocupam o mesmo lugar. Só nas ruas
 * estreitas cabem dois, um em cada sentido.
 */
export function createTraffic(
  kinds: number,
  random: () => number = Math.random,
  walkOnly: ReadonlySet<string> = new Set(),
): Traffic {
  let source: RoadTiles = new Set();
  /** As ruas, sem os caminhos só de pessoas. */
  let roads: RoadTiles = new Set();
  let paths: ReadonlySet<string> = new Set();
  let pathKeys: readonly string[] = [];
  let strollers: Stroller[] = [];
  let roadKeys: readonly string[] = [];
  let network: RoadNetwork = new Map();
  let cars: Car[] = [];
  let residents: Resident[] = [];

  const pick = <T>(list: readonly T[]): T | undefined => list[Math.floor(random() * list.length)];

  const changeRoads = (next: RoadTiles): void => {
    source = next;
    const split = splitRoads(next, walkOnly);
    roads = split.streets;
    paths = split.paths;
    pathKeys = [...paths];
    const isPath = ({ col, row }: Tile): boolean => paths.has(tileKey(col, row));
    strollers = strollers.filter(({ from, to }) => isPath(from) && isPath(to));
    roadKeys = [...roads.keys()];
    network = buildRoadNetwork(roads);
    residents = residents.filter(({ path }) => hasSidewalk(roads, path.tile, path.side));
    // As faixas podem ter mudado de sentido: quem ficou fora do lugar sai da rua.
    const before = cars;
    cars = [];
    for (const car of before) {
      // O arco foi medido na rua de antes: quem estava no retorno sai.
      if (car.turn) continue;
      const from = network.get(car.from.key);
      const to = car.to && network.get(car.to.key);
      if (!from || to === undefined) continue;
      const canGoOn =
        to === null ||
        roadExits(network, from, car.heading, true).some((step) => isSameStep(step, car.heading));
      if (!canGoOn || isTaken(from, car.heading) || (to && isTaken(to, car.heading))) continue;
      cars.push(Object.assign(car, { from, to }));
    }
  };

  /**
   * Já há alguém no lugar de quem passa por `tile` indo para `heading`. Cada tile recebe um
   * carro; em uma rua estreita, um em cada sentido.
   */
  const isTaken = (tile: RoadTile, heading: Step, self: Car | null = null): boolean =>
    cars.some((car) => {
      if (car === self || (car.from.key !== tile.key && car.to?.key !== tile.key)) return false;
      // Quem faz o retorno ocupa a largura toda da rua, até sair dali: quem vinha atrás espera,
      // para os dois terem distância de encostar cada um no seu lado.
      const isWide =
        car.turn !== null || (car.isLeaving && car.to !== null && car.from.key === tile.key);
      return tile.narrow === null || isWide || isSameStep(car.heading, heading);
    });

  /** O lado esquerdo de quem anda para `heading`, por onde o retorno é feito. */
  const leftOf = ({ col, row }: Step): Step => ({ col: row, row: -col as Sign });

  /**
   * Começa o retorno, se `step` for um: voltar por onde veio ou, no fim de uma rua dupla, passar
   * para a faixa do outro sentido. Devolve `false` quando é uma saída comum.
   */
  const isUTurn = (car: Car, step: Step): boolean => {
    if (isSameStep(step, reverse(car.heading))) return true;
    const axis = axisOf(car.heading);
    const sign = signOf(car.heading);
    const ahead = neighbor(car.from.tile, car.heading);
    const side = neighbor(car.from.tile, step);
    return (
      axisOf(step) !== axis &&
      !network.has(tileKey(ahead.col, ahead.row)) &&
      car.from.lane[axis] === sign &&
      network.get(tileKey(side.col, side.row))?.lane[axis] === -sign
    );
  };

  const startTurn = (car: Car, step: Step): boolean => {
    const axis = axisOf(car.heading);
    const across = crossAxis(axis);
    const isSameTile = isSameStep(step, reverse(car.heading));
    const { col, row } = neighbor(car.from.tile, step);
    const to = isSameTile ? null : network.get(tileKey(col, row));
    if (to === undefined) return false;
    // O retorno precisa do lugar inteiro: ninguém mais, em nenhum sentido.
    const places = to ? [car.from.key, to.key] : [car.from.key];
    const isBusy = cars.some(
      (other) =>
        other !== car && places.some((key) => other.from.key === key || other.to?.key === key),
    );
    if (isBusy) return false;
    car.to = to;
    car.turn = {
      done: 0,
      along: car.at[axis],
      across: car.at[across],
      endAcross: to ? anchorOf(to, across) : car.at[across],
    };
    car.waited = 0;
    return true;
  };

  /** Anda no arco do retorno. No fim dele, o carro segue no sentido contrário. */
  const turnCar = (car: Car, turn: Turn, seconds: number): void => {
    const axis = axisOf(car.heading);
    const across = crossAxis(axis);
    turn.done = Math.min(1, turn.done + seconds / TURN_SECONDS);
    const sweep = Math.PI * turn.done;
    car.at[axis] = turn.along + signOf(car.heading) * TURN_DEPTH * Math.sin(sweep);
    if (car.to) {
      // Rua dupla: meio círculo de uma faixa até a outra.
      const center = (turn.across + turn.endAcross) / 2;
      car.at[across] = center + (turn.across - center) * Math.cos(sweep);
    } else {
      // Rua simples: abre até o meio da rua, onde cabe atravessado, e volta para a faixa.
      const middle = car.from.tile[across] + TURN_MIDDLE;
      car.at[across] = turn.across + (middle - turn.across) * Math.sin(sweep);
    }
    if (turn.done < 1) return;
    car.from = car.to ?? car.from;
    car.to = null;
    car.turn = null;
    car.heading = reverse(car.heading);
    car.isLeaving = true;
    depart(car);
  };

  /** Tenta sair do lugar. Devolve `false` se não há para onde ir agora. */
  const depart = (car: Car): boolean => {
    const target = (step: Step): RoadTile | undefined => {
      // Voltar por onde veio começa no próprio tile.
      if (isSameStep(step, reverse(car.heading))) return car.from;
      const { col, row } = neighbor(car.from.tile, step);
      return network.get(tileKey(col, row));
    };
    const step = pick(
      roadExits(network, car.from, car.heading, car.waited > PATIENCE).filter((option) => {
        const to = target(option);
        return to && !isTaken(to, option, car) && !isTaken(car.from, option, car);
      }),
    );
    if (!step) return false;
    if (isUTurn(car, step)) return startTurn(car, step);
    car.to = target(step) ?? null;
    car.heading = step;
    car.waited = 0;
    return true;
  };

  /** Ponto por onde os carros passam em um tile, em um dos eixos do mapa. */
  const anchorOf = (road: RoadTile, axis: Axis): number =>
    road.tile[axis] + lanePosition(network, road, crossAxis(axis));

  /** Outro carro vem de frente na mesma rua, ou ainda está passando ao lado. */
  const isMeeting = (car: Car): boolean => {
    const axis = axisOf(car.heading);
    const across = crossAxis(axis);
    return cars.some((other) => {
      if (!isSameStep(other.heading, reverse(car.heading))) return false;
      if (other.from.tile[across] !== car.from.tile[across]) return false;
      const ahead = (other.at[axis] - car.at[axis]) * signOf(car.heading);
      return ahead < MEETING_AHEAD && ahead > -MEETING_BEHIND;
    });
  };

  const addCar = (): void => {
    const from = network.get(pick(roadKeys) ?? '');
    if (!from) return;
    const at = { col: anchorOf(from, 'col'), row: anchorOf(from, 'row') };
    // Longe dos outros, para ninguém surgir de repente na frente de um carro.
    const isClear = cars.every(
      (car) => Math.hypot(car.at.col - at.col, car.at.row - at.row) > MEETING_AHEAD,
    );
    const heading = pick(
      STEPS.filter((step) => {
        const lane = from.lane[axisOf(step)];
        return lane === 0 || lane === signOf(step);
      }),
    );
    if (!heading || !isClear) return;
    const speed = 1 + random() * 0.4;
    const kind = Math.floor(random() * kinds);
    const car: Car = {
      kind,
      speed,
      at,
      from,
      to: null,
      heading,
      turn: null,
      isLeaving: false,
      waited: 0,
    };
    // Ninguém surge já no meio de um retorno.
    if (depart(car) && !car.turn) cars.push(car);
  };

  const moveCar = (car: Car, seconds: number): void => {
    if (car.turn) {
      turnCar(car, car.turn, seconds);
      return;
    }
    const axis = axisOf(car.heading);
    const across = crossAxis(axis);
    // O carro muda de lado aos poucos, sem virar, enquanto anda.
    const road = car.to ?? car.from;
    // Na saída da rua estreita ainda pode haver alguém entrando ao lado.
    const isNarrow = road.narrow === axis || car.from.narrow === axis;
    const side =
      isNarrow && isMeeting(car)
        ? road.tile[across] + passingPosition(car.heading)
        : anchorOf(road, across);
    const reach = SIDE_SPEED * seconds;
    car.at[across] += Math.max(-reach, Math.min(reach, side - car.at[across]));
    if (!car.to) {
      car.waited += seconds;
      depart(car);
      return;
    }
    const sign = signOf(car.heading);
    const goal = anchorOf(car.to, axis);
    car.at[axis] += sign * car.speed * seconds;
    const extra = (car.at[axis] - goal) * sign;
    if (extra < 0) return;
    car.at[axis] = goal;
    car.from = car.to;
    car.to = null;
    car.isLeaving = false;
    // O que passou do ponto continua na nova direção, para a velocidade não cair nas esquinas.
    if (depart(car) && !car.turn) car.at[axisOf(car.heading)] += signOf(car.heading) * extra;
  };

  const addResident = (): void => {
    const key = pick(roadKeys);
    if (key === undefined) return;
    const tile = parseTileKey(key);
    const side = pick(STEPS.filter((step) => hasSidewalk(roads, tile, step)));
    const move = side && pick(STEPS.filter((step) => axisOf(step) !== axisOf(side)));
    if (!side || !move) return;
    // O lado de dentro da calçada depende do sentido em que se dá a volta.
    const isClockwise = side.col * move.row - side.row * move.col > 0;
    residents.push({
      kind: Math.floor(random() * kinds),
      speed: 0.4 + random() * 0.2,
      inset: INSETS[isClockwise ? 0 : 1],
      path: { tile, side, move },
      walked: 0.3 + random() * 0.4,
    });
  };

  const moveResident = (resident: Resident, seconds: number): void => {
    resident.walked += resident.speed * seconds;
    const { path, overshoot } = nextFootpath(roads, resident.path, resident.inset);
    const end = 1 + overshoot;
    if (resident.walked < end) return;
    resident.path = path;
    // Nas esquinas, o novo pedaço começa à mesma distância da borda em que o outro acabou.
    resident.walked = resident.walked - end - overshoot;
  };

  /** Os tiles de caminho encostados em um tile. */
  const pathNeighbors = (tile: Tile): Tile[] =>
    STEPS.map((step) => neighbor(tile, step)).filter(({ col, row }) =>
      paths.has(tileKey(col, row)),
    );

  const addStroller = (): void => {
    const key = pick(pathKeys);
    if (key === undefined) return;
    const from = parseTileKey(key);
    const to = pick(pathNeighbors(from));
    if (!to) return;
    const speed = 0.35 + random() * 0.2;
    strollers.push({ kind: Math.floor(random() * kinds), speed, from, to, walked: 0 });
  };

  const moveStroller = (stroller: Stroller, seconds: number): void => {
    stroller.walked += stroller.speed * seconds;
    if (stroller.walked < 1) return;
    const { from, to } = stroller;
    const options = pathNeighbors(to);
    const ahead = options.filter(({ col, row }) => col !== from.col || row !== from.row);
    // No fim do caminho, dá meia-volta.
    stroller.from = to;
    stroller.to = pick(ahead.length > 0 ? ahead : options) ?? from;
    stroller.walked -= 1;
  };

  const placeStroller = ({ kind, from, to, walked }: Stroller): Walker => ({
    isCar: false,
    kind,
    heading: {
      col: Math.sign(to.col - from.col) as Sign,
      row: Math.sign(to.row - from.row) as Sign,
    },
    col: from.col + (to.col - from.col) * walked + 0.5,
    row: from.row + (to.row - from.row) * walked + 0.5,
  });

  const adjust = (count: number, goal: number, add: () => void, remove: () => void): void => {
    if (count > goal) remove();
    else if (count < goal) add();
  };

  const placeCar = ({ kind, heading, at, turn }: Car): Walker => {
    const car = { isCar: true, kind, col: at.col, row: at.row };
    if (!turn) return { ...car, heading };
    // `heading` é a direção mais próxima das quatro, e `yaw`, o que falta para o ângulo certo.
    const quarter = Math.round(turn.done * 2);
    const facing = [heading, leftOf(heading), reverse(heading)][quarter] ?? heading;
    return { ...car, heading: facing, yaw: (quarter / 2 - turn.done) * Math.PI };
  };

  const placeResident = ({ kind, path, inset, walked }: Resident): Walker => {
    const { tile, side, move } = path;
    const offset = (sideSign: Sign, moveSign: Sign): number => {
      if (sideSign !== 0) return sideSign > 0 ? 1 - inset : inset;
      return moveSign > 0 ? walked : 1 - walked;
    };
    return {
      isCar: false,
      kind,
      heading: move,
      col: tile.col + offset(side.col, move.col),
      row: tile.row + offset(side.row, move.row),
    };
  };

  return {
    step(nextRoads, population, seconds, activity = 1) {
      if (nextRoads !== source) changeRoads(nextRoads);
      const residentGoal = Math.min(MAX_RESIDENTS, roads.size / TILES_PER_RESIDENT, population / 2);
      const carGoal = Math.min(MAX_CARS, roads.size / TILES_PER_CAR, population / 8);
      const goalNow = (goal: number): number =>
        goal < 1 ? 0 : Math.max(1, Math.floor(goal * activity));
      adjust(residents.length, goalNow(residentGoal), addResident, () => residents.shift());
      adjust(cars.length, goalNow(carGoal), addCar, () => cars.shift());
      const strollerGoal = Math.min(MAX_STROLLERS, paths.size / TILES_PER_STROLLER, population / 2);
      adjust(strollers.length, goalNow(strollerGoal), addStroller, () => strollers.shift());
      for (const stroller of strollers) moveStroller(stroller, seconds);
      for (const resident of residents) moveResident(resident, seconds);
      for (const car of cars) moveCar(car, seconds);
      cars = cars.filter((car) => car.waited < MAX_WAIT);
    },

    walkers() {
      const depth = ({ col, row }: Walker): number => gridToWorld(col, row).y;
      return [
        ...cars.map(placeCar),
        ...residents.map(placeResident),
        ...strollers.map(placeStroller),
      ].sort((a, b) => depth(a) - depth(b));
    },
  };
}
