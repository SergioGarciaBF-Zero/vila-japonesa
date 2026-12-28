import { noise } from './noise';
import type { ColorName } from './palette';

/** Um ponto de fogo no céu. `x` e `up` partem da boca do lançador, em pixels do mundo. */
export interface Spark {
  readonly x: number;
  readonly up: number;
  readonly color: ColorName;
  readonly alpha: number;
  /** Lado do ponto, em pixels. */
  readonly size: 1 | 2;
}

interface Kind {
  /** Cores do começo, do meio e do fim da queima. */
  readonly colors: readonly [ColorName, ColorName, ColorName];
  readonly count: number;
  readonly radius: number;
  /** Quanto as fagulhas caem até apagar, em pixels. */
  readonly fall: number;
  /** Segundos acesa. */
  readonly life: number;
  /** Pontos do rastro. */
  readonly tail: number;
}

const KINDS: readonly Kind[] = [
  // Peônia rosa.
  { colors: ['pinkLight', 'pink', 'purple'], count: 52, radius: 24, fall: 9, life: 1.5, tail: 2 },
  // Turquesa, mais aberta.
  { colors: ['tealLight', 'teal', 'blue'], count: 44, radius: 28, fall: 8, life: 1.4, tail: 3 },
  // Crisântemo, de rastros longos.
  {
    colors: ['yellowLight', 'orangeLight', 'red'],
    count: 32,
    radius: 26,
    fall: 13,
    life: 1.8,
    tail: 5,
  },
  // Salgueiro dourado, que cai como uma cortina.
  {
    colors: ['yellowLight', 'yellow', 'amber'],
    count: 28,
    radius: 22,
    fall: 30,
    life: 2.6,
    tail: 7,
  },
];

/** Lançamentos que se revezam, cada um no seu compasso, para nunca baterem juntos. */
const SLOTS = [3.7, 4.3, 5.1] as const;
const RISE_SECONDS = 1.1;
/** Intervalo entre os pontos do rastro. */
const TAIL_SECONDS = 0.07;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** Onde está e como aparece uma fagulha, `age` segundos depois do estouro. */
function burstSpark(
  kind: Kind,
  age: number,
  index: number,
  seed: number,
): { readonly x: number; readonly up: number } {
  // Pontos bem espalhados em uma esfera, vistos de frente: o meio também fica cheio.
  const depth = 1 - (2 * (index + 0.5)) / kind.count;
  const ring = Math.sqrt(1 - depth * depth);
  const angle = index * GOLDEN_ANGLE + noise(seed, 0, 61) * 7;
  const speed = 0.82 + noise(seed, index, 62) * 0.3;
  // Explode depressa e o ar segura; a gravidade vai tomando conta.
  const spread = kind.radius * speed * (1 - Math.exp(-4.2 * age));
  return {
    x: Math.cos(angle) * ring * spread,
    up: Math.sin(angle) * ring * spread - kind.fall * (age / kind.life) ** 2,
  };
}

/**
 * O céu de um lançador em um instante. A mesma hora e a mesma semente dão a mesma imagem, e cada
 * disparo sorteia o tipo, a altura e o lado.
 */
export function fireworkSparks(seconds: number, seed: number): Spark[] {
  const sparks: Spark[] = [];
  SLOTS.forEach((period, slot) => {
    const clock = seconds + slot * 1.45 + noise(seed, slot, 60) * period;
    const shot = Math.floor(clock / period);
    const time = clock - shot * period;
    const key = seed * 31 + shot * 7 + slot;
    const random = (n: number): number => noise(key, n, 63);
    const kind = KINDS[Math.floor(random(0) * KINDS.length)] ?? KINDS[0];
    if (!kind) return;
    const height = 52 + random(1) * 38;
    const drift = (random(2) - 0.5) * 48;

    if (time < RISE_SECONDS) {
      // Sobe perdendo força, com um rastro que treme.
      for (let i = 0; i < 6; i++) {
        const t = (time - i * 0.05) / RISE_SECONDS;
        if (t < 0) break;
        const climb = 1 - (1 - t) ** 2;
        sparks.push({
          x: drift * climb + Math.sin(t * 22 + slot) * 0.7 * (i ? 1 : 0),
          up: height * climb,
          color: i === 0 ? 'white' : i < 3 ? 'yellowLight' : 'orange',
          alpha: 1 - i * 0.15,
          size: i < 2 ? 2 : 1,
        });
      }
      return;
    }

    const age = time - RISE_SECONDS;
    if (age >= kind.life) return;
    const burnt = age / kind.life;
    if (age < 0.12) {
      // Clarão do estouro.
      for (let dx = -2; dx <= 2; dx += 2) {
        sparks.push({ x: drift + dx, up: height, color: 'white', alpha: 1, size: 2 });
        sparks.push({ x: drift, up: height + dx, color: 'white', alpha: 1, size: 2 });
      }
    }
    const color = kind.colors[burnt < 0.3 ? 0 : burnt < 0.68 ? 1 : 2];
    const fade = burnt < 0.55 ? 1 : 1 - (burnt - 0.55) / 0.45;
    for (let index = 0; index < kind.count; index++) {
      // No fim, as fagulhas piscam e somem uma a uma.
      const flicker = noise(index + key, Math.floor(seconds * 10), 64);
      if (burnt > 0.62 && flicker < (burnt - 0.62) * 1.8) continue;
      for (let i = 0; i <= kind.tail; i++) {
        const past = age - i * TAIL_SECONDS;
        if (past < 0) break;
        const spot = burstSpark(kind, past, index, key);
        sparks.push({
          x: drift + spot.x,
          up: height + spot.up,
          color: i === 0 && flicker > 0.9 ? 'white' : color,
          alpha: fade * (i === 0 ? 1 : 0.85 * (1 - i / (kind.tail + 1.5))),
          size: i === 0 && burnt < 0.45 ? 2 : 1,
        });
      }
    }
  });
  return sparks;
}

/** O instante mostrado na loja. */
export const FIREWORKS_STILL = { seconds: 9.4, seed: 5 };
