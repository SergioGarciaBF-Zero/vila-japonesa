import type { PixelImage } from '../art/raster';
import { tintAt } from '../art/daylight';
import { ICONS, MOVE_ARROW } from '../art/icons';
import { PALETTE, type ColorName } from '../art/palette';
import { outlineOf, toCanvas, type BuildingSprite, type SpriteStore } from '../art/sprites';
import type { Look } from '../art/looks';
import { OUTLINE_MARGIN } from '../art/outline';
import { checkerTile, outlineTile, paintTile, plotDiamond } from '../art/terrain';
import { CHUNK_SIZE } from '../core/config';
import { isLand, type City } from '../game/city';
import type { BuildingStatus } from '../game/production';
import { visibleWorld, worldOrigin, type Camera, type ViewSize } from '../iso/camera';
import {
  tileKey,
  parseTileKey,
  gridToWorld,
  TILE_HEIGHT,
  TILE_WIDTH,
  type Area,
  type Point,
  type Tile,
} from '../iso/coords';
import { floatingIds, type RoadTypes } from '../game/road-types';
import type { Terrains } from '../game/terrains';
import { puff } from './effects';
import { isBehind, slotFor } from '../iso/sorting';
import { areaDistance } from '../game/bonus';
import { chestFrames } from '../art/chest';
import { fireworkSparks } from '../art/fireworks';
import { createGroundLayer, shoreOffset } from './ground';
import { createNightLights } from './night';
import type { WalkerSprite } from './walkers';
import { createWilds, depthOf } from './wilds';

export interface SceneBuilding {
  /** Vegetação da água: boia, sem deck por baixo. */
  readonly isFloating?: boolean;
  readonly id: number;
  readonly defId: string;
  readonly area: Area;
  readonly hasRoad: boolean;
  readonly look: Look;
  /** Muda com o tempo; atualizado sem reordenar a lista. */
  status: BuildingStatus;
  /** Andamento da obra, de 0 a 1. */
  buildProgress: number;
}

type DrawImage = (image: HTMLCanvasElement, worldX: number, worldY: number) => void;

/** Camada extra que sabe se desenhar no mundo. */
export type Layer = (drawImage: DrawImage) => void;

export interface WorldScene {
  readonly camera: Camera;
  readonly view: ViewSize;
  readonly city: City;
  /** Já em ordem de desenho, de trás para frente. */
  readonly buildings: readonly SceneBuilding[];
  readonly hoverTile: Tile | null;
  /** Construção debaixo do mouse: ela ganha um contorno, como a selecionada. */
  readonly hoverId: number | null;
  readonly selectedId: number | null;
  /** Decorações que precisam aparecer: o que estiver na frente delas fica meio transparente. */
  readonly revealIds: readonly number[];
  readonly preview: {
    /** Sem o quadriculado da prévia, e com contorno. */
    readonly isSolid: boolean;
    readonly defId: string;
    readonly look: Look;
    readonly area: Area;
    readonly isValid: boolean;
    /** Alcance do bônus da decoração, em tiles; `null` se não dá bônus. */
    readonly radius: number | null;
  } | null;
  /**
   * Com algo para pôr na mão (construção ou caminho), diz se o chão do tile serve para ele: os
   * tiles livres ganham a malha. A vegetação e alguns caminhos pedem um chão próprio. `null`
   * esconde a malha.
   */
  readonly fitsTile: ((tile: Tile) => boolean) | null;
  /** Tile com um baú para abrir. */
  readonly chest: Tile | null;
  /** Blocos de terra à venda, visíveis só durante a escolha. */
  readonly landOptions: readonly Tile[];
  readonly selectedChunk: Tile | null;
  /** Quadro da animação ambiente; parado, nada se mexe. */
  readonly frame: number;
  /** Moradores e carros, de trás para frente. */
  readonly walkers: readonly WalkerSprite[];
  /** Construções apagadas, para ver as ruas. */
  readonly isRoadView: boolean;
  /** Uma construção está na mão: as outras ficam meio transparentes. */
  readonly isMoving: boolean;
  /** Hora na cidade, de 0 a 24: dá a cor da luz. */
  readonly hour: number;
  /** Efeitos por cima de tudo. */
  readonly effects: Layer;
}

