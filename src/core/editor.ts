import type { PurchaseProblem } from '../game/actions';
import { getBuildingDef } from '../game/catalog';
import {
  areaFor,
  centeredTile,
  checkPlacement,
  chunkOf,
  findBuilding,
  turnedTile,
  type PlacementCheck,
} from '../game/city';
import { isLandmark } from '../game/landmarks';
import { expansionOptions } from '../game/expansion';
import { checkBiome, fitsBiome } from '../game/terrains';
import type { GameState } from '../game/state';
import { tileLine, TURNS, type Area, type Tile } from '../iso/coords';
import type { Game } from './game';

export type Tool = 'build' | 'move' | 'sell';

/** O que o jogador está fazendo agora. */
export type Mode =
  | { readonly kind: 'idle'; readonly selectedId: number | null }
  | { readonly kind: 'shop' }
  | {
      readonly kind: 'placing';
      readonly defId: string;
      readonly tile: Tile;
      readonly turn: number;
      readonly isTurned: boolean;
    }
  | { readonly kind: 'pick-move' }
  | {
      readonly kind: 'moving';
      readonly buildingId: number;
      readonly defId: string;
      readonly tile: Tile;
      readonly turn: number;
      readonly isTurned: boolean;
    }
  | { readonly kind: 'road'; readonly typeId: string }
  /** Escolhendo onde pôr um terreno; `chunk` é o bloco tocado, à espera da confirmação. */
  | { readonly kind: 'expand'; readonly terrainId: string; readonly chunk: Tile | null }
  | { readonly kind: 'sell'; readonly pendingId: number | null };

export interface Preview {
  readonly defId: string;
  readonly area: Area;
  readonly turn: number;
  /** O jogador apertou Girar: a prévia aparece inteira, com contorno, até confirmar ou cancelar. */
  readonly isTurned: boolean;
  readonly check: PlacementCheck;
  /** O que falta para comprar; sempre `null` ao mover. */
  readonly problem: PurchaseProblem | null;
}

/** Traço com até este número de tiles é desfeito se virar um gesto de dois dedos. */
const ACCIDENTAL_STROKE_TILES = 3;

/** Até quantos tiles do centro da tela a prévia procura um lugar livre. */
const FREE_SEARCH_TILES = 10;
const BIOME_SEARCH_TILES = 40;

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
    const area = areaFor(this.game.catalog, mode.defId, mode.tile, mode.turn);
    const ignoreId = mode.kind === 'moving' ? mode.buildingId : null;
    return {
      defId: mode.defId,
      area,
      turn: mode.turn,
      isTurned: mode.isTurned,
      check: checkBiome(
        checkPlacement(this.game.city, this.game.catalog, area, ignoreId),
        this.game.city,
        this.game.data.terrains,
        getBuildingDef(this.game.catalog, mode.defId),
        area,
      ),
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
      tile: this.nearestFree(defId, this.centered(defId, center, 0)),
      turn: 0,
      isTurned: false,
    });
  }

  startMoving(id: number): void {
    const building = findBuilding(this.game.city, id);
    if (!building) return;
    this.setMode({
      kind: 'moving',
      buildingId: id,
      defId: building.defId,
      tile: building.tile,
      turn: building.turn,
      isTurned: false,
    });
  }

  /** Há algo na mão ou selecionado para girar. */
  get canRotate(): boolean {
    const { mode } = this;
    if (mode.kind === 'placing' || mode.kind === 'moving') return true;
    // Os marcos, como o Monte Fuji, não giram.
    return (
      mode.kind === 'idle' &&
      mode.selectedId !== null &&
      !isLandmark(this.game.city, this.game.catalog, mode.selectedId)
    );
  }

  /**
   * Gira 90 graus para a direita a prévia ou a construção selecionada. Se a selecionada não couber
   * girada onde está, ela vai para a mão, já girada, para o jogador escolher o lugar.
   */
  rotate(): void {
    const { mode } = this;
    if (mode.kind === 'placing' || mode.kind === 'moving') {
      const turn = (mode.turn + 1) % TURNS;
      const tile = turnedTile(this.game.catalog, mode.defId, mode.tile, mode.turn, turn);
      this.setMode({ ...mode, tile, turn, isTurned: true });
    } else if (this.canRotate && mode.kind === 'idle' && mode.selectedId !== null) {
      if (this.game.rotate(mode.selectedId)) return;
      this.startMoving(mode.selectedId);
      this.rotate();
    }
  }

  askSale(id: number): void {
    if (!findBuilding(this.game.city, id)) return;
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
    // Um marco é paisagem: tocar nele é como tocar no chão.
    const isScenery =
      touchedId !== null && isLandmark(this.game.city, this.game.catalog, touchedId);
    const buildingId = this.isRoadView || isScenery ? null : touchedId;
    switch (mode.kind) {
      case 'idle':
      case 'shop':
        this.setMode({ kind: 'idle', selectedId: buildingId });
        break;
      case 'placing':
      case 'moving':
        this.movePreviewTo(this.centered(mode.defId, tile, mode.turn));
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
      const isDone = mode.kind === 'placing' ? this.buy(mode) : this.drop(mode);
      if (!isDone) return;
      const { type } = getBuildingDef(this.game.catalog, mode.defId);
      if (mode.kind === 'placing' && type === 'decoration') {
        // Decorações costumam ser colocadas em série: a prévia segue para o lado.
        const { cols } = areaFor(this.game.catalog, mode.defId, mode.tile, mode.turn);
        const tile = { col: mode.tile.col + cols, row: mode.tile.row };
        this.setMode({ ...mode, tile, isTurned: false });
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

  private buy({ defId, tile, turn }: Extract<Mode, { kind: 'placing' }>): boolean {
    return this.game.buy(defId, tile, turn);
  }

  /** Solta a construção que estava na mão. Deixá-la como estava também vale. */
  private drop({ buildingId, tile, turn }: Extract<Mode, { kind: 'moving' }>): boolean {
    const building = findBuilding(this.game.city, buildingId);
    const isUnchanged = isSameTile(building?.tile, tile) && building?.turn === turn;
    return isUnchanged || this.game.move(buildingId, tile, turn);
  }

  private centered(defId: string, center: Tile, turn: number): Tile {
    return centeredTile(center, areaFor(this.game.catalog, defId, center, turn));
  }

  /** O tile livre mais próximo para a construção; sem nenhum por perto, o próprio `start`. */
  private nearestFree(defId: string, start: Tile): Tile {
    const { city, catalog, data } = this.game;
    const def = getBuildingDef(catalog, defId);
    let best = start;
    let bestDistance = Infinity;
    // A vegetação procura mais longe: o bioma dela pode estar na outra ponta da ilha.
    const reach = def.onlyOn === null ? FREE_SEARCH_TILES : BIOME_SEARCH_TILES;
    for (let row = start.row - reach; row <= start.row + reach; row++) {
      for (let col = start.col - reach; col <= start.col + reach; col++) {
        const distance = Math.hypot(col - start.col, row - start.row);
        if (distance >= bestDistance) continue;
        const area = areaFor(catalog, defId, { col, row });
        if (checkPlacement(city, catalog, area) !== 'ok') continue;
        if (!fitsBiome(city, data.terrains, def, area)) continue;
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
