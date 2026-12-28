import { areLampsLit, areWindowsLit, type Tint } from '../art/daylight';
import type { BuildingSprite } from '../art/sprites';
import { tileKey, type Point } from '../iso/coords';
import { BLOOM, SPILL_PAD, bloomOf, spillOf } from './light-art';
import type { SceneBuilding } from './world';

/** Lado de cada pedaço da camada de luzes, em pixels do mundo. */
const CELL = 256;
/** Quantas vezes por hora da cidade as luzes são conferidas: umas três por segundo. */
const CHECKS_PER_HOUR = 100;

interface Cell {
  readonly items: readonly Item[];
  readonly signature: string;
  /** Falta desenhar enquanto `undefined`; `null` se nada brilha aqui. */
  image: HTMLCanvasElement | null | undefined;
  /** A luz que cai no chão e nos vizinhos. */
  spill: HTMLCanvasElement | null;
  /** Quadro em que as luzes foram desenhadas, se alguma se mexe; senão, `null`. */
  tick: number | null;
}

interface Item {
  readonly sprite: BuildingSprite;
  readonly position: Point;
  /** O que está aceso: tudo, só os letreiros ou nada. */
  readonly lit: Lit;
  readonly id: number;
  readonly isPost: boolean;
  /** Soma dos lados da área, em tiles. */
  readonly size: number;
  readonly signature: string;
}

type Lit = 'all' | 'signs' | 'off';

/** As luzes de um item no quadro pedido, o mesmo que o mapa mostra. */
function lightsOf({ sprite, lit, id }: Item, tick: number): HTMLCanvasElement | null {
  if (lit === 'off') return null;
  return sprite.lightsAt((tick + id) % sprite.frames.length, lit === 'signs');
}

export interface NightLights {
  /**
   * Aplica a luz do dia ao mapa já desenhado, clareada em volta do que está aceso, e desenha
   * por cima janelas e lâmpadas. Quem está na frente esconde as de trás.
   */
  draw(
    context: CanvasRenderingContext2D,
    drawImage: (image: HTMLCanvasElement, worldX: number, worldY: number) => void,
    buildings: readonly SceneBuilding[],
    hour: number,
    visible: { readonly min: Point; readonly max: Point },
    tint: Tint,
    /** Menor que 1 quando as construções estão meio transparentes. */
    strength: number,
    frame: number,
  ): void;
}