export interface WorldRenderer {
  draw(context: CanvasRenderingContext2D, scene: WorldScene): void;
  /** Construção cujo desenho cobre o ponto do mundo; a da frente tem prioridade. */
  pickBuilding(buildings: readonly SceneBuilding[], world: Point): number | null;
  /** Construção cujo balão de coleta está a até `margin` pixels lógicos do ponto. */
  pickBubble(buildings: readonly SceneBuilding[], world: Point, margin: number): number | null;
  /** Ponto do mundo no alto do desenho de uma construção. */
  topOf(building: SceneBuilding): Point;
  isOverChest(chest: Tile, world: Point, margin: number): boolean;
  /** Diz se o ponto do mundo cai sobre o desenho de uma construção na área dada. */
  isOverBuilding(defId: string, look: Look, area: Area, world: Point): boolean;
}

/** Espelha uma imagem na horizontal, na vertical ou nas duas. */
function flipImage({ width, height, data }: PixelImage, isMirrored: boolean, isUp: boolean) {
  const flipped = data.map((_, i) => {
    const x = i % width;
    const y = Math.floor(i / width);
    const from = (isUp ? height - 1 - y : y) * width + (isMirrored ? width - 1 - x : x);
    return data[from] ?? 0;
  });
  return { width, height, data: flipped };
}

const reds = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
/** O mesmo desenho coberto de vermelho, sem sair da silhueta. */
function reddened(image: HTMLCanvasElement): HTMLCanvasElement {
  const known = reds.get(image);
  if (known) return known;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Não foi possível pintar a prévia.');
  context.drawImage(image, 0, 0);
  context.globalCompositeOperation = 'source-atop';
  context.globalAlpha = 0.65;
  context.fillStyle = PALETTE.red;
  context.fillRect(0, 0, image.width, image.height);
  reds.set(image, canvas);
  return canvas;
}

/** Canto superior esquerdo do sprite, em pixels do mundo. */
function spritePosition(sprite: BuildingSprite, area: Area): Point {
  const bottom = gridToWorld(area.col + area.cols, area.row + area.rows);
  return { x: bottom.x - sprite.anchorX, y: bottom.y - sprite.height };
}

/** Fumaça que sobe em pequenas nuvens. `frame` parado em 0 desenha uma só. */
function drawSmoke(
  drawImage: DrawImage,
  x: number,
  y: number,
  frame: number,
  color: ColorName = 'mist',
): void {
  const cycle = 24;
  for (const offset of [0, cycle / 2]) {
    const age = (frame + offset) % cycle;
    const size = Math.floor((age / cycle) * 4);
    const image = puff(size, color);
    const sway = Math.round(Math.sin(age / 4) * 1.5);
    drawImage(image, x - (image.width >> 1) + sway, y - Math.floor(age / 2) - image.height);
  }
}

/** Folga acima da construção mais alta: serve só para saber se ela pode estar na tela. */
const MAX_SPRITE_HEIGHT = 200;

/** Opacidade das construções na visão das ruas. */
const FADED = 0.45;
/** Opacidade do que está na frente de uma decoração escolhida. */
const SEE_THROUGH = 0.3;
/** Passo das animações de fundo, o mesmo do relógio em `main.ts`. */
const FRAMES_PER_SECOND = 10;

