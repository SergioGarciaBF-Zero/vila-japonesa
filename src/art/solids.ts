/**
 * Formas usadas para compor os sprites. São só contas: o resultado é sempre uma imagem 2D.
 *
 * Eixos, em pixels lógicos: `a` cresce com a coluna, `b` com a linha e `z` para cima.
 * Um tile mede 16 em `a` e em `b`. Na tela: x = a - b, y = (a + b) / 2 - z.
 */
export type Vec = readonly [a: number, b: number, z: number];

/** Trecho de uma reta dentro da forma. `normal` é a da saída, a face que o jogador vê. */
export interface Span {
  readonly enter: number;
  readonly exit: number;
  readonly normal: Vec;
}

export interface Solid {
  readonly min: Vec;
  readonly max: Vec;
  span(origin: Vec, direction: Vec): Span | null;
}

type SpanFunction = (origin: Vec, direction: Vec) => Span | null;

const UP: Vec = [0, 0, 1];
const EVERYTHING: Span = { enter: -Infinity, exit: Infinity, normal: UP };

/** Semiespaço dos pontos com normal · p <= limit. */
function halfSpace(normal: Vec, limit: number): SpanFunction {
  return (o, d) => {
    const speed = normal[0] * d[0] + normal[1] * d[1] + normal[2] * d[2];
    const distance = limit - (normal[0] * o[0] + normal[1] * o[1] + normal[2] * o[2]);
    if (Math.abs(speed) < 1e-9) return distance >= 0 ? EVERYTHING : null;
    const t = distance / speed;
    return speed > 0
      ? { enter: -Infinity, exit: t, normal }
      : { enter: t, exit: Infinity, normal: UP };
  };
}

function intersect(min: Vec, max: Vec, parts: readonly SpanFunction[]): Solid {
  return {
    min,
    max,
    span(origin, direction) {
      let { enter, exit, normal } = EVERYTHING;
      for (const part of parts) {
        const span = part(origin, direction);
        if (!span) return null;
        if (span.enter > enter) enter = span.enter;
        if (span.exit < exit) ({ exit, normal } = span);
        if (enter >= exit) return null;
      }
      return { enter, exit, normal };
    },
  };
}

const AXES = [0, 1, 2] as const;
const FACES: readonly (readonly [low: Vec, high: Vec])[] = [
  [
    [-1, 0, 0],
    [1, 0, 0],
  ],
  [
    [0, -1, 0],
    [0, 1, 0],
  ],
  [[0, 0, -1], UP],
];

/** Dentro da caixa. Quase todo pixel passa por aqui, então as seis faces saem de uma vez. */
function limits(min: Vec, max: Vec): SpanFunction[] {
  return [
    (o, d) => {
      let enter = -Infinity;
      let exit = Infinity;
      let normal = UP;
      for (const axis of AXES) {
        const speed = d[axis];
        if (Math.abs(speed) < 1e-9) {
          if (o[axis] < min[axis] || o[axis] > max[axis]) return null;
          continue;
        }
        const isForward = speed > 0;
        const near = ((isForward ? min[axis] : max[axis]) - o[axis]) / speed;
        const far = ((isForward ? max[axis] : min[axis]) - o[axis]) / speed;
        if (near > enter) enter = near;
        if (far < exit) {
          exit = far;
          normal = FACES[axis]?.[isForward ? 1 : 0] ?? UP;
        }
        if (enter >= exit) return null;
      }
      return { enter, exit, normal };
    },
  ];
}

export function box(min: Vec, max: Vec): Solid {
  return intersect(min, max, limits(min, max));
}

/** Rampas que sobem das bordas para o centro. `runA`/`runB` são o avanço horizontal até o topo. */
function slopes(min: Vec, max: Vec, runA: number, runB: number): SpanFunction[] {
  const rise = max[2] - min[2];
  const result: SpanFunction[] = [];
  if (runA > 0) {
    const k = rise / runA;
    result.push(halfSpace([k, 0, 1], min[2] + k * max[0]));
    result.push(halfSpace([-k, 0, 1], min[2] - k * min[0]));
  }
  if (runB > 0) {
    const k = rise / runB;
    result.push(halfSpace([0, k, 1], min[2] + k * max[1]));
    result.push(halfSpace([0, -k, 1], min[2] - k * min[1]));
  }
  return result;
}

/** Telhado de duas águas, com a cumeeira ao longo de `ridge`. */
export function gable(min: Vec, max: Vec, ridge: 'a' | 'b'): Solid {
  const runA = ridge === 'b' ? (max[0] - min[0]) / 2 : 0;
  const runB = ridge === 'a' ? (max[1] - min[1]) / 2 : 0;
  return intersect(min, max, [...limits(min, max), ...slopes(min, max, runA, runB)]);
}

