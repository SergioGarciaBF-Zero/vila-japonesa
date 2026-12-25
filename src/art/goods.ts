import { ball, block, oval, rod, roof, stem, type DetailType } from './detail-kit';
import { darker } from './raster';
import { disc, ellipsoid, type Vec } from './solids';

/** Mais produtos gigantes de telhado: cada loja se reconhece de longe pelo seu. */
export const GOODS = {
  giant_sushi: roof(({ a, b, z, size, color }) => [
    block([a - 11 * size, b - 7 * size, z - 1], [a + 11 * size, b + 7 * size, z + 1.5], 'wood'),
    oval([a, b, z + 5 * size], [10 * size, 5.5 * size, 4.5 * size], 'white', (p, _, tone) =>
      Math.sin(p[0] * 2.3 + p[2]) * Math.sin(p[1] * 2.1 + p[2] * 2) > 0.7
        ? { tone: darker(tone) }
        : { tone },
    ),
    {
      solid: ellipsoid([a, b, z + 6 * size], [11.5 * size, 6 * size, 6.5 * size], z + 7.5 * size),
      material: color ?? 'orange',
      paint: (p, _, tone) =>
        (p[0] - a + p[1] * 0.4 + 90) % (4.5 * size) < 1.2 ? { color: 'creamLight' } : { tone },
    },
    {
      solid: ellipsoid([a, b, z + 5.6 * size], [12 * size, 6.4 * size, 7.2 * size], z + 1),
      material: 'dark',
      paint: (p, _, tone) => (Math.abs(p[0] - a) < 2.2 * size ? { tone } : null),
    },
  ]),
  giant_gamepad: roof(({ a, b, z, size, color }) => {
    const y = z + 9 * size;
    const paint = (p: Vec, n: Vec, tone: 0 | 1 | 2) => {
      if (n[1] <= 0) return { tone };
      const [u, v] = [(p[0] - a) / size, (p[2] - y) / size];
      const isPad =
        (Math.abs(u + 8) < 1.2 && Math.abs(v - 1) < 3.4) ||
        (Math.abs(u + 8) < 3.4 && Math.abs(v - 1) < 1.2);
      if (isPad) return { color: 'ink' as const };
      const buttons = [
        [8, 4, 'red'],
        [8, -2, 'yellow'],
        [5, 1, 'blue'],
        [11, 1, 'greenLight'],
      ] as const;
      for (const [bu, bv, hue] of buttons)
        if (Math.hypot(u - bu, v - bv) < 1.5) return { color: hue, glow: hue };
      return Math.abs(v - 1) < 0.9 && Math.abs(u) < 2 ? { color: 'steel' as const } : { tone };
    };
    const shell = color ?? 'white';
    return [
      stem(a, b, z - 1, y, 2, 'gray'),
      block(
        [a - 8 * size, b - 2, y - 4 * size],
        [a + 8 * size, b + 2.4, y + 6 * size],
        shell,
        paint,
      ),
      { solid: disc([a - 9 * size, b, y], 7 * size, 5, 'b'), material: shell, paint },
      { solid: disc([a + 9 * size, b, y], 7 * size, 5, 'b'), material: shell, paint },
    ];
  }),
  /** Prato de antena parabólica virado para a frente. */
  dish: roof(({ a, b, z, size, color }) => {
    const r = 7 * size;
    const middle = z + r + 3;
    return [
      ...rod([a, b - 2, z - 1], [a, b, middle], 1.3, 'gray'),
      {
        solid: ellipsoid([a, b, middle], [r, 2.5, r]),
        material: color ?? 'white',
        paint: (p, n, tone) => {
          const reach = Math.hypot(p[0] - a, p[2] - middle) / r;
          return n[1] > 0 ? { tone: reach > 0.85 ? 0 : reach > 0.4 ? 1 : 2 } : { tone };
        },
      },
      ...rod([a, b + 2, middle], [a, b + 7 * size, middle], 0.7, 'gray'),
      ball([a, b + 7 * size, middle], 1.5 * size, 'red'),
    ];
  }),
  /** Tela enorme, com um pôr do sol passando. */
  big_screen: roof(({ a, b, z, size, color }) => {
    const [w, h] = [22 * size, 24 * size];
    const base = z + 6;
    return [
      ...[-0.7, 0, 0.7].map((side) =>
        block([a + side * w - 1.5, b - 3, z - 1], [a + side * w + 1.5, b, base], 'dark'),
      ),
      block([a - w, b - 3, base], [a + w, b, base + h], color ?? 'dark', (p, n, tone) => {
        if (n[1] < 0.5) return { tone };
        const [u, v] = [(p[0] - a) / size, (p[2] - base) / size];
        if (Math.abs(u) > 20.5 || v < 1.5 || v > 22.5) return { tone: 1 };
        const isSun = Math.hypot(u, v - 9) < 6;
        if (v < 9)
          return (v + Math.floor(u / 3)) % 3 < 1 && Math.abs(u) < 7
            ? { color: 'yellowLight', glow: 'yellowLight' }
            : { color: 'blue', glow: 'blue' };
        if (isSun) return { color: 'yellowLight', glow: 'white' };
        const hill = 9 + 5 * Math.max(0, Math.sin(u / 4 + 2)) * (Math.abs(u) > 8 ? 1 : 0);
        return v < hill
          ? { color: 'purple', glow: 'purple' }
          : v < 16
            ? { color: 'orangeLight', glow: 'orangeLight' }
            : { color: 'pink', glow: 'pink' };
      }),
    ];
  }),
} satisfies Record<string, DetailType>;
