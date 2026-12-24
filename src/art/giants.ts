import { ball, block, oval, roof, stem, type DetailType } from './detail-kit';
import { column, disc, ellipsoid, type Vec } from './solids';

/** Enfeites enormes de telhado: dizem de longe o que a loja vende. */
export const GIANTS = {
  giant_fruit: roof(({ a, b, z, size, color }) => {
    const radius = 8 * size;
    const center: Vec = [a, b, z + radius - 2];
    return [
      ball(center, radius, color ?? 'orange', (_, normal, tone) => {
        const length = Math.hypot(...normal);
        const shine = (normal[1] - normal[0] + normal[2] * 1.6) / length;
        return shine > 2.02 ? { color: 'white' } : { tone };
      }),
      stem(a, b, center[2] + radius - 1, center[2] + radius + 3, 0.9, 'wood'),
      {
        solid: ellipsoid([a - 1, b + 4, center[2] + radius + 1], [2, 4, 1.5]),
        material: 'leaf',
      },
    ];
  }),
  giant_cone: roof(({ a, b, z, size, color }) => {
    const r = 6.5 * size;
    const rim = z + 14 * size;
    return [
      {
        solid: column([a, b], 1, r, z - 2, rim),
        material: 'straw',
        paint: (p, _, tone) => {
          const waffle = Math.floor(p[0] - p[1] + 40 + p[2]) % 5 === 0;
          const cross = Math.floor(p[0] - p[1] + 200 - p[2]) % 5 === 0;
          return waffle || cross ? { color: 'amber' } : { tone: Math.min(1, tone) as 0 | 1 };
        },
      },
      { solid: ellipsoid([a, b, rim + 2], [r + 1.5, r + 1.5, r]), material: color ?? 'pink' },
      { solid: ellipsoid([a, b, rim + 2 + r], [r - 0.5, r - 0.5, r - 1]), material: 'cream' },
      ball([a, b, rim + 2 + r * 2], 2.2 * size, 'red'),
    ];
  }),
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
  bread_sign: roof(({ a, b, z, size }) => [
    stem(a - 5 * size, b, z - 2, z + 4, 0.8, 'wood'),
    stem(a + 5 * size, b, z - 2, z + 4, 0.8, 'wood'),
    oval([a, b, z + 7 * size], [11 * size, 5 * size, 5 * size], 'orange', (p, normal, tone) => {
      const cut = (((p[0] - a) * 0.9 + (p[1] - b) * 0.5 + 60) / size) % 6;
      if (normal[2] > 0 && cut < 1.8 && Math.abs(p[0] - a) < 8 * size)
        return { color: 'creamLight' };
      return { material: tone === 2 ? 'orange' : 'straw', tone: tone === 0 ? 1 : 2 };
    }),
  ]),
  giant_cup: {
    vent: ({ a, b, z, size }) => [a, b, z + 13 * size],
    ...roof(({ a, b, z, size, color }) => {
      const r = 7 * size;
      const top = z + 12 * size;
      return [
        { solid: column([a, b], r + 3, r + 4, z - 1, z + 1.5), material: 'white' },
        {
          solid: disc([a + r + 2, b, z + 7 * size], 4.5 * size, 2, 'b'),
          material: color ?? 'red',
          paint: (p, _, tone) =>
            Math.hypot(p[0] - a - r - 2, p[2] - z - 7 * size) < 2.4 * size ? null : { tone },
        },
        {
          solid: column([a, b], r * 0.65, r, z + 1.5, top),
          material: color ?? 'red',
          paint: (p, normal, tone) => {
            if (normal[2] > 0.5) {
              return Math.hypot(p[0] - a, p[1] - b) > r - 1.5
                ? { color: 'white' }
                : { color: 'wood' };
            }
            return Math.abs(p[2] - z - 7 * size) < 1.5 ? { material: 'white', tone } : { tone };
          },
        },
      ];
    }),
  },
  giant_pizza: roof(({ a, b, z, size }) => {
    const r = 11 * size;
    const top = z + 9 * size;
    const toppings = [
      [-0.5, -0.2],
      [-0.2, -0.55],
      [-0.1, 0.05],
      [-0.45, 0.4],
      [0.05, 0.6],
      [0.4, -0.45],
      [0.6, 0.02],
    ] as const;
    return [
      stem(a, b, z - 1, top - 3, 2, 'gray'),
      {
        solid: column([a, b], r, r, top - 3, top),
        material: 'orange',
        paint: (p, normal, tone) => {
          const da = (p[0] - a) / r;
          const db = (p[1] - b) / r;
          const reach = Math.hypot(da, db);
          const angle = Math.atan2(db, da);
          // Falta uma fatia na frente.
          if (angle > 0.5 && angle < 1.15 && reach > 0.08) return null;
          if (normal[2] < 0.5) return { tone };
          if (reach > 0.84) return { color: 'orange' };
          if (reach > 0.74) return { color: 'red' };
          const isTopping = toppings.some(([ta, tb]) => Math.hypot(da - ta, db - tb) < 0.17);
          return { color: isTopping ? 'red' : 'yellowLight' };
        },
      },
    ];
  }),
  giant_popcorn: roof(({ a, b, z, size }) => {
    const r = 7 * size;
    const top = z + 15 * size;
    const puffs = [
      [0, 0, 4],
      [5, 0, 1],
      [-5, 0, 1],
      [0, 5, 1],
      [0, -5, 1],
      [3.5, 3.5, 2],
      [-3.5, 3.5, 2],
      [3.5, -3.5, 2],
    ] as const;
    return [
      {
        solid: column([a, b], r * 0.7, r, z - 1, top),
        material: 'red',
        paint: (p, _, tone) =>
          Math.floor((Math.atan2(p[1] - b, p[0] - a) / Math.PI + 1) * 7) % 2 === 0
            ? { tone }
            : { material: 'white', tone },
      },
      ...puffs.map(([da, db, dz], i) =>
        ball(
          [a + da * size, b + db * size, top + dz * size],
          3.4 * size,
          i % 3 === 0 ? 'cream' : 'yellow',
          (_, __, tone) => ({ tone: tone === 2 ? 1 : 0 }),
        ),
      ),
    ];
  }),
  giant_fish: roof(({ a, b, z, size, color }) => {
    const body: Vec = [a - 2 * size, b, z + 9 * size];
    return [
      stem(a, b, z - 1, z + 4 * size, 1, 'gray'),
      oval([a + 11 * size, b, z + 12 * size], [3 * size, 1.5, 5 * size], color ?? 'orange'),
      oval([a + 11 * size, b, z + 6 * size], [3 * size, 1.5, 5 * size], color ?? 'orange'),
      oval([a - size, b, z + 16.5 * size], [5 * size, 1.2, 3 * size], color ?? 'orange'),
      oval(body, [11 * size, 4 * size, 7.5 * size], color ?? 'orange', (p, normal, tone) => {
        const u = (p[0] - body[0]) / size;
        const v = (p[2] - body[2]) / size;
        if (normal[1] > 0) {
          const eye = Math.hypot(u + 6, v - 1.5);
          if (eye < 1) return { color: 'ink' };
          if (eye < 2.2) return { color: 'white' };
        }
        const wave = Math.sin(v / 2.5);
        if (Math.abs(u + 1.5 - wave) < 1.7 || Math.abs(u - 5.5 - wave) < 1.4) {
          return { material: 'white', tone };
        }
        return { tone };
      }),
    ];
  }),
  cloche: roof(({ a, b, z, size, color }) => {
    const r = 10 * size;
    return [
      { solid: column([a, b], r + 1, r + 2.5, z - 1, z + 2), material: color ?? 'yellow' },
      {
        solid: ellipsoid([a, b, z + 2], [r, r, r], z + 2),
        material: 'white',
        paint: (_, normal, tone) => {
          const shine = (normal[1] - normal[0] + normal[2] * 1.2) / Math.hypot(...normal);
          return shine > 1.75 ? { color: 'white' } : { material: 'gray', tone };
        },
      },
      ball([a, b, z + 3.5 + r], 2 * size, color ?? 'yellow'),
    ];
  }),
  giant_bag: roof(({ a, b, z, size, color }) => {
    const [w, d, h] = [7 * size, 4 * size, 15 * size];
    return [
      {
        solid: disc([a, b, z + h], 4.5 * size, 1.5, 'b'),
        material: 'white',
        paint: (p, _, tone) => (Math.hypot(p[0] - a, p[2] - z - h) < 2.8 * size ? null : { tone }),
      },
      block([a - w, b - d, z - 1], [a + w, b + d, z + h], color ?? 'pink', (p, normal, tone) => {
        // Um coração na frente da sacola.
        const u = Math.abs(p[0] - a) / size;
        const v = (p[2] - z - 7.5 * size) / size;
        const isHeart = Math.hypot(u - 1.6, v - 1.2) < 1.9 || (v < 1.4 && u + Math.abs(v) < 3.6);
        if (normal[1] > 0.5 && isHeart && v > -3.6) return { color: 'white' };
        return { tone };
      }),
    ];
  }),
} satisfies Record<string, DetailType>;
