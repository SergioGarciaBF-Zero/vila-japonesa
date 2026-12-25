import { ball, roof, stem, type DetailType } from './detail-kit';
import { type Vec } from './solids';

/** Enfeites enormes de telhado: dizem de longe o que a loja vende. */
export const GIANTS = {
  /** Estrela dourada das construções com todas as melhorias. */
  star_topper: roof(({ a, b, z, size, color }) => {
    const r = 7 * size;
    const center: Vec = [a, b, z + r + 1];
    const step = (2 * Math.PI) / 5;
    return [
      stem(a, b, z - 2, z + 4, 0.8, 'white'),
      ball(center, r, color ?? 'yellow', (p) => {
        // Medida na tela, e não na parede, para a estrela aparecer sempre de frente.
        const x = p[0] - a - (p[1] - b);
        const y = p[2] - center[2] - (p[0] - a + p[1] - b) / 2;
        const angle = Math.atan2(x, y);
        const fromTip = Math.abs(angle - Math.round(angle / step) * step);
        // Distância da borda: do raio cheio na ponta a 45% dele no meio de duas pontas.
        const inner = 0.45;
        const half = step / 2;
        const edge =
          (inner * Math.sin(half)) / (inner * Math.sin(half - fromTip) + Math.sin(fromTip));
        if (Math.hypot(x, y) > r * edge) return null;
        return { tone: x < -1 ? 0 : x < 2 ? 1 : 2 };
      }),
    ];
  }),
} satisfies Record<string, DetailType>;
