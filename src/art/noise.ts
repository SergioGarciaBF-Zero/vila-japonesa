/** Número pseudoaleatório de 0 a 1 que depende só das coordenadas. */
export function noise(x: number, y: number, seed = 0): number {
  let h =
    Math.imul(Math.floor(x) + 374761, 668265263) ^ Math.imul(Math.floor(y) + 982451, 374761393);
  h = Math.imul(h ^ (h >>> 13) ^ Math.imul(seed + 1, 1274126177), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