/** Telhado de quatro águas; vira pirâmide quando a base é quadrada. */
export function hip(min: Vec, max: Vec): Solid {
  const run = Math.min(max[0] - min[0], max[1] - min[1]) / 2;
  return intersect(min, max, [...limits(min, max), ...slopes(min, max, run, run)]);
}

/** Tronco de pirâmide: quatro lados inclinados e topo plano. */
export function taper(min: Vec, max: Vec, inset: number): Solid {
  return intersect(min, max, [...limits(min, max), ...slopes(min, max, inset, inset)]);
}

/** Telhado de uma água: alto em `a` menor, desce até `min[2]` em `a` maior. */
export function wedge(min: Vec, max: Vec): Solid {
  const k = (max[2] - min[2]) / (max[0] - min[0]);
  return intersect(min, max, [...limits(min, max), halfSpace([k, 0, 1], min[2] + k * max[0])]);
}

/** Telhado de celeiro: íngreme embaixo e suave em cima. */
export function gambrel(min: Vec, max: Vec, ridge: 'a' | 'b'): Solid {
  const axis = ridge === 'a' ? 1 : 0;
  const run = (max[axis] - min[axis]) / 2;
  const rise = max[2] - min[2];
  const plane = (steepness: number, base: number, side: 1 | -1): SpanFunction => {
    const normal: Vec = axis === 0 ? [side * steepness, 0, 1] : [0, side * steepness, 1];
    return halfSpace(normal, base + side * steepness * (side === 1 ? max[axis] : min[axis]));
  };
  const steep = (rise * 0.65) / (run * 0.3);
  const soft = (rise * 0.35) / (run * 0.7);
  const softBase = min[2] + rise - soft * run;
  return intersect(min, max, [
    ...limits(min, max),
    plane(steep, min[2], 1),
    plane(steep, min[2], -1),
    plane(soft, softBase, 1),
    plane(soft, softBase, -1),
  ]);
}

/** Placa inclinada, como um toldo: desce na direção de `toward`. */
export function awning(min: Vec, max: Vec, toward: 'a' | 'b', thickness: number): Solid {
  const axis = toward === 'a' ? 0 : 1;
  const k = (max[2] - min[2] - thickness) / (max[axis] - min[axis]);
  const normal: Vec = axis === 0 ? [k, 0, 1] : [0, k, 1];
  const top = max[2] + k * min[axis];
  return intersect(min, max, [
    ...limits(min, max),
    halfSpace(normal, top),
    halfSpace([-normal[0], -normal[1], -1], -(top - thickness)),
  ]);
}

function quadraticRoots(qa: number, qb: number, qc: number): [number, number] | null {
  const discriminant = qb * qb - qa * qc;
  if (discriminant < 0) return null;
  const root = Math.sqrt(discriminant);
  const first = (-qb - root) / qa;
  const second = (-qb + root) / qa;
  return first < second ? [first, second] : [second, first];
}

function pointAt(o: Vec, d: Vec, t: number): Vec {
  return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
}

export function ellipsoid(center: Vec, radii: Vec, fromZ = center[2] - radii[2]): Solid {
  const surface: SpanFunction = (o, d) => {
    let qa = 0;
    let qb = 0;
    let qc = -1;
    for (const i of [0, 1, 2] as const) {
      const speed = d[i] / radii[i];
      const offset = (o[i] - center[i]) / radii[i];
      qa += speed * speed;
      qb += speed * offset;
      qc += offset * offset;
    }
    const roots = quadraticRoots(qa, qb, qc);
    if (!roots) return null;
    const p = pointAt(o, d, roots[1]);
    const normal: Vec = [
      (p[0] - center[0]) / radii[0] ** 2,
      (p[1] - center[1]) / radii[1] ** 2,
      (p[2] - center[2]) / radii[2] ** 2,
    ];
    return { enter: roots[0], exit: roots[1], normal };
  };
  const min: Vec = [center[0] - radii[0], center[1] - radii[1], fromZ];
  const max: Vec = [center[0] + radii[0], center[1] + radii[1], center[2] + radii[2]];
  return intersect(min, max, [surface, halfSpace([0, 0, -1], -fromZ)]);
}

/**
 * Cilindro ou cone vertical, com raio `bottom` em `z0` e `top` em `z1`.
 * Raios diferentes formam cones, vasos e casquinhas.
 */