export function createNightLights(
  spriteOf: (building: SceneBuilding) => BuildingSprite,
  positionOf: (sprite: BuildingSprite, building: SceneBuilding) => Point,
  isLamp: (defId: string) => boolean,
): NightLights {
  // As luzes mudam pouco, então ficam prontas em pedaços; só os que mudam são refeitos.
  let lastBuildings: readonly SceneBuilding[] | null = null;
  let lastStates = '';
  let lastMoment = NaN;
  let cells = new Map<string, Cell>();
  /** Um número por imagem: um PNG que acaba de carregar também refaz as luzes. */
  const spriteNumbers = new WeakMap<BuildingSprite, number>();
  let spriteCount = 0;

  const numberOf = (sprite: BuildingSprite): number => {
    const number = spriteNumbers.get(sprite) ?? ++spriteCount;
    spriteNumbers.set(sprite, number);
    return number;
  };

  const litOf = (building: SceneBuilding, hour: number): Lit => {
    if (building.status === 'building') return 'off';
    if (!isLamp(building.defId) && areWindowsLit(hour, building.id)) return 'all';
    if (!areLampsLit(hour)) return 'off';
    // Postes ficam acesos até o amanhecer, e os letreiros das construções também.
    return isLamp(building.defId) ? 'all' : 'signs';
  };

  const update = (buildings: readonly SceneBuilding[], hour: number): void => {
    // Conferir as luzes a cada quadro seria trabalho à toa: elas mudam poucas vezes por segundo.
    const moment = Math.floor(hour * CHECKS_PER_HOUR);
    if (buildings === lastBuildings && moment === lastMoment) return;
    lastMoment = moment;
    const litNow = buildings.map((building) => litOf(building, hour));
    const signatures = buildings.map(
      (building, i) => `${numberOf(spriteOf(building))}${litNow[i] ?? ''}`,
    );
    const states = signatures.join('');
    if (buildings === lastBuildings && states === lastStates) return;
    lastBuildings = buildings;
    lastStates = states;
    const items = buildings.map((building, i): Item => {
      const { area, defId } = building;
      const sprite = spriteOf(building);
      const position = positionOf(sprite, building);
      return {
        sprite,
        position,
        lit: litNow[i] ?? 'off',
        id: building.id,
        isPost: isLamp(defId),
        size: area.cols + area.rows,
        signature: `${position.x},${position.y}:${signatures[i] ?? ''}`,
      };
    });
    const itemsByCell = new Map<string, Item[]>();
    for (const item of items) {
      const { position, sprite } = item;
      const lastCol = Math.floor((position.x + sprite.width + SPILL_PAD) / CELL);
      const lastRow = Math.floor((position.y + sprite.height + SPILL_PAD) / CELL);
      for (let row = Math.floor((position.y - SPILL_PAD) / CELL); row <= lastRow; row++) {
        for (let col = Math.floor((position.x - SPILL_PAD) / CELL); col <= lastCol; col++) {
          const key = tileKey(col, row);
          const list = itemsByCell.get(key);
          if (list) list.push(item);
          else itemsByCell.set(key, [item]);
        }
      }
    }
    const before = cells;
    cells = new Map(
      [...itemsByCell].map(([key, list]) => {
        const signature = list.map((item) => item.signature).join();
        const old = before.get(key);
        return [
          key,
          old?.signature === signature
            ? old
            : { items: list, signature, image: undefined, spill: null, tick: null },
        ];
      }),
    );
  };

  const createCell = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const image = document.createElement('canvas');
    image.width = CELL;
    image.height = CELL;
    const context = image.getContext('2d');
    if (!context) throw new Error('Não foi possível criar as luzes.');
    return [image, context];
  };

  const paintLights = (
    list: readonly Item[],
    col: number,
    row: number,
    tick: number,
    [image, context] = createCell(),
  ) => {
    context.clearRect(0, 0, CELL, CELL);
    for (const item of list) {
      const { sprite, position } = item;
      const x = position.x - col * CELL;
      const y = position.y - row * CELL;
      context.globalCompositeOperation = 'destination-out';
      context.drawImage(sprite.image, x, y);
      context.globalCompositeOperation = 'source-over';
      const lights = lightsOf(item, tick);
      if (lights) {
        const top = y + sprite.height - lights.height;
        context.drawImage(lights, x, top);
        context.drawImage(bloomOf(lights), x - BLOOM, top - BLOOM);
      }
    }
    return image;
  };

  // Os clarões se misturam: onde dois se cruzam, clareia mais, sem borda nem estouro.
  const paintSpill = (list: readonly Item[], col: number, row: number) => {
    const [image, context] = createCell();
    context.globalCompositeOperation = 'screen';
    for (const item of list) {
      const { sprite, position, isPost, size } = item;
      const lights = lightsOf(item, 0);
      if (!lights) continue;
      context.drawImage(
        spillOf(sprite, lights, isPost, size),
        position.x - SPILL_PAD - col * CELL,
        position.y - SPILL_PAD - row * CELL,
      );
    }
    return image;
  };

  /** Mapa de luz do que está na tela, um ponto por pixel do mundo. */
  const lightMap = document.createElement('canvas');

  return {
    draw(context, drawImage, buildings, hour, { min, max }, tint, strength, frame) {
      update(buildings, hour);
      // O mesmo passo da animação das construções no mapa.
      const tick = Math.floor(frame / 3);
      const left = Math.floor(min.x);
      const top = Math.floor(min.y);
      const width = Math.ceil(max.x) - left + 1;
      const height = Math.ceil(max.y) - top + 1;
      if (lightMap.width !== width || lightMap.height !== height) {
        lightMap.width = width;
        lightMap.height = height;
      }
      const light = lightMap.getContext('2d');
      if (!light) throw new Error('Não foi possível criar as luzes.');
      light.globalCompositeOperation = 'source-over';
      light.globalAlpha = 1;
      light.fillStyle = `rgb(${tint.join(' ')})`;
      light.fillRect(0, 0, width, height);
      light.globalCompositeOperation = 'screen';
      light.globalAlpha = strength;

      const images: [HTMLCanvasElement, number, number][] = [];
      for (let row = Math.floor(min.y / CELL); row * CELL < max.y; row++) {
        for (let col = Math.floor(min.x / CELL); col * CELL < max.x; col++) {
          const cell = cells.get(tileKey(col, row));
          if (!cell) continue;
          if (cell.image === undefined) {
            const hasLight = cell.items.some((item) => lightsOf(item, 0));
            const moves = cell.items.some(
              ({ lit, sprite }) => lit !== 'off' && sprite.frames.length > 1,
            );
            cell.image = hasLight ? paintLights(cell.items, col, row, tick) : null;
            cell.spill = hasLight ? paintSpill(cell.items, col, row) : null;
            cell.tick = moves ? tick : null;
          } else if (cell.image && cell.tick !== null && cell.tick !== tick) {
            const context = cell.image.getContext('2d');
            if (context) paintLights(cell.items, col, row, tick, [cell.image, context]);
            cell.tick = tick;
          }
          // Os outros quadros ficam prontos depois do primeiro: conferir até eles chegarem.
          if (cell.image && cell.tick === null) {
            const moves = cell.items.some(
              ({ lit, sprite }) => lit !== 'off' && sprite.frames.length > 1,
            );
            if (moves) cell.tick = -1;
          }
          if (cell.spill) light.drawImage(cell.spill, col * CELL - left, row * CELL - top);
          if (cell.image) images.push([cell.image, col * CELL, row * CELL]);
        }
      }

      context.globalCompositeOperation = 'multiply';
      drawImage(lightMap, left, top);
      context.globalCompositeOperation = 'source-over';
      context.globalAlpha = strength;
      for (const [image, x, y] of images) drawImage(image, x, y);
      context.globalAlpha = 1;
    },
  };
}
