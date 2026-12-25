import type { PurchaseProblem } from '../game/actions';
import { getBuildingDef } from '../game/catalog';
import { areaFor, checkPlacement, chunkOf, findBuilding, type PlacementCheck } from '../game/city';
import { isLandmark } from '../game/landmarks';
import { expansionOptions } from '../game/expansion';
import type { GameState } from '../game/state';
import { tileLine, type Area, type Tile } from '../iso/coords';
import type { Game } from './game';

export type Tool = 'build' | 'move' | 'sell';

/** O que o jogador está fazendo agora. */
export type Mode =
  | { readonly kind: 'idle'; readonly selectedId: number | null }
  | { readonly kind: 'shop' }
  | { readonly kind: 'placing'; readonly defId: string; readonly tile: Tile }
  | { readonly kind: 'pick-move' }
  | {
      readonly kind: 'moving';
      readonly buildingId: number;
      readonly defId: string;
      readonly tile: Tile;
    }
  | { readonly kind: 'road'; readonly typeId: string }
  /** Escolhendo onde pôr um terreno; `chunk` é o bloco tocado, à espera da confirmação. */
  | { readonly kind: 'expand'; readonly terrainId: string; readonly chunk: Tile | null }
  | { readonly kind: 'sell'; readonly pendingId: number | null };

export interface Preview {
  readonly defId: string;
  readonly area: Area;
  readonly check: PlacementCheck;
  /** O que falta para comprar; sempre `null` ao mover. */
  readonly problem: PurchaseProblem | null;
}

/** Traço com até este número de tiles é desfeito se virar um gesto de dois dedos. */
const ACCIDENTAL_STROKE_TILES = 3;

/** Até quantos tiles do centro da tela a prévia procura um lugar livre. */
const FREE_SEARCH_TILES = 10;

function isSameTile(a: Tile | undefined, b: Tile): boolean {
  return a?.col === b.col && a.row === b.row;
}

const IDLE: Mode = { kind: 'idle', selectedId: null };

/** Controla as ferramentas de construção. Não conhece a tela nem o DOM. */
export class Editor {
  mode: Mode = IDLE;
  /** Visão das ruas: as construções ficam apagadas e não respondem ao toque. */
  isRoadView = false;
  private stroke: { last: Tile; before: GameState; tiles: number } | null = null;

  constructor(
    private readonly game: Game,
    private readonly onChange: () => void,
  ) {}

  /** Construção em prévia, ao colocar ou mover. */
  get preview(): Preview | null {
    const { mode } = this;
    if (mode.kind !== 'placing' && mode.kind !== 'moving') return null;
    const area = areaFor(this.game.catalog, mode.defId, mode.tile);
    const ignoreId = mode.kind === 'moving' ? mode.buildingId : null;
    return {
      defId: mode.defId,
      area,
      check: checkPlacement(this.game.city, this.game.catalog, area, ignoreId),
      problem: mode.kind === 'placing' ? this.game.problemWith(mode.defId) : null,
    };
  }

  /** Larga tudo: a cidade em volta mudou inteira. */
  reset(): void {
    this.stroke = null;
    this.setMode(IDLE);
  }

  toggleRoadView(): void {
    this.isRoadView = !this.isRoadView;
    const { mode } = this;
    // O que dependia de uma construção escolhida perde o sentido.
    const needsBuilding =
      mode.kind === 'idle' ||
      mode.kind === 'pick-move' ||
      mode.kind === 'moving' ||
      (mode.kind === 'sell' && mode.pendingId !== null);
    this.setMode(this.isRoadView && needsBuilding ? IDLE : mode);
  }

  /** Ativa a ferramenta. Escolher de novo desliga; "Construir" sempre abre a loja. */
  chooseTool(tool: Tool): void {
    if (this.activeTool === tool && tool !== 'build') {
      this.setMode(IDLE);
      return;
    }
    // Só dá para escolher o que mover com as construções à vista.
    if (tool === 'move') this.isRoadView = false;
    const modes: Record<Tool, Mode> = {
      build: { kind: 'shop' },
      move: { kind: 'pick-move' },
      sell: { kind: 'sell', pendingId: null },
    };
    this.setMode(modes[tool]);
  }

  get activeTool(): Tool | null {
    switch (this.mode.kind) {
      case 'idle':
        return null;
      case 'shop':
      case 'placing':
      case 'road':
      case 'expand':
        return 'build';
      case 'pick-move':
      case 'moving':
        return 'move';
      case 'sell':
        return 'sell';
    }
  }

  startRoad(typeId = this.game.data.roads[0].id): void {
    this.setMode({ kind: 'road', typeId });
  }

  startExpanding(terrainId = this.game.data.terrains[0].id): void {
    this.setMode({ kind: 'expand', terrainId, chunk: null });
  }

  /** Começa a colocar uma construção, com a prévia no lugar livre mais perto de `center`. */
  startPlacing(defId: string, center: Tile): void {
    this.setMode({
      kind: 'placing',
      defId,
      tile: this.nearestFree(defId, this.centered(defId, center)),
    });
  }

  startMoving(id: number): void {
    const building = findBuilding(this.game.city, id);
    if (!building || this.selectLandmark(id)) return;
    this.setMode({
      kind: 'moving',
      buildingId: id,
      defId: building.defId,
      tile: building.tile,
    });
  }

  askSale(id: number): void {
    if (!findBuilding(this.game.city, id) || this.selectLandmark(id)) return;
    this.setMode({ kind: 'sell', pendingId: id });
  }