export function column(
  center: readonly [number, number],
  bottom: number,
  top: number,
  z0: number,
  z1: number,
): Solid {
  // Raio na altura z: r(z) = bottom + k (z - z0).
  const k = (top - bottom) / (z1 - z0);
  const side: SpanFunction = (o, d) => {
    const da = o[0] - center[0];
    const db = o[1] - center[1];
    const r = bottom + k * (o[2] - z0);
    const slope = k * d[2];
    const qa = d[0] ** 2 + d[1] ** 2 - slope ** 2;
    const qb = d[0] * da + d[1] * db - slope * r;
    const qc = da ** 2 + db ** 2 - r ** 2;
    const normalAt = (t: number): Vec => {
      const p = pointAt(o, d, t);
      const radius = Math.max(1e-6, bottom + k * (p[2] - z0));
      return [(p[0] - center[0]) / radius, (p[1] - center[1]) / radius, -k];
    };
    if (Math.abs(qa) < 1e-9) return null;
    const roots = quadraticRoots(qa, qb, qc);
    if (!roots) return qa > 0 ? null : EVERYTHING;
    if (qa > 0) return { enter: roots[0], exit: roots[1], normal: normalAt(roots[1]) };
    // Reta mais íngreme que o cone: ela só fica dentro de um dos lados do vértice.
    return k < 0
      ? { enter: -Infinity, exit: roots[0], normal: normalAt(roots[0]) }
      : { enter: roots[1], exit: Infinity, normal: UP };
  };
  const radius = Math.max(bottom, top);
  const min: Vec = [center[0] - radius, center[1] - radius, z0];
  const max: Vec = [center[0] + radius, center[1] + radius, z1];
  return intersect(min, max, [side, halfSpace([0, 0, 1], z1), halfSpace([0, 0, -1], -z0)]);
}

/**
 * Cilindro deitado, como uma roda em pé virada para `facing`. Com furos na pintura, vira
 * roda-gigante, alça ou anel.
 */
export function disc(center: Vec, radius: number, thickness: number, facing: 'a' | 'b'): Solid {
  const axis = facing === 'a' ? 0 : 1;
  const flat = axis === 0 ? 1 : 0;
  const side: SpanFunction = (o, d) => {
    const du = o[flat] - center[flat];
    const dz = o[2] - center[2];
    const roots = quadraticRoots(
      d[flat] ** 2 + d[2] ** 2,
      d[flat] * du + d[2] * dz,
      du ** 2 + dz ** 2 - radius ** 2,
    );
    if (!roots) return null;
    const p = pointAt(o, d, roots[1]);
    const across = p[flat] - center[flat];
    const normal: Vec = axis === 0 ? [0, across, p[2] - center[2]] : [across, 0, p[2] - center[2]];
    return { enter: roots[0], exit: roots[1], normal };
  };
  const half = (i: 0 | 1 | 2): number => (i === axis ? thickness / 2 : radius);
  const min: Vec = [center[0] - half(0), center[1] - half(1), center[2] - half(2)];
  const max: Vec = [center[0] + half(0), center[1] + half(1), center[2] + half(2)];
  return intersect(min, max, [side, ...limits(min, max)]);
}

/** Abóbada: telhado curvo como um túnel, com o eixo ao longo de `ridge`. */
export function vault(min: Vec, max: Vec, ridge: 'a' | 'b'): Solid {
  const center: Vec = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, min[2]];
  // Um elipsoide compridíssimo é, no trecho usado, um cilindro.
  const long = 1e5;
  const radii: Vec = [
    ridge === 'a' ? long : (max[0] - min[0]) / 2,
    ridge === 'b' ? long : (max[1] - min[1]) / 2,
    max[2] - min[2],
  ];
  const curve = ellipsoid(center, radii);
  return intersect(min, max, [(o, d) => curve.span(o, d), ...limits(min, max)]);
}

/** Resolve onde a linha de visão encosta em uma forma oca; `null` se ela passa direto. */
function hollow(
  min: Vec,
  max: Vec,
  hit: (o: Vec, d: Vec) => { readonly t: number; readonly normal: Vec } | null,
): Solid {
  return {
    min,
    max,
    span(o, d) {
      const found = hit(o, d);
      return found && { enter: -Infinity, exit: found.t, normal: found.normal };
    },
  };
}

/** Arquibancada redonda: por fora um cilindro, por dentro uma descida até o campo. */
export function bowl(
  center: readonly [number, number],
  outer: number,
  rim: number,
  field: number,
  z0: number,
  z1: number,
): Solid {
  const outside = column(center, outer * 0.94, outer, z0, z1);
  return hollow(outside.min, outside.max, (o, d) => {
    const span = outside.span(o, d);
    if (!span) return null;
    const reach = (p: Vec): number => Math.hypot(p[0] - center[0], p[1] - center[1]);
    if (span.normal[2] < 1 || reach(pointAt(o, d, span.exit)) > rim) {
      return { t: span.exit, normal: span.normal };
    }
    // Entrou pela boca: desce até tocar o campo ou os degraus do outro lado.
    for (let t = span.exit; ; t -= 0.25) {
      const p = pointAt(o, d, t);
      if (p[2] <= z0 + 1) return { t, normal: UP };
      if (reach(p) > field + ((rim - field) * (p[2] - z0)) / (z1 - z0)) {
        return { t, normal: [(center[0] - p[0]) / rim, (center[1] - p[1]) / rim, 0.7] };
      }
    }
  });
}

