import { ground, type DetailType } from './detail-kit';
import { noise } from './noise';
import { darker } from './raster';
import { heightfield } from './solids';

const TURN = 2 * Math.PI;

/** Ruído suave em volta do círculo, de -1 a 1: forma as cristas e a linha irregular da neve. */
const ridge = (angle: number): number =>
  Math.sin(angle * 9) * 0.5 + Math.sin(angle * 17 + 1.3) * 0.3 + Math.sin(angle * 31 + 4) * 0.2;

/** O monte: encosta em curva, cristas que descem do cume e cratera no alto. */
export const FUJI = {
  /**
   * Vulcão nevado, com mata que rareia até virar a grama do mapa. `size` 1 mede 124 de lado e 96
   * de altura.
   */
  mount_fuji: ground(({ a, b, z, size }) => {
    const reach = 61 * size;
    const peak = 96 * size;
    const crater = 0.1;
    const heightAt = (pa: number, pb: number): number => {
      const angle = Math.atan2(pb - b, pa - a);
      // O sopé avança mais para uns lados que para outros.
      const spread = 0.93 + Math.sin(angle * 3 + 0.8) * 0.04 + Math.sin(angle * 5 + 2) * 0.03;
      const far = Math.hypot(pa - a, pb - b) / (reach * spread);
      if (far >= 1) return z - 1;
      const rise = Math.max(0, 1 - Math.max(far, crater)) / (1 - crater);
      const foot = Math.min(1, rise / 0.3);
      const folds = ridge(angle) * 3.2 * Math.sin(Math.min(1, far * 1.15) * Math.PI);
      const lip = far < crater ? -5 * (1 - (far / crater) ** 2) + Math.sin(angle * 5) * 1.2 : 0;
      // Perto do chão a encosta fica quase plana, para se juntar à grama sem degrau.
      const slope = 0.3 * rise * foot * (2 - foot) + 0.7 * rise ** 2.15;
      return z + peak * slope + folds * rise ** 0.3 * foot + lip;
    };
    // As contas da encosta são caras: ficam prontas em uma grade, e o relevo só consulta.
    const side = Math.ceil(reach * 2) + 3;
    const [a0, b0] = [a - side / 2, b - side / 2];
    const heights = new Float32Array(side * side);
    for (let row = 0; row < side; row++) {
      for (let col = 0; col < side; col++) heights[row * side + col] = heightAt(a0 + col, b0 + row);
    }
    const fromGrid = (pa: number, pb: number): number => {
      const [u, v] = [Math.max(0, pa - a0), Math.max(0, pb - b0)];
      const [col, row] = [Math.floor(u), Math.floor(v)];
      const at = (c: number, r: number): number => heights[r * side + c] ?? z;
      const top = at(col, row) + (at(col + 1, row) - at(col, row)) * (u - col);
      const bottom = at(col, row + 1) + (at(col + 1, row + 1) - at(col, row + 1)) * (u - col);
      return top + (bottom - top) * (v - row);
    };
    return [
      {
        solid: heightfield(
          [a - reach, b - reach, z],
          [a + reach, b + reach, z + peak + 4],
          fromGrid,
        ),
        material: 'indigo',
        paint: (p, _, tone) => {
          const angle = Math.atan2(p[1] - b, p[0] - a);
          const level = (p[2] - z) / peak;
          const speck = noise((p[0] - p[1]) / 2, p[2] / 2, 4);
          const turn = Math.floor((angle / TURN + 1) * 60);
          const snow = 0.56 + ridge(angle * 1.4) * 0.13 + (noise(turn, 1, 8) - 0.5) * 0.12;
          if (level > snow) return { color: tone === 2 ? 'steel' : tone === 1 ? 'mist' : 'white' };
          // Faixas de neve que escorrem pelos vales, abaixo da linha.
          if (level > snow - 0.12 && noise(turn, 5, 2) > 0.72)
            return { color: tone === 2 ? 'steel' : 'white' };
          if (level > 0.27 + ridge(angle) * 0.04) {
            return speck > 0.8 ? { tone: darker(tone) } : { tone };
          }
          // Mata em tufos: fechada no alto, rala embaixo, até sobrar só a grama do mapa.
          const [x, y] = [p[0] - p[1], (p[0] + p[1]) / 2 - p[2]];
          const clump = noise(x / 5, y / 3, 6) * 0.6 + noise(x / 2, y / 2, 7) * 0.4;
          const woods = level / 0.2 + (clump - 0.5) * 1.1;
          if (woods > 0.8) {
            return { color: tone === 2 || speck > 0.45 ? 'greenDark' : 'green' };
          }
          if (woods > 0.42) return { color: speck > 0.8 ? 'greenDark' : 'green' };
          // Na sombra, a grama escurece aos poucos.
          const shade = tone === 2 ? 0.35 + level * 6 : 0.06;
          return noise(x, y / 2, 3) < shade ? { color: 'green' } : { isClear: true };
        },
      },
    ];
  }),
} satisfies Record<string, DetailType>;