  movePreviewTo(tile: Tile): void {
    const { mode } = this;
    if (mode.kind !== 'placing' && mode.kind !== 'moving') return;
    if (isSameTile(mode.tile, tile)) return;
    this.setMode({ ...mode, tile });
  }

  /** Toque no mapa: o tile tocado e a construção sob o dedo, se houver. */
  tap(tile: Tile, touchedId: number | null): void {
    const { mode } = this;
    const buildingId = this.isRoadView ? null : touchedId;
    switch (mode.kind) {
      case 'idle':
      case 'shop':
        this.setMode({ kind: 'idle', selectedId: buildingId });
        break;
      case 'placing':
      case 'moving':
        this.movePreviewTo(this.centered(mode.defId, tile));
        break;
      case 'pick-move':
        if (buildingId !== null) this.startMoving(buildingId);
        break;
      case 'road':
        this.game.addRoads([tile], mode.typeId);
        break;
      case 'expand': {
        const chunk = chunkOf(tile);
        const isOption = expansionOptions(this.game.city).some((option) =>
          isSameTile(option, chunk),
        );
        this.setMode({ ...mode, chunk: isOption ? chunk : null });
        break;
      }
      case 'sell':
        if (buildingId !== null) this.askSale(buildingId);
        else if (mode.pendingId !== null) this.setMode({ kind: 'sell', pendingId: null });
        else this.game.removeRoad(tile);
        break;
    }
  }

  /** Confirma a prévia ou a remoção pendente. */
  confirm(): void {
    const { mode } = this;
    if (mode.kind === 'placing' || mode.kind === 'moving') {
      const isDone =
        mode.kind === 'placing'
          ? this.game.buy(mode.defId, mode.tile)
          : isSameTile(findBuilding(this.game.city, mode.buildingId)?.tile, mode.tile) ||
            this.game.move(mode.buildingId, mode.tile);
      if (!isDone) return;
      const { type, footprint } = getBuildingDef(this.game.catalog, mode.defId);
      if (mode.kind === 'placing' && type === 'decoration') {
        // Decorações costumam ser colocadas em série: a prévia segue para o lado.
        const tile = { col: mode.tile.col + footprint[0], row: mode.tile.row };
        this.setMode({ ...mode, tile });
      } else {
        this.setMode(IDLE);
      }
    } else if (mode.kind === 'sell' && mode.pendingId !== null) {
      this.game.sell(mode.pendingId);
      this.setMode({ kind: 'sell', pendingId: null });
    } else if (mode.kind === 'expand' && mode.chunk) {
      if (this.game.expand(mode.chunk, mode.terrainId)) this.setMode({ ...mode, chunk: null });
    }
  }

  /** Volta um passo: da confirmação para a ferramenta, ou da ferramenta para o mapa. */
  cancel(): void {
    const { mode } = this;
    if (mode.kind === 'sell' && mode.pendingId !== null) {
      this.setMode({ kind: 'sell', pendingId: null });
    } else if (mode.kind === 'expand' && mode.chunk) {
      this.setMode({ ...mode, chunk: null });
    } else {
      this.setMode(IDLE);
    }
  }

  beginRoadStroke(tile: Tile): void {
    if (this.mode.kind !== 'road') return;
    this.stroke = { last: tile, before: this.game.state, tiles: 1 };
    this.game.addRoads([tile], this.mode.typeId);
  }

  extendRoadStroke(tile: Tile): void {
    const { stroke } = this;
    if (!stroke || this.mode.kind !== 'road' || isSameTile(stroke.last, tile)) return;
    const line = tileLine(stroke.last, tile);
    this.stroke = { ...stroke, last: tile, tiles: stroke.tiles + line.length - 1 };
    this.game.addRoads(line, this.mode.typeId);
  }

  /** `interrupted` indica que o gesto virou pinça: um traço curto foi sem querer. */
  endRoadStroke(interrupted: boolean): void {
    const { stroke } = this;
    this.stroke = null;
    if (stroke && interrupted && stroke.tiles <= ACCIDENTAL_STROKE_TILES) {
      this.game.restore(stroke.before);
    }
  }

  /** Um marco não se move nem se vende: em vez disso, o painel dele explica por quê. */
  private selectLandmark(id: number): boolean {
    if (!isLandmark(this.game.city, this.game.catalog, id)) return false;
    this.setMode({ kind: 'idle', selectedId: id });
    return true;
  }

  private centered(defId: string, center: Tile): Tile {
    const { cols, rows } = areaFor(this.game.catalog, defId, center);
    return {
      col: center.col - Math.floor((cols - 1) / 2),
      row: center.row - Math.floor((rows - 1) / 2),
    };
  }

  /** O tile livre mais próximo para a construção; sem nenhum por perto, o próprio `start`. */
  private nearestFree(defId: string, start: Tile): Tile {
    const { city, catalog } = this.game;
    let best = start;
    let bestDistance = Infinity;
    for (let row = start.row - FREE_SEARCH_TILES; row <= start.row + FREE_SEARCH_TILES; row++) {
      for (let col = start.col - FREE_SEARCH_TILES; col <= start.col + FREE_SEARCH_TILES; col++) {
        const distance = Math.hypot(col - start.col, row - start.row);
        if (distance >= bestDistance) continue;
        if (checkPlacement(city, catalog, areaFor(catalog, defId, { col, row })) !== 'ok') continue;
        best = { col, row };
        bestDistance = distance;
      }
    }
    return best;
  }

  private setMode(mode: Mode): void {
    this.mode = mode;
    this.onChange();
  }
}
