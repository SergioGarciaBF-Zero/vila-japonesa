import { CART_KINDS, cartImage, headingOf, RESIDENT_KINDS, residentImage } from '../art/critters';
import { toCanvas } from '../art/sprites';
import type { City } from '../game/city';
import { gridToWorld, parseTileKey, tileKey, type Point, type Tile } from '../iso/coords';

interface Walker {
  readonly isCart: boolean;
  readonly kind: number;
  /** Tiles por segundo. */
  readonly speed: number;
  /** Posição dentro do tile, de 0 a 1. Muda aos poucos nas curvas. */
  lane: { col: number; row: number };
  from: Tile;
  to: Tile;
  progress: number;
}

const MAX_WALKERS = 60;
const TILES_PER_RESIDENT = 4;
const TILES_PER_CART = 9;

const DIRECTIONS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

function lazy<T>(create: (key: number) => T): (key: number) => T {
  const cache = new Map<number, T>();
  return (key) => {
    const value = cache.get(key) ?? create(key);
    cache.set(key, value);
    return value;
  };
}

const NEAR_LANE = 0.7;
const FAR_LANE = 0.42;
/** Quanto o carrinho muda de faixa por segundo. */
const LANE_CHANGE = 1.2;

/** Faixa da direita no sentido de `from` para `to`; o outro eixo continua como está. */
function cartLane(from: Tile, to: Tile, current: Walker['lane']): Walker['lane'] {
  if (to.col !== from.col) return { ...current, row: to.col > from.col ? NEAR_LANE : FAR_LANE };
  return { ...current, col: to.row > from.row ? FAR_LANE : NEAR_LANE };
}

function approach(value: number, goal: number, step: number): number {
  return value < goal ? Math.min(goal, value + step) : Math.max(goal, value - step);
}

/**
 * Moradores e carrinhos que passeiam pelas ruas. São só enfeite: não entram no save.
 *
 * Todos andam na metade da frente do tile. Assim nunca encobrem o que está atrás da rua, e
 * basta desenhá-los antes das construções para a frente ficar certa.
 */
export function createWalkers(): {
  /** Avança `seconds` e ajusta a quantidade às ruas e à população. */
  step(city: City, population: number, seconds: number): void;
  draw(drawImage: (image: HTMLCanvasElement, x: number, y: number) => void, frame: number): void;
} {
  let walkers: Walker[] = [];
  const residents = lazy((key) =>
    toCanvas(
      residentImage(key >> 3, (key & 1) as 0 | 1, {
        isLeft: (key & 2) !== 0,
        isBack: (key & 4) !== 0,
      }),
    ),
  );
  const carts = lazy((key) => {
    const image = cartImage(key >> 1, key & 1 ? 'b' : 'a');
    return { canvas: toCanvas(image), originY: image.originY };
  });

  const neighbors = (city: City, { col, row }: Tile): Tile[] =>
    DIRECTIONS.map(([dc, dr]) => ({ col: col + dc, row: row + dr })).filter((tile) =>
      city.roads.has(tileKey(tile.col, tile.row)),
    );

  const pick = <T>(list: readonly T[]): T | undefined =>
    list[Math.floor(Math.random() * list.length)];

  const spawn = (city: City, roads: readonly string[], isCart: boolean): Walker | null => {
    const key = pick(roads);
    if (key === undefined) return null;
    const from = parseTileKey(key);
    const to = pick(neighbors(city, from));
    if (!to) return null;
    return {
      isCart,
      kind: Math.floor(Math.random() * (isCart ? CART_KINDS : RESIDENT_KINDS)),
      speed: isCart ? 1.1 + Math.random() * 0.5 : 0.45 + Math.random() * 0.2,
      lane: isCart ? cartLane(from, to, { col: 0.55, row: 0.55 }) : { col: 0.85, row: 0.85 },
      from,
      to,
      progress: Math.random(),
    };
  };

  const advance = (city: City, walker: Walker, seconds: number): void => {
    walker.progress += walker.speed * seconds;
    if (walker.isCart) {
      const goal = cartLane(walker.from, walker.to, walker.lane);
      walker.lane = {
        col: approach(walker.lane.col, goal.col, LANE_CHANGE * seconds),
        row: approach(walker.lane.row, goal.row, LANE_CHANGE * seconds),
      };
    }
    if (walker.progress < 1) return;
    walker.progress -= 1;
    const { from, to } = walker;
    const options = neighbors(city, to);
    const ahead = options.filter(({ col, row }) => col !== from.col || row !== from.row);
    walker.from = to;
    // Só dá meia-volta no fim da rua.
    walker.to = pick(ahead) ?? from;
  };

  const isOnRoad = (city: City, { from, to }: Walker): boolean =>
    city.roads.has(tileKey(from.col, from.row)) && city.roads.has(tileKey(to.col, to.row));

  return {
    step(city, population, seconds) {
      walkers = walkers.filter((walker) => isOnRoad(city, walker));
      const size = city.roads.size;
      const residentGoal = Math.min(MAX_WALKERS, size / TILES_PER_RESIDENT, population / 2);
      const cartGoal = Math.min(MAX_WALKERS / 3, size / TILES_PER_CART, population / 10);
      for (const [isCart, goal] of [
        [false, Math.floor(residentGoal)],
        [true, Math.floor(cartGoal)],
      ] as const) {
        const count = walkers.filter((walker) => walker.isCart === isCart).length;
        if (count > goal) {
          const extra = walkers.findIndex((walker) => walker.isCart === isCart);
          walkers.splice(extra, 1);
        } else if (count < goal) {
          const walker = spawn(city, [...city.roads], isCart);
          if (walker) walkers.push(walker);
        }
      }
      for (const walker of walkers) advance(city, walker, seconds);
    },

    draw(drawImage, frame) {
      const placed = walkers.map((walker): { walker: Walker; ground: Point } => {
        const { from, to, progress, lane } = walker;
        const col = from.col + (to.col - from.col) * progress + lane.col;
        const row = from.row + (to.row - from.row) * progress + lane.row;
        return { walker, ground: gridToWorld(col, row) };
      });
      placed.sort((a, b) => a.ground.y - b.ground.y);
      for (const { walker, ground } of placed) {
        const x = Math.round(ground.x);
        const y = Math.round(ground.y);
        if (walker.isCart) {
          const isAlongB = walker.from.row !== walker.to.row;
          const { canvas, originY } = carts(walker.kind * 2 + (isAlongB ? 1 : 0));
          // O carrinho foi desenhado no centro de um tile: 8 pixels abaixo do vértice dele.
          drawImage(canvas, x - canvas.width / 2, y - 8 - originY);
        } else {
          const stride = Math.floor(frame / 2 + walker.kind) % 2;
          const { isLeft, isBack } = headingOf(walker.from, walker.to);
          const image = residents(walker.kind * 8 + (isBack ? 4 : 0) + (isLeft ? 2 : 0) + stride);
          drawImage(image, x - 3, y - image.height);
        }
      }
    },
  };
}
