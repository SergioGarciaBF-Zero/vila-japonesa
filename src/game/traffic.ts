import { gridToWorld, parseTileKey, tileKey, type Tile } from '../iso/coords';
import {
  axisOf,
  buildRoadNetwork,
  hasSidewalk,
  isSameStep,
  lanePosition,
  neighbor,
  nextFootpath,
  roadExits,
  signOf,
  STEPS,
  type Footpath,
  type RoadNetwork,
  type RoadTile,
  type Sign,
  type Step,
} from './roads';

/** Quem passeia pela cidade. `col` e `row` são a posição exata dos pés ou do centro do carro. */
export interface Walker extends Tile {
  readonly isCar: boolean;
  readonly kind: number;
  readonly heading: Step;
}

interface Car {
  readonly kind: number;
  /** Tiles por segundo. */
  readonly speed: number;
  from: RoadTile;
  /** `null` enquanto espera a vez. */
  to: RoadTile | null;
  heading: Step;
  progress: number;
  /** Segundos parado. */
  waited: number;
  /** Sentido dentro de um trecho simples. */
  way: Sign;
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
const TILES_PER_RESIDENT = 4;
const TILES_PER_CAR = 7;
/** Segundos parado até aceitar voltar pela outra faixa e, sem jeito, até sair da rua. */
const PATIENCE = 1.5;
const MAX_WAIT = 6;
/** Quem vai e quem vem pela mesma calçada passam lado a lado. */
const INSETS = [0.8 / 16, 1.5 / 16] as const;

export interface Traffic {
  /** Avança `seconds` e ajusta a quantidade às ruas e à população. */
  step(roads: ReadonlySet<string>, population: number, seconds: number): void;
  /** Todos, de trás para frente. */
  walkers(): readonly Walker[];
}

/**
 * Moradores e carros que passeiam pela cidade. São só enfeite: não entram no save.
 *
 * Os moradores contornam os quarteirões pela calçada e nunca atravessam a rua. Cada carro
 * reserva o tile para onde vai, então dois carros nunca ocupam o mesmo lugar.
 */
export function createTraffic(kinds: number, random: () => number = Math.random): Traffic {
  let roads: ReadonlySet<string> = new Set();
  let roadKeys: readonly string[] = [];
  let network: RoadNetwork = new Map();
  let cars: Car[] = [];
  let residents: Resident[] = [];

  const pick = <T>(list: readonly T[]): T | undefined => list[Math.floor(random() * list.length)];

  const changeRoads = (next: ReadonlySet<string>): void => {
    roads = next;
    roadKeys = [...roads];
    network = buildRoadNetwork(roads);
    residents = residents.filter(({ path }) => hasSidewalk(roads, path.tile, path.side));
    // As faixas podem ter mudado de sentido: quem ficou fora do lugar sai da rua.
    const before = cars;
    cars = [];
    for (const car of before) {
      const from = network.get(car.from.key);
      const to = car.to && network.get(car.to.key);
      if (!from || to === undefined) continue;
      const wrongWay =
        to !== null &&
        !roadExits(network, from, car.heading, true).some((step) => isSameStep(step, car.heading));
      const moved = { ...car, from, to, way: 0 as Sign };
      if (wrongWay || isTaken(from, moved) || (to && isTaken(to, moved))) continue;
      moved.way = wayOf(moved);
      if (canEnterCorridor(moved, to ?? from, moved.way)) cars.push(moved);
    }
  };

  const isTaken = (tile: RoadTile, self: Car | null): boolean =>
    cars.some(
      (car) => car !== self && (car.from.key === tile.key || (car.to && car.to.key === tile.key)),
    );

  /** Sentido de quem vai de `from` para `to`, dentro do trecho simples em que ele está. */
  const wayOf = ({ from, to, way }: Pick<Car, 'from' | 'to' | 'way'>): Sign => {
    const corridor = to?.corridor ?? from.corridor;
    if (!corridor) return 0;
    const last = corridor.keys.length - 1;
    const start = corridor.keys.indexOf(from.key);
    const end = to ? corridor.keys.indexOf(to.key) : -1;
    if (!to || last === 0) return way;
    if (start < 0) return end === 0 ? 1 : -1;
    if (end < 0) return start === 0 ? -1 : 1;
    // Em um anel fechado, o último tile encosta no primeiro.
    const isWrap = Math.abs(end - start) > 1;
    return end > start !== isWrap ? 1 : -1;
  };

  const canEnterCorridor = (self: Car | null, target: RoadTile, way: Sign): boolean => {
    const { corridor } = target;
    if (!corridor) return true;
    return cars.every((car) => {
      if (car === self) return true;
      if (car.from.corridor !== corridor && car.to?.corridor !== corridor) return true;
      return !corridor.isExclusive && car.way === way;
    });
  };

  /** Tenta sair do lugar. Devolve `false` se não há para onde ir agora. */
  const depart = (car: Car): boolean => {
    const options = roadExits(network, car.from, car.heading, car.waited > PATIENCE).filter(
      (step) => {
        const { col, row } = neighbor(car.from.tile, step);
        const to = network.get(tileKey(col, row));
        if (!to || isTaken(to, car)) return false;
        return canEnterCorridor(car, to, wayOf({ from: car.from, to, way: car.way }));
      },
    );
    const step = pick(options);
    if (!step) return false;
    const { col, row } = neighbor(car.from.tile, step);
    car.to = network.get(tileKey(col, row)) ?? null;
    car.heading = step;
    car.way = wayOf(car);
    car.waited = 0;
    return true;
  };

  /** Ponto do tile por onde os carros passam. */
  const anchorOf = (road: RoadTile): Tile => ({
    col: road.tile.col + lanePosition(network, road, 'row'),
    row: road.tile.row + lanePosition(network, road, 'col'),
  });

  const addCar = (): void => {
    const from = network.get(pick(roadKeys) ?? '');
    if (!from || isTaken(from, null)) return;
    const heading = pick(
      STEPS.filter((step) => {
        const lane = from.lane[axisOf(step)];
        return lane === 0 || lane === signOf(step);
      }),
    );
    if (!heading) return;
    const speed = 1 + random() * 0.4;
    const kind = Math.floor(random() * kinds);
    const car: Car = { kind, speed, from, to: null, heading, progress: 0, waited: 0, way: 0 };
    if (depart(car) && canEnterCorridor(car, from, car.way)) cars.push(car);
  };

  const moveCar = (car: Car, seconds: number): void => {
    if (!car.to) {
      car.waited += seconds;
      depart(car);
      return;
    }
    const start = anchorOf(car.from);
    const end = anchorOf(car.to);
    car.progress += (car.speed * seconds) / Math.hypot(end.col - start.col, end.row - start.row);
    if (car.progress < 1) return;
    car.from = car.to;
    car.to = null;
    if (!car.from.corridor) car.way = 0;
    car.progress = depart(car) ? car.progress - 1 : 0;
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

  const adjust = (count: number, goal: number, add: () => void, remove: () => void): void => {
    if (count > goal) remove();
    else if (count < goal) add();
  };

  const placeCar = ({ kind, heading, from, to, progress }: Car): Walker => {
    const start = anchorOf(from);
    const end = to ? anchorOf(to) : start;
    const col = start.col + (end.col - start.col) * progress;
    const row = start.row + (end.row - start.row) * progress;
    return { isCar: true, kind, heading, col, row };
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
    step(nextRoads, population, seconds) {
      if (nextRoads !== roads) changeRoads(nextRoads);
      const residentGoal = Math.min(MAX_RESIDENTS, roads.size / TILES_PER_RESIDENT, population / 2);
      const carGoal = Math.min(MAX_CARS, roads.size / TILES_PER_CAR, population / 8);
      adjust(residents.length, Math.floor(residentGoal), addResident, () => residents.shift());
      adjust(cars.length, Math.floor(carGoal), addCar, () => cars.shift());
      for (const resident of residents) moveResident(resident, seconds);
      for (const car of cars) moveCar(car, seconds);
      cars = cars.filter((car) => car.waited < MAX_WAIT);
    },

    walkers() {
      const depth = ({ col, row }: Walker): number => gridToWorld(col, row).y;
      return [...cars.map(placeCar), ...residents.map(placeResident)].sort(
        (a, b) => depth(a) - depth(b),
      );
    },
  };
}
