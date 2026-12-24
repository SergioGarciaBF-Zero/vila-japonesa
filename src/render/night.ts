import { areLampsLit, areWindowsLit } from '../art/daylight';
import { PALETTE } from '../art/palette';
import type { BuildingSprite } from '../art/sprites';
import { gridToWorld, tileKey, type Point } from '../iso/coords';
import type { SceneBuilding } from './world';

/** Lado de cada pedaço da camada de luzes, em pixels do mundo. */
const CELL = 256;
/** Alcance do clarão de um poste, em pixels do mundo. */
const HALO = 26;
/** Quantas vezes por hora da cidade as luzes são conferidas: umas três por segundo. */
const CHECKS_PER_HOUR = 100;

interface Cell {
  readonly items: readonly Item[];
  readonly signature: string;
  /** Falta desenhar enquanto `undefined`; `null` se nada brilha aqui. */
  image: HTMLCanvasElement | null | undefined;
}

interface Item {
  readonly sprite: BuildingSprite;
  readonly position: Point;
  readonly isLit: boolean;
  /** Centro do clarão no chão; só os postes têm. */
  readonly halo: Point | null;
  readonly signature: string;
}

export interface NightLights {
  /**
   * Desenha janelas e postes acesos por cima da cidade já escurecida. Quem está na frente
   * esconde as luzes de trás.
   */
  draw(
    drawImage: (image: HTMLCanvasElement, worldX: number, worldY: number) => void,
    buildings: readonly SceneBuilding[],
    hour: number,
    visible: { readonly min: Point; readonly max: Point },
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

  const isLit = (building: SceneBuilding, hour: number): boolean => {
    if (building.status === 'building') return false;
    return isLamp(building.defId) ? areLampsLit(hour) : areWindowsLit(hour, building.id);
  };

  const update = (buildings: readonly SceneBuilding[], hour: number): void => {
    // Conferir as luzes a cada quadro seria trabalho à toa: elas mudam poucas vezes por segundo.
    const moment = Math.floor(hour * CHECKS_PER_HOUR);
    if (buildings === lastBuildings && moment === lastMoment) return;
    lastMoment = moment;
    const isLitNow = buildings.map((building) => isLit(building, hour));
    const signatures = buildings.map(
      (building, i) => `${numberOf(spriteOf(building))}${isLitNow[i] ? '+' : '-'}`,
    );
    const states = signatures.join('');
    if (buildings === lastBuildings && states === lastStates) return;
    lastBuildings = buildings;
    lastStates = states;
    const items = buildings.map((building, i): Item => {
      const { area, defId } = building;
      const sprite = spriteOf(building);
      const position = positionOf(sprite, building);
      const lit = isLitNow[i] ?? false;
      return {
        sprite,
        position,
        isLit: lit,
        halo:
          lit && isLamp(defId) && sprite.lights
            ? gridToWorld(area.col + area.cols / 2, area.row + area.rows / 2)
            : null,
        signature: `${position.x},${position.y}:${signatures[i] ?? ''}`,
      };
    });
    const itemsByCell = new Map<string, Item[]>();
    for (const item of items) {
      const { position, sprite } = item;
      const margin = item.halo ? HALO : 0;
      const lastCol = Math.floor((position.x + sprite.width + margin) / CELL);
      const lastRow = Math.floor((position.y + sprite.height + margin) / CELL);
      for (let row = Math.floor((position.y - margin) / CELL); row <= lastRow; row++) {
        for (let col = Math.floor((position.x - margin) / CELL); col <= lastCol; col++) {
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
          old?.signature === signature ? old : { items: list, signature, image: undefined },
        ];
      }),
    );
  };

  const paintCell = (list: readonly Item[], col: number, row: number): HTMLCanvasElement | null => {
    if (!list.some(({ isLit, sprite }) => isLit && sprite.lights)) return null;
    const image = document.createElement('canvas');
    image.width = CELL;
    image.height = CELL;
    const context = image.getContext('2d');
    if (!context) throw new Error('Não foi possível criar as luzes.');
    for (const { sprite, position, isLit, halo } of list) {
      const x = position.x - col * CELL;
      const y = position.y - row * CELL;
      if (halo) {
        // Dois degraus, sem degradê suave, como o resto da arte.
        context.fillStyle = PALETTE.yellowLight;
        context.globalAlpha = 0.14;
        for (const reach of [HALO, HALO * 0.6]) {
          for (let dy = -Math.floor(reach / 2); dy < reach / 2; dy++) {
            const half = Math.round(Math.sqrt(Math.max(0, reach ** 2 / 4 - (dy + 0.5) ** 2)) * 2);
            context.fillRect(halo.x - col * CELL - half, halo.y - row * CELL + dy, half * 2, 1);
          }
        }
        context.globalAlpha = 1;
      }
      context.globalCompositeOperation = 'destination-out';
      context.drawImage(sprite.image, x, y);
      context.globalCompositeOperation = 'source-over';
      if (isLit && sprite.lights) context.drawImage(sprite.lights, x, y);
    }
    return image;
  };

  return {
    draw(drawImage, buildings, hour, { min, max }) {
      update(buildings, hour);
      for (let row = Math.floor(min.y / CELL); row * CELL < max.y; row++) {
        for (let col = Math.floor(min.x / CELL); col * CELL < max.x; col++) {
          const key = tileKey(col, row);
          const cell = cells.get(key);
          if (!cell) continue;
          if (cell.image === undefined) cell.image = paintCell(cell.items, col, row);
          if (cell.image) drawImage(cell.image, col * CELL, row * CELL);
        }
      }
    },
  };
}