/**
 * Meia cúpula aberta para quem olha (`a` e `b` crescentes), como uma concha acústica.
 * `stretch` alonga a altura.
 */
export function shell(center: Vec, radius: number, stretch: number): Solid {
  const [ca, cb, cz] = center;
  return hollow(
    [ca - radius, cb - radius, cz],
    [ca + radius, cb + radius, cz + radius * stretch],
    (o, d) => {
      const oc: Vec = [o[0] - ca, o[1] - cb, (o[2] - cz) / stretch];
      const up = d[2] / stretch;
      const roots = quadraticRoots(
        d[0] ** 2 + d[1] ** 2 + up ** 2,
        d[0] * oc[0] + d[1] * oc[1] + up * oc[2],
        oc[0] ** 2 + oc[1] ** 2 + oc[2] ** 2 - radius ** 2,
      );
      if (!roots) return null;
      for (const [t, side] of [
        [roots[1], 1],
        [roots[0], -1],
      ] as const) {
        const p = pointAt(o, d, t);
        if (p[0] - ca + p[1] - cb > 0 || p[2] < cz) continue;
        return {
          t,
          normal: [
            ((p[0] - ca) * side) / radius,
            ((p[1] - cb) * side) / radius,
            ((p[2] - cz) * side) / (radius * stretch ** 2),
          ],
        };
      }
      return null;
    },
  );
}

/** Placa vertical fina, virada para `facing`. Serve de base para rodas, placas e cercas. */
export function panel(min: Vec, max: Vec, facing: 'a' | 'b'): Solid {
  const axis = facing === 'a' ? 0 : 1;
  const flatMin: Vec = axis === 0 ? [max[0] - 1, min[1], min[2]] : [min[0], max[1] - 1, min[2]];
  return box(flatMin, max);
}

/**
 * Relevo: tudo o que fica abaixo de `height`, dentro da caixa. Serve para telhados curvos,
 * morros e montanhas, que as formas simples não fazem.
 */
export function heightfield(min: Vec, max: Vec, height: (a: number, b: number) => number): Solid {
  const bounds = box(min, max);
  return {
    min,
    max,
    span(o, d) {
      const span = bounds.span(o, d);
      if (!span) return null;
      const isInside = (t: number): boolean => {
        const p = pointAt(o, d, t);
        return p[2] <= height(p[0], p[1]);
      };
      if (isInside(span.exit - 1e-4)) return span;
      // Vem de fora para dentro até encostar no chão do relevo e depois refina o ponto.
      const step = 0.7;
      let near = span.exit;
      let far = near - step;
      while (far > span.enter && !isInside(far)) {
        near = far;
        far -= step;
      }
      if (far <= span.enter) {
        far = span.enter + 1e-4;
        if (far >= near || !isInside(far)) return null;
      }
      for (let i = 0; i < 5; i++) {
        const middle = (near + far) / 2;
        if (isInside(middle)) far = middle;
        else near = middle;
      }
      const [a, b] = pointAt(o, d, far);
      const reach = 0.4;
      const slope = (da: number, db: number): number =>
        (height(a - da, b - db) - height(a + da, b + db)) / (2 * reach);
      return { enter: span.enter, exit: far, normal: [slope(reach, 0), slope(0, reach), 1] };
    },
  };
}

/**
 * Leva um ponto para a área girada 90 graus para a direita (vista de cima). `depth` é a
 * profundidade antes do giro, que passa a ser a largura.
 */
export function turnPoint([a, b, z]: Vec, depth: number): Vec {
  return [depth - b, a, z];
}

/** O caminho de volta de um ponto, para pintar a forma com as medidas originais. */
export function unturnPoint([a, b, z]: Vec, depth: number): Vec {
  return [b, depth - a, z];
}

/** Direções e normais giram sem o deslocamento. */
export const turnVector = ([a, b, z]: Vec): Vec => [-b, a, z];
export const unturnVector = ([a, b, z]: Vec): Vec => [b, -a, z];

/** A forma girada 90 graus para a direita dentro de uma área com `depth` de profundidade. */
export function turnSolid(solid: Solid, depth: number): Solid {
  const { min, max } = solid;
  return {
    min: [depth - max[1], min[0], min[2]],
    max: [depth - min[1], max[0], max[2]],
    span(origin, direction) {
      const span = solid.span(unturnPoint(origin, depth), unturnVector(direction));
      return span && { ...span, normal: turnVector(span.normal) };
    },
  };
}
