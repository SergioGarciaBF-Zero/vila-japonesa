import type { Area, Tile } from './coords';

/**
 * Diz se `a` precisa ser desenhada antes de `b`.
 *
 * Só há exigência quando as duas dividem alguma coluna vertical da tela, isto é, quando
 * as faixas de (col - row) se cruzam. Fora disso, uma nunca cobre a outra.
 */
export function isBehind(a: Area, b: Area): boolean {
  const sharesScreenColumn =
    a.col - (a.row + a.rows) < b.col + b.cols - b.row &&
    b.col - (b.row + b.rows) < a.col + a.cols - a.row;
  return sharesScreenColumn && (a.col + a.cols <= b.col || a.row + a.rows <= b.row);
}

/**
 * Ordena de trás para frente por ordenação topológica. Para áreas que não se sobrepõem na
 * grade, a relação "está atrás de" nunca forma ciclos, então sempre existe uma ordem válida.
 */
export function sortBackToFront<T>(items: readonly T[], areaOf: (item: T) => Area): T[] {
  // Partir da profundidade aproximada deixa o resultado estável e previsível.
  const nodes = items
    .map((item) => ({ item, area: areaOf(item), inFront: [] as number[], waiting: 0 }))
    .sort((a, b) => depth(a.area) - depth(b.area) || a.area.col - b.area.col);

  nodes.forEach((node, i) => {
    nodes.forEach((other, j) => {
      if (i !== j && isBehind(node.area, other.area)) {
        node.inFront.push(j);
        other.waiting++;
      }
    });
  });

  const ready = nodes.filter((node) => node.waiting === 0);
  // `ready` cresce durante o laço: cada nó desenhado libera os que estavam à frente dele.
  for (const node of ready) {
    for (const index of node.inFront) {
      const other = nodes[index];
      if (other && --other.waiting === 0) ready.push(other);
    }
  }
  if (ready.length !== nodes.length) {
    throw new Error('Ordenação impossível: há construções sobrepostas na grade.');
  }
  return ready.map((node) => node.item);
}

function depth(area: Area): number {
  return 2 * (area.col + area.row) + area.cols + area.rows;
}

/** Onde encaixar, entre construções já ordenadas, quem está em um tile livre. */
export interface Slot {
  /** Desenhar logo antes desta posição; `areas.length` é por cima de todas. */
  readonly before: number;
  /** Construções já desenhadas que estão na frente: precisam ser repintadas por cima dele. */
  readonly covering: readonly number[];
}

/**
 * Quem está no tile tem de vir depois de todas as construções que ficam atrás dele, senão a base
 * delas o cobre. A ordem das construções entre si nem sempre deixa um lugar que sirva também para
 * as da frente; nesse caso, elas vão em `covering`.
 */
export function slotFor(areas: readonly Area[], { col, row }: Tile): Slot {
  const tile: Area = { col, row, cols: 1, rows: 1 };
  let afterBehind = 0;
  let firstInFront = areas.length;
  const inFront: number[] = [];
  areas.forEach((area, i) => {
    if (isBehind(area, tile)) afterBehind = i + 1;
    else if (isBehind(tile, area)) {
      inFront.push(i);
      firstInFront = Math.min(firstInFront, i);
    }
  });
  const before = Math.max(afterBehind, firstInFront);
  return { before, covering: inFront.filter((i) => i < before) };
}
