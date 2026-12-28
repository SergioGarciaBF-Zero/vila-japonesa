import { CAR_KINDS, carImage, headingOf, RESIDENT_KINDS, residentImage } from '../art/critters';
import { toCanvas } from '../art/sprites';
import { streetActivity } from '../game/daytime';
import { STEPS, isSameStep, type RoadTiles } from '../game/roads';
import { createTraffic, type Walker } from '../game/traffic';
import { gridToWorld, type Tile } from '../iso/coords';

/** Morador ou carro pronto para desenhar. */
export interface WalkerSprite {
  readonly image: HTMLCanvasElement;
  /** Canto superior esquerdo, em pixels do mundo. */
  readonly x: number;
  readonly y: number;
  /** Tile em que está, para saber o que fica na frente dele. */
  readonly tile: Tile;
}

function lazy<T>(create: (key: number) => T): (key: number) => T {
  const cache = new Map<number, T>();
  return (key) => {
    const value = cache.get(key) ?? create(key);
    cache.set(key, value);
    return value;
  };
}

/** Ângulos em que um carro é desenhado, para o retorno girar sem saltos. */
const CAR_ANGLES = 16;

/** Moradores e carros da cidade, com as imagens deles. */
export function createWalkers(walkOnly: ReadonlySet<string>): {
  /** Avança `seconds`; `frame` escolhe o passo dos moradores e `hour`, o movimento nas ruas. */
  step(roads: RoadTiles, population: number, seconds: number, frame: number, hour: number): void;
  /** Todos, de trás para frente. A lista só muda depois de `step`. */
  readonly sprites: readonly WalkerSprite[];
} {
  // Um número que serve para os dois: cada desenho usa o resto da divisão.
  const traffic = createTraffic(CAR_KINDS * RESIDENT_KINDS, Math.random, walkOnly);
  const residents = lazy((key) =>
    toCanvas(
      residentImage(key >> 3, (key & 1) as 0 | 1, {
        isLeft: (key & 2) !== 0,
        isBack: (key & 4) !== 0,
      }),
    ),
  );
  const cars = lazy((key) => {
    const angle = key % CAR_ANGLES;
    // As quatro direções retas saem sem giro; as do meio do retorno, giradas a partir delas.
    const quarter = CAR_ANGLES / 4;
    const step = STEPS[Math.floor(angle / quarter)] ?? { col: 1, row: 0 };
    const yaw = ((angle % quarter) * 2 * Math.PI) / CAR_ANGLES;
    const image = carImage(Math.floor(key / CAR_ANGLES), step, yaw);
    return { canvas: toCanvas(image), originY: image.originY };
  });

  const spriteOf = (walker: Walker, frame: number): WalkerSprite => {
    const { isCar, kind, heading, col, row, yaw = 0 } = walker;
    const ground = gridToWorld(col, row);
    const x = Math.round(ground.x);
    const y = Math.round(ground.y);
    const tile = { col: Math.floor(col), row: Math.floor(row) };
    if (isCar) {
      const direction = STEPS.findIndex((step) => isSameStep(step, heading));
      // `STEPS` está na ordem do giro: cada direção vale um quarto de volta.
      const turns = direction / 4 + yaw / (2 * Math.PI);
      const angle = (Math.round(turns * CAR_ANGLES) + CAR_ANGLES) % CAR_ANGLES;
      const { canvas, originY } = cars((kind % CAR_KINDS) * CAR_ANGLES + angle);
      // O carro foi desenhado no centro de um tile: 8 pixels abaixo do vértice dele.
      return { image: canvas, x: x - canvas.width / 2, y: y - 8 - originY, tile };
    }
    const stride = Math.floor(frame / 2 + kind) % 2;
    const { isLeft, isBack } = headingOf(heading);
    const look = (isBack ? 4 : 0) + (isLeft ? 2 : 0) + stride;
    const image = residents((kind % RESIDENT_KINDS) * 8 + look);
    return { image, x: x - 3, y: y - image.height, tile };
  };

  let current: readonly WalkerSprite[] = [];
  return {
    step(roads, population, seconds, frame, hour) {
      traffic.step(roads, population, seconds, streetActivity(hour));
      current = traffic.walkers().map((walker) => spriteOf(walker, frame));
    },
    get sprites() {
      return current;
    },
  };
}
