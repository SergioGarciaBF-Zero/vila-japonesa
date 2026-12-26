/** Regras do controle (joystick), sem tocar no navegador. */
import type { Point } from '../iso/coords';
import type { ShortcutId } from './shortcuts';

export type PadDirection = 'up' | 'down' | 'left' | 'right';
export type PadButton =
  'a' | 'b' | 'x' | 'y' | 'lb' | 'rb' | 'lt' | 'rt' | 'view' | 'menu' | 'r3' | PadDirection;

/** Posição de cada botão no mapeamento "standard" da Gamepad API. Os nomes são os do Xbox. */
export const BUTTON_INDEX: Readonly<Record<PadButton, number>> = {
  a: 0,
  b: 1,
  x: 2,
  y: 3,
  lb: 4,
  rb: 5,
  lt: 6,
  rt: 7,
  view: 8,
  menu: 9,
  r3: 11,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
};

/** Botões do controle que fazem direto o mesmo que um botão da tela. */
export const SHORTCUT_BUTTONS: Readonly<Partial<Record<PadButton, ShortcutId>>> = {
  x: 'hover-collect',
  y: 'build',
  view: 'roads',
  r3: 'buttons',
};

/** A marca que um botão da tela mostra para quem joga com controle. */
export type PadHint = 'A' | 'B' | 'X' | 'Y' | 'R3' | 'View' | 'Menu';

const SHORTCUT_HINTS: Readonly<Partial<Record<ShortcutId, PadHint>>> = {
  'hover-collect': 'X',
  build: 'Y',
  roads: 'View',
  buttons: 'R3',
};

/** Sem botão próprio, o atalho está na barra de baixo, que o LB e o RB percorrem. */
export function shortcutHint(id: ShortcutId): PadHint | undefined {
  return SHORTCUT_HINTS[id];
}

export const DIRECTION_BUTTONS: readonly PadDirection[] = ['up', 'down', 'left', 'right'];

/** Analógicos parados não voltam exatamente ao zero. */
const DEAD_ZONE = 0.2;
/** Inclinação a partir da qual o analógico vale como um toque no direcional. */
const STICK_PRESS = 0.6;
const REPEAT_DELAY_MS = 400;
const REPEAT_MS = 150;

/** Inclinação do analógico, de 0 a 1, já descontada a zona morta. */
export function stickVector(x: number, y: number): Point {
  const length = Math.hypot(x, y);
  if (length <= DEAD_ZONE) return { x: 0, y: 0 };
  const scale = Math.min(1, (length - DEAD_ZONE) / (1 - DEAD_ZONE)) / length;
  return { x: x * scale, y: y * scale };
}

export function stickDirection({ x, y }: Point): PadDirection | null {
  if (Math.hypot(x, y) < STICK_PRESS) return null;
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? 'right' : 'left';
  return y > 0 ? 'down' : 'up';
}

export interface PadChanges {
  /** Botões apertados agora; um direcional segurado se repete aqui. */
  readonly pressed: readonly PadButton[];
  readonly released: readonly PadButton[];
}

/** Compara os botões de um quadro com os do anterior. */
export function createPadTracker(): (down: ReadonlySet<PadButton>, now: number) => PadChanges {
  /** Botão segurado e a hora da próxima repetição. */
  const held = new Map<PadButton, number>();
  return (down, now) => {
    const pressed: PadButton[] = [];
    const released: PadButton[] = [];
    for (const button of held.keys()) {
      if (down.has(button)) continue;
      held.delete(button);
      released.push(button);
    }
    for (const button of down) {
      const repeatAt = held.get(button);
      if (repeatAt === undefined) {
        held.set(button, now + REPEAT_DELAY_MS);
        pressed.push(button);
      } else if (now >= repeatAt && (DIRECTION_BUTTONS as readonly string[]).includes(button)) {
        held.set(button, now + REPEAT_MS);
        pressed.push(button);
      }
    }
    return { pressed, released };
  };
}

/** Parte de cada lado da tela onde o cursor não entra: ali ficam os contadores e os botões. */
const CURSOR_MARGIN_X = 0.1;
const CURSOR_MARGIN_Y = 0.2;

export interface CursorMove {
  readonly cursor: Point;
  /** O que passou do limite: o mapa anda essa distância. */
  readonly overflow: Point;
}

/** Move o cursor do controle por uma tela de `width` x `height`. */
export function moveCursor(
  from: Point,
  delta: Point,
  { width, height }: { readonly width: number; readonly height: number },
): CursorMove {
  const limit = (value: number, size: number, margin: number): number =>
    Math.min(size * (1 - margin), Math.max(size * margin, value));
  const target = { x: from.x + delta.x, y: from.y + delta.y };
  const cursor = {
    x: limit(target.x, width, CURSOR_MARGIN_X),
    y: limit(target.y, height, CURSOR_MARGIN_Y),
  };
  return { cursor, overflow: { x: target.x - cursor.x, y: target.y - cursor.y } };
}

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** Espaço entre dois intervalos; 0 quando eles se cruzam. */
function gap(startA: number, endA: number, startB: number, endB: number): number {
  return Math.max(0, startB - endA, startA - endB);
}

/** O botão mais próximo de `from` em uma direção, pelo índice em `boxes`; -1 se não houver. */
export function nextInDirection(from: Box, boxes: readonly Box[], direction: PadDirection): number {
  const isVertical = direction === 'up' || direction === 'down';
  const sign = direction === 'down' || direction === 'right' ? 1 : -1;
  const centerX = (box: Box): number => (box.left + box.right) / 2;
  const centerY = (box: Box): number => (box.top + box.bottom) / 2;
  let best = -1;
  let bestScore = Infinity;
  boxes.forEach((box, i) => {
    const dx = centerX(box) - centerX(from);
    const dy = centerY(box) - centerY(from);
    const ahead = (isVertical ? dy : dx) * sign;
    if (ahead <= 1) return;
    const aside = isVertical
      ? gap(from.left, from.right, box.left, box.right)
      : gap(from.top, from.bottom, box.top, box.bottom);
    // Quem está em frente ganha de quem está mais perto, mas de lado.
    const score = ahead + aside * 4 + Math.abs(isVertical ? dx : dy) / 10;
    if (score >= bestScore) return;
    best = i;
    bestScore = score;
  });
  return best;
}
