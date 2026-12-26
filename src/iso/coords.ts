/** Largura e altura do losango de um tile, em pixels lógicos (proporção 2:1). */
export const TILE_WIDTH = 32;
export const TILE_HEIGHT = 16;

const HALF_WIDTH = TILE_WIDTH / 2;
const HALF_HEIGHT = TILE_HEIGHT / 2;

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Tile {
  readonly col: number;
  readonly row: number;
}

export interface GridSize {
  readonly cols: number;
  readonly rows: number;
}

/** Grade → mundo: devolve o vértice superior do tile. Aceita posições fracionárias. */
export function gridToWorld(col: number, row: number): Point {
  return { x: (col - row) * HALF_WIDTH, y: (col + row) * HALF_HEIGHT };
}

/** Mundo → grade, sem arredondar. A parte inteira é o tile; a fração, a posição dentro dele. */
export function worldToGridExact(x: number, y: number): Tile {
  const across = x / HALF_WIDTH;
  const down = y / HALF_HEIGHT;
  return { col: (across + down) / 2, row: (down - across) / 2 };
}

/** Mundo → grade: devolve o tile que contém o ponto. */
export function worldToGrid(x: number, y: number): Tile {
  const exact = worldToGridExact(x, y);
  return { col: Math.floor(exact.col), row: Math.floor(exact.row) };
}

export function isInsideGrid(tile: Tile, grid: GridSize): boolean {
  return tile.col >= 0 && tile.row >= 0 && tile.col < grid.cols && tile.row < grid.rows;
}

/** Retângulo de tiles ocupado por uma construção. `col` e `row` são o canto de trás. */
export interface Area extends Tile, GridSize {}

/** Chave de texto de um tile, para usar em `Set` e `Map`. */
export function tileKey(col: number, row: number): string {
  return `${col},${row}`;
}

export function parseTileKey(key: string): Tile {
  const [col = 0, row = 0] = key.split(',').map(Number);
  return { col, row };
}

export function areaContains(area: Area, tile: Tile): boolean {
  return isInsideGrid({ col: tile.col - area.col, row: tile.row - area.row }, area);
}

export function areasOverlap(a: Area, b: Area): boolean {
  return (
    a.col < b.col + b.cols &&
    b.col < a.col + a.cols &&
    a.row < b.row + b.rows &&
    b.row < a.row + a.rows
  );
}

/** Tiles entre dois pontos, sem saltos na diagonal. Inclui o início e o fim. */
export function tileLine(from: Tile, to: Tile): Tile[] {
  const colSteps = Math.abs(to.col - from.col);
  const rowSteps = Math.abs(to.row - from.row);
  const tiles: Tile[] = [from];
  let { col, row } = from;
  let doneCols = 0;
  let doneRows = 0;
  while (doneCols < colSteps || doneRows < rowSteps) {
    if ((doneCols + 0.5) / colSteps < (doneRows + 0.5) / rowSteps) {
      col += Math.sign(to.col - from.col);
      doneCols++;
    } else {
      row += Math.sign(to.row - from.row);
      doneRows++;
    }
    tiles.push({ col, row });
  }
  return tiles;
}

/** Posições de giro de uma construção: cada uma é 90 graus para a direita a partir da anterior. */
export const TURNS = 4;

/** A área ocupada depois de `turn` giros: nos ímpares, colunas e linhas trocam de lugar. */
export function turnedFootprint(
  [cols, rows]: readonly [number, number],
  turn: number,
): readonly [cols: number, rows: number] {
  return turn % 2 === 0 ? [cols, rows] : [rows, cols];
}