export function createWorldRenderer(
  sprites: SpriteStore,
  /** Construções que ficam acesas a noite toda. */
  isLamp: (defId: string) => boolean,
  roadTypes: RoadTypes,
  terrains: Terrains,
  /** Pede outro quadro, para terminar o que ainda está sendo desenhado. */
  onPending: () => void,
): WorldRenderer {
  const ground = createGroundLayer(roadTypes, terrains);
  const wilds = createWilds(terrains, floatingIds(roadTypes));
  const hoverSprite = toCanvas(outlineTile('white'));
  const validTile = toCanvas(checkerTile('greenDark'));
  const invalidTile = toCanvas(checkerTile('red'));
  const noRoadIcon = toCanvas(ICONS.noRoad);
  const noPeopleIcon = toCanvas(ICONS.noPeople);
  const bubble = toCanvas(ICONS.cashBubble);
  const chestImages = chestFrames().map(toCanvas);
  const reachTile = toCanvas(paintTile(() => 'skyLight'));
  const reachEdge = toCanvas(outlineTile('white'));
  /** Na ordem dos lados: baixo à direita, baixo à esquerda, alto à direita e alto à esquerda. */
  const arrowImages = (
    [
      [false, false],
      [true, false],
      [false, true],
      [true, true],
    ] as const
  ).map(([isMirrored, isUp]) => toCanvas(flipImage(MOVE_ARROW, isMirrored, isUp)));
  const chestSize = chestImages[0] ?? document.createElement('canvas');
  const plusIcon = toCanvas(ICONS.plus);
  // Imagens grandes e pouco usadas: criadas só na primeira compra de terreno.
  let landImages: { option: HTMLCanvasElement; selected: HTMLCanvasElement } | null = null;

  /** Trecho do mundo na tela no último quadro. */
  let shown: { min: Point; max: Point } = { min: { x: 0, y: 0 }, max: { x: 0, y: 0 } };
  const isInView = ({ col, row, cols, rows }: Area): boolean => {
    const { x, y } = gridToWorld(col + cols, row + rows);
    return (
      x + (rows * TILE_WIDTH) / 2 > shown.min.x &&
      x - (cols * TILE_WIDTH) / 2 < shown.max.x &&
      y > shown.min.y &&
      y - MAX_SPRITE_HEIGHT < shown.max.y
    );
  };

  const spriteOf = ({ defId, area, status, look }: SceneBuilding): BuildingSprite =>
    status === 'building'
      ? sprites.construction(area.cols, area.rows)
      : sprites.forMap(defId, look, isInView(area));

  /**
   * Quem é desenhado entre as construções: em cada posição da lista delas, o que fica logo atrás
   * daquela construção; -1 é depois de todas.
   */
  type Between = ReadonlyMap<number, readonly WalkerSprite[]>;
  let passersBy: Between = new Map();
  /** O mesmo, só com árvores, pedras e plantas, que quase nunca mudam. */
  let wildsBetween: Between = new Map();
  let lastWilds: readonly WalkerSprite[] | null = null;
  /** Construções na frente de quem precisou ser desenhado depois delas. */
  const covering = new WeakMap<WalkerSprite, readonly number[]>();
  const placeBetween = (
    sprites: readonly WalkerSprite[],
    buildings: readonly SceneBuilding[],
  ): Map<number, WalkerSprite[]> => {
    const areas = buildings.map(({ area }) => area);
    const result = new Map<number, WalkerSprite[]>();
    for (const sprite of sprites) {
      const slot = slotFor(areas, sprite.tile);
      // A chave -1 é a de quem vai por cima de todas.
      const next = slot.before < areas.length ? slot.before : -1;
      covering.set(sprite, slot.covering);
      const list = result.get(next);
      if (list) list.push(sprite);
      else result.set(next, [sprite]);
    }
    return result;
  };
  let lastWalkers: readonly WalkerSprite[] | null = null;
  let lastBuildings: readonly SceneBuilding[] | null = null;

  /** Construções da visão das ruas, em um pixel por pixel do mundo. */
  let fadedLayer: HTMLCanvasElement | null = null;
  /**
   * Todas as construções juntas em uma imagem: apagar uma por uma deixaria as sobrepostas mais
   * fortes, escondendo a rua.
   */
  const paintFaded = (
    buildings: readonly SceneBuilding[],
    left: number,
    top: number,
    width: number,
    height: number,
  ): HTMLCanvasElement => {
    fadedLayer ??= document.createElement('canvas');
    // Mudar o tamanho também limpa a imagem.
    fadedLayer.width = width;
    fadedLayer.height = height;
    const context = fadedLayer.getContext('2d');
    if (!context) throw new Error('Não foi possível criar a visão das ruas.');
    for (const building of buildings) {
      const sprite = spriteOf(building);
      const position = spritePosition(sprite, building.area);
      const x = position.x - left;
      const y = position.y - top;
      if (x < width && y < height && x + sprite.width > 0 && y + sprite.height > 0) {
        context.drawImage(sprite.image, x, y);
      }
    }
    return fadedLayer;
  };

  const nightLights = createNightLights(
    spriteOf,
    (sprite, { area }) => spritePosition(sprite, area),
    isLamp,
  );

  const chestPosition = ({ col, row }: Tile): Point => {
    // A base da imagem é o vértice da frente do tile.
    const front = gridToWorld(col + 1, row + 1);
    return { x: front.x - chestSize.width / 2, y: front.y - chestSize.height };
  };

  const bubblePosition = (building: SceneBuilding): Point => {
    const { area } = building;
    const center = gridToWorld(area.col + area.cols / 2, area.row + area.rows / 2);
    const top = spritePosition(spriteOf(building), area).y;
    return { x: center.x - Math.ceil(bubble.width / 2), y: top - bubble.height + 4 };
  };

  const isOverSprite = (sprite: BuildingSprite, area: Area, world: Point): boolean => {
    const { x, y } = spritePosition(sprite, area);
    return sprite.isOpaque(Math.floor(world.x - x), Math.floor(world.y - y));
  };

  const pickBuilding = (buildings: readonly SceneBuilding[], world: Point): number | null => {
    for (let i = buildings.length - 1; i >= 0; i--) {
      const building = buildings[i];
      if (building && isOverSprite(spriteOf(building), building.area, world)) return building.id;
    }
    return null;
  };

  return {
    pickBuilding,
    isOverBuilding: (defId, look, area, world) =>
      isOverSprite(sprites.get(defId, look), area, world),

    topOf(building) {
      const { x, y } = bubblePosition(building);
      return { x: x + (bubble.width >> 1), y };
    },

    isOverChest(chest, world, margin) {
      const { x, y } = chestPosition(chest);
      return (
        world.x >= x - margin &&
        world.y >= y - margin &&
        world.x < x + chestSize.width + margin &&
        world.y < y + chestSize.height + margin
      );
    },

    pickBubble(buildings, world, margin) {
      for (let i = buildings.length - 1; i >= 0; i--) {
        const building = buildings[i];
        if (building?.status !== 'ready') continue;
        const { x, y } = bubblePosition(building);
        const isInside =
          world.x >= x - margin &&
          world.y >= y - margin &&
          world.x < x + bubble.width + margin &&
          world.y < y + bubble.height + margin;
        if (isInside) return building.id;
      }
      return null;
    },

    draw(context, scene) {
      const { camera, view, city, buildings, hoverTile, hoverId, selectedId, preview } = scene;
      const { zoom } = camera;
      const origin = worldOrigin(camera, view);
      shown = visibleWorld(camera, view);
      sprites.beginFrame();

      const drawImage: DrawImage = (image, worldX, worldY) => {
        const x = origin.x + worldX * zoom;
        const y = origin.y + worldY * zoom;
        const width = image.width * zoom;
        const height = image.height * zoom;
        if (x >= view.width || y >= view.height || x + width <= 0 || y + height <= 0) return;
        context.drawImage(image, x, y, width, height);
      };
      const drawTile = (image: HTMLCanvasElement, col: number, row: number): void => {
        const top = gridToWorld(col, row);
        drawImage(image, top.x - TILE_WIDTH / 2, top.y);
      };

      const fillWorld = (x: number, y: number, width: number, height: number): void => {
        context.fillRect(origin.x + x * zoom, origin.y + y * zoom, width * zoom, height * zoom);
      };
      /** Os tiles que o bônus alcança, com contorno nos mais distantes. */
      const drawReach = (land: City, area: Area, radius: number): void => {
        for (let row = area.row - radius; row < area.row + area.rows + radius; row++) {
          for (let col = area.col - radius; col < area.col + area.cols + radius; col++) {
            const distance = areaDistance(area, { col, row, cols: 1, rows: 1 });
            if (distance === 0 || !isLand(land, { col, row })) continue;
            context.globalAlpha = 0.35;
            drawTile(reachTile, col, row);
            if (distance === radius) {
              context.globalAlpha = 0.9;
              drawTile(reachEdge, col, row);
            }
          }
        }
        context.globalAlpha = 1;
      };
      /** Malha dos tiles livres, onde dá para pôr o que está na mão. */
      const drawFreeTiles = (
        land: City,
        placed: readonly SceneBuilding[],
        isChunkInView: (position: Point) => boolean,
        fitsTile: (tile: Tile) => boolean,
      ): void => {
        const taken = new Set(land.roads.keys());
        for (const { area } of placed) {
          for (let row = area.row; row < area.row + area.rows; row++) {
            for (let col = area.col; col < area.col + area.cols; col++) {
              taken.add(tileKey(col, row));
            }
          }
        }
        context.globalAlpha = 0.55;
        for (const key of land.chunks.keys()) {
          const chunk = parseTileKey(key);
          const first = { col: chunk.col * CHUNK_SIZE, row: chunk.row * CHUNK_SIZE };
          const top = gridToWorld(first.col, first.row);
          if (!isChunkInView({ x: top.x - (CHUNK_SIZE * TILE_WIDTH) / 2, y: top.y })) continue;
          for (let row = first.row; row < first.row + CHUNK_SIZE; row++) {
            for (let col = first.col; col < first.col + CHUNK_SIZE; col++) {
              if (taken.has(tileKey(col, row)) || !fitsTile({ col, row })) continue;
              drawTile(hoverSprite, col, row);
            }
          }
        }
        context.globalAlpha = 1;
      };
      /** Quatro setas que vão e voltam, uma de cada lado do que está sendo movido. */
      const drawArrows = ({ col, row, cols, rows }: Area): void => {
        const gap = 0.8 + ([0, 1, 2, 1][Math.floor(scene.frame / 2) % 4] ?? 0) * 0.18;
        const spots = [
          [col + cols + gap, row + rows / 2],
          [col + cols / 2, row + rows + gap],
          [col + cols / 2, row - gap],
          [col - gap, row + rows / 2],
        ] as const;
        spots.forEach(([atCol, atRow], i) => {
          const image = arrowImages[i];
          if (!image) return;
          const { x, y } = gridToWorld(atCol, atRow);
          drawImage(image, x - (image.width >> 1), y - (image.height >> 1));
        });
      };
      const drawProgress = (centerX: number, y: number, progress: number): void => {
        context.fillStyle = PALETTE.ink;
        fillWorld(centerX - 12, y - 3, 24, 6);
        context.fillStyle = PALETTE.slate;
        fillWorld(centerX - 11, y - 2, 22, 4);
        context.fillStyle = PALETTE.yellow;
        fillWorld(centerX - 11, y - 2, Math.round(22 * progress), 4);
      };

      // Redimensionar o canvas restaura o padrão, então isto é definido a cada quadro.
      context.imageSmoothingEnabled = false;
      context.fillStyle = PALETTE.teal;
      context.fillRect(0, 0, view.width, view.height);

      const water = ground.sea(scene.frame);
      const { min, max } = shown;
      // O mar inteiro desliza devagar para o lado; a textura se repete, então não há emenda.
      const drift = Math.floor(scene.frame / 6) % water.width;
      const firstX = Math.floor((min.x - drift) / water.width) * water.width + drift;
      for (let y = Math.floor(min.y / water.height) * water.height; y < max.y; y += water.height) {
        for (let x = firstX; x < max.x; x += water.width) {
          drawImage(water, x, y);
        }
      }
      const isChunkInView = ({ x, y }: Point): boolean =>
        x < max.x &&
        y < max.y &&
        x + CHUNK_SIZE * TILE_WIDTH > min.x &&
        y + CHUNK_SIZE * TILE_HEIGHT > min.y;
      for (const { image, position } of ground.chunks(city, isChunkInView, onPending)) {
        if (image) drawImage(image, position.x, position.y);
      }
      const shoreY = shoreOffset(scene.frame);
      const tileWidth = TILE_WIDTH * zoom;
      const tileHeight = TILE_HEIGHT * zoom;
      for (const { position, strip } of ground.shores(city)) {
        const x = origin.x + position.x * zoom;
        const y = origin.y + position.y * zoom;
        if (x >= view.width || y >= view.height || x + tileWidth <= 0 || y + tileHeight <= 0)
          continue;
        context.drawImage(strip, 0, shoreY, TILE_WIDTH, TILE_HEIGHT, x, y, tileWidth, tileHeight);
      }

      const { objects, piers, ripples } = wilds.of(city, buildings);
      for (const { x, y, phase } of ripples) {
        const image = wilds.ripple(scene.frame, phase);
        if (image) drawImage(image, x, y);
      }
      for (const { image, x, y } of piers) drawImage(image, x, y);

      if (scene.landOptions.length > 0) {
        landImages ??= {
          option: toCanvas(plotDiamond(CHUNK_SIZE, 'creamLight', true)),
          selected: toCanvas(plotDiamond(CHUNK_SIZE, 'yellowLight', false)),
        };
        for (const option of scene.landOptions) {
          const { selectedChunk } = scene;
          const isSelected = selectedChunk?.col === option.col && selectedChunk.row === option.row;
          const image = isSelected ? landImages.selected : landImages.option;
          const top = gridToWorld(option.col * CHUNK_SIZE, option.row * CHUNK_SIZE);
          drawImage(image, top.x - image.width / 2, top.y);
          if (!isSelected) drawImage(plusIcon, top.x - 6, top.y + image.height / 2 - 6);
        }
      }
      if (hoverTile) drawTile(hoverSprite, hoverTile.col, hoverTile.row);
      if (scene.fitsTile) drawFreeTiles(city, buildings, isChunkInView, scene.fitsTile);

      // Cada um é desenhado logo antes da primeira construção que está na frente dele.
      const isNewLayout = buildings !== lastBuildings || objects !== lastWilds;
      if (isNewLayout) wildsBetween = placeBetween(objects, buildings);
      if (isNewLayout || scene.walkers !== lastWalkers) {
        const merged = placeBetween(scene.walkers, buildings);
        for (const [next, plants] of wildsBetween) {
          const others = merged.get(next) ?? [];
          // Só mistura de novo quando há dos dois.
          const list = [...plants, ...others];
          if (others.length > 0) list.sort((one, other) => depthOf(one) - depthOf(other));
          merged.set(next, list);
        }
        passersBy = merged;
        lastWalkers = scene.walkers;
        lastBuildings = buildings;
        lastWilds = objects;
      }
      /** O que já foi desenhado de cada construção, para repintar um pedaço. */
      const drawn: { image: HTMLCanvasElement; x: number; y: number; area: Area }[] = [];
      const drawPassersBy = (next: number): void => {
        for (const passer of passersBy.get(next) ?? []) {
          drawSeeThrough({ ...passer.tile, cols: 1, rows: 1 }, passer, () => {
            drawImage(passer.image, passer.x, passer.y);
          });
          for (const index of covering.get(passer) ?? []) {
            const front = drawn[index];
            if (front) {
              drawSeeThrough(front.area, front, () => {
                redrawOver(front, passer);
              });
            }
          }
        }
      };
      /** Repinta só o trecho de uma construção que cai sobre quem passa. */
      const redrawOver = (
        { image, x, y }: { image: HTMLCanvasElement; x: number; y: number },
        passer: WalkerSprite,
      ): void => {
        const left = Math.max(x, passer.x);
        const top = Math.max(y, passer.y);
        const width = Math.min(x + image.width, passer.x + passer.image.width) - left;
        const height = Math.min(y + image.height, passer.y + passer.image.height) - top;
        if (width <= 0 || height <= 0) return;
        context.drawImage(
          image,
          left - x,
          top - y,
          width,
          height,
          origin.x + left * zoom,
          origin.y + top * zoom,
          width * zoom,
          height * zoom,
        );
      };

      // Onde está na tela cada decoração que precisa aparecer.
      const revealed = buildings
        .filter(({ id }) => scene.revealIds.includes(id))
        .map((building) => {
          const sprite = spriteOf(building);
          return {
            area: building.area,
            ...spritePosition(sprite, building.area),
            image: sprite.image,
          };
        });
      /** Desenha meio transparente o que está na frente de uma delas e a cobre. */
      const drawSeeThrough = (
        area: Area,
        { image, x, y }: { image: HTMLCanvasElement; x: number; y: number },
        draw: () => void,
      ): void => {
        const hides = revealed.some(
          (item) =>
            isBehind(item.area, area) &&
            x < item.x + item.image.width &&
            item.x < x + image.width &&
            y < item.y + item.image.height &&
            item.y < y + image.height,
        );
        if (!hides) {
          draw();
          return;
        }
        const alpha = context.globalAlpha;
        context.globalAlpha = SEE_THROUGH;
        draw();
        context.globalAlpha = alpha;
      };

      // Na visão dos caminhos e ao mover, as construções ficam meio transparentes.
      const isFaded = scene.isRoadView || scene.isMoving;
      if (isFaded) {
        // Ao mover, a vegetação continua à vista; na visão dos caminhos, só quem anda neles.
        const behind = scene.isRoadView
          ? scene.walkers
          : [...objects, ...scene.walkers].sort((one, other) => depthOf(one) - depthOf(other));
        for (const { image, x, y } of behind) drawImage(image, x, y);
        const left = Math.floor(min.x);
        const top = Math.floor(min.y);
        const width = Math.ceil(max.x) - left;
        const height = Math.ceil(max.y) - top;
        context.globalAlpha = FADED;
        drawImage(paintFaded(buildings, left, top, width, height), left, top);
        context.globalAlpha = 1;
      }
      const outlined: { image: HTMLCanvasElement; x: number; y: number }[] = [];
      (isFaded ? [] : buildings).forEach((building, index) => {
        drawPassersBy(index);
        const { id, area } = building;
        const sprite = spriteOf(building);
        const { x, y } = spritePosition(sprite, area);
        const phase = (Math.floor(scene.frame / 3) + id) % sprite.frames.length;
        const image = sprite.frames[phase] ?? sprite.image;
        const bottom = y + sprite.height;
        const top = bottom - image.height;
        drawSeeThrough(area, { image, x, y: top }, () => {
          drawImage(image, x, top);
        });
        drawn[index] = { image, x, y: top, area };
        if (id === selectedId || id === hoverId) {
          outlined.push({ image, x, y: bottom - image.height });
        }
        sprite.vents.forEach((vent, i) => {
          drawSmoke(drawImage, x + vent.x, bottom - vent.up, scene.frame + id * 5 + i * 7);
        });
        if (building.status === 'building') {
          const left = gridToWorld(area.col, area.row + area.rows);
          const right = gridToWorld(area.col + area.cols, area.row);
          drawSmoke(drawImage, left.x + 10, left.y, scene.frame + id * 5, 'cream');
          drawSmoke(drawImage, right.x - 10, right.y, scene.frame + id * 5 + 9, 'cream');
        }
      });
      if (!isFaded) drawPassersBy(-1);
      // Por cima de todas: a volta aparece inteira mesmo com um vizinho na frente.
      for (const { image, x, y } of outlined) {
        drawImage(outlineOf(image), x - OUTLINE_MARGIN, y - OUTLINE_MARGIN);
      }

      // A luz do dia tinge só o mapa: balões, avisos e a prévia continuam bem visíveis.
      const tint = tintAt(scene.hour);
      if (tint.some((part) => part < 255)) {
        const strength = isFaded ? FADED : 1;
        nightLights.draw(
          context,
          drawImage,
          buildings,
          scene.hour,
          { min, max },
          tint,
          strength,
          scene.frame,
        );
      }

      // Os fogos brilham por conta própria: são desenhados depois da luz do dia.
      for (const building of isFaded ? [] : buildings) {
        if (building.status === 'building') continue;
        const sprite = spriteOf(building);
        if (sprite.launchers.length === 0) continue;
        const { x, y } = spritePosition(sprite, building.area);
        for (const launcher of sprite.launchers) {
          const sparks = fireworkSparks(scene.frame / FRAMES_PER_SECOND, building.id);
          for (const spark of sparks) {
            context.globalAlpha = spark.alpha;
            context.fillStyle = PALETTE[spark.color];
            fillWorld(
              Math.round(x + launcher.x + spark.x),
              Math.round(y + sprite.height - launcher.up - spark.up),
              spark.size,
              spark.size,
            );
          }
        }
        context.globalAlpha = 1;
      }

      for (const building of buildings) {
        const { id, area, status } = building;
        // Ao mover, nada de avisos; na visão dos caminhos, só a quem falta um.
        if (scene.isMoving) break;
        if (scene.isRoadView && status !== 'no-road') continue;
        if (status === 'ready') {
          const { x, y } = bubblePosition(building);
          // Pula de leve, cada balão em um momento.
          const hop = [0, 0, 1, 2, 2, 1][Math.floor(scene.frame / 2 + id * 1.7) % 6] ?? 0;
          drawImage(bubble, x, y - hop);
          continue;
        }
        if (status !== 'no-road' && status !== 'no-people' && status !== 'building') continue;
        const center = gridToWorld(area.col + area.cols / 2, area.row + area.rows / 2);
        const iconY = center.y - TILE_HEIGHT / 2;
        // Escondido atrás de outro prédio, o aviso pareceria ser do prédio da frente.
        if (pickBuilding(buildings, { x: center.x, y: iconY }) !== id) continue;
        if (status === 'building') {
          drawProgress(center.x, iconY, building.buildProgress);
        } else {
          const icon = status === 'no-road' ? noRoadIcon : noPeopleIcon;
          drawImage(icon, center.x - Math.ceil(icon.width / 2), iconY - Math.ceil(icon.height / 2));
        }
      }

      if (scene.chest) {
        const { x, y } = chestPosition(scene.chest);
        const image = chestImages[Math.floor(scene.frame / 3) % chestImages.length];
        if (image) drawImage(image, x, y);
      }

      scene.effects(drawImage);

      if (preview) {
        const { area, isValid, radius } = preview;
        if (radius !== null) drawReach(city, area, radius);
        for (let row = area.row; row < area.row + area.rows; row++) {
          for (let col = area.col; col < area.col + area.cols; col++) {
            drawTile(isValid ? validTile : invalidTile, col, row);
          }
        }
        const sprite = sprites.get(preview.defId, preview.look);
        const { x, y } = spritePosition(sprite, area);
        if (preview.isSolid) {
          // Girando: a construção aparece inteira, com o mesmo contorno da selecionada.
          const phase = Math.floor(scene.frame / 3) % sprite.frames.length;
          const image = sprite.frames[phase] ?? sprite.image;
          const top = y + sprite.height - image.height;
          // Onde não dá para pôr, ela fica vermelha.
          drawImage(isValid ? image : reddened(image), x, top);
          drawImage(outlineOf(image), x - OUTLINE_MARGIN, top - OUTLINE_MARGIN);
          if (scene.isMoving) drawArrows(area);
          return;
        }
        drawImage(sprite.ghost, x, y);
        // O chão colorido também aparece nos pixels vazios da prévia quadriculada.
        for (let row = area.row; row < area.row + area.rows; row++) {
          for (let col = area.col; col < area.col + area.cols; col++) {
            const isBorder = row === area.row + area.rows - 1 || col === area.col + area.cols - 1;
            if (isBorder) drawTile(isValid ? validTile : invalidTile, col, row);
          }
        }
      }
    },
  };
}
