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
  /** Vulcão nevado com floresta na base. `size` 1 mede 124 de lado e 96 de altura. */
  mount_fuji: ground(({ a, b, z, size }) => {
    const reach = 61 * size;
    const peak = 96 * size;
    const crater = 0.1;
    const heightAt = (pa: number, pb: number): number => {
      const far = Math.hypot(pa - a, pb - b) / reach;
      if (far >= 1) return z - 1;
      const angle = Math.atan2(pb - b, pa - a);
      const rise = Math.max(0, 1 - Math.max(far, crater)) / (1 - crater);
      const folds = ridge(angle) * 3.2 * Math.sin(Math.min(1, far * 1.15) * Math.PI);
      const lip = far < crater ? -5 * (1 - (far / crater) ** 2) + Math.sin(angle * 5) * 1.2 : 0;
      return z + (peak * (0.3 * rise + 0.7 * rise ** 2.15) + folds * rise ** 0.3 + lip) * 1;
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
          if (level > 0.07)
            return {
              material: 'pine',
              tone: tone === 2 ? (speck > 0.66 ? 1 : 2) : speck > 0.62 ? darker(tone) : tone,
            };
          return { material: 'green', tone: speck > 0.7 ? 2 : 1 };
        },
      },
    ];
  }),
} satisfies Record<string, DetailType>;
