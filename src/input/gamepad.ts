import { BUTTON_INDEX, stickVector, type PadButton, type PadDirection } from '../core/gamepad';
import type { Point } from '../iso/coords';

export interface PadReading {
  readonly down: ReadonlySet<PadButton | PadDirection>;
  readonly leftStick: Point;
  readonly rightStick: Point;
}

/** Vários controles ligados valem como um só. */
function read(pads: readonly Gamepad[]): PadReading {
  const down = new Set<PadButton>();
  let leftStick: Point = { x: 0, y: 0 };
  let rightStick: Point = { x: 0, y: 0 };
  const stronger = (a: Point, b: Point): Point =>
    Math.hypot(b.x, b.y) > Math.hypot(a.x, a.y) ? b : a;
  for (const { buttons, axes } of pads) {
    for (const [name, index] of Object.entries(BUTTON_INDEX) as [PadButton, number][]) {
      if (buttons[index]?.pressed) down.add(name);
    }
    leftStick = stronger(leftStick, stickVector(axes[0] ?? 0, axes[1] ?? 0));
    rightStick = stronger(rightStick, stickVector(axes[2] ?? 0, axes[3] ?? 0));
  }
  return { down, leftStick, rightStick };
}

/**
 * Lê o controle a cada quadro, só enquanto há um ligado. O navegador apenas o mostra depois que
 * um botão é apertado nele.
 */
export function attachGamepad(
  onFrame: (reading: PadReading, time: number) => void,
  onConnect: () => void,
): void {
  if (!('getGamepads' in navigator)) return;
  let request = 0;
  const connected = (): Gamepad[] => navigator.getGamepads().filter((pad) => pad !== null);

  const poll = (time: number): void => {
    const pads = connected();
    // O último quadro, sem controles, solta o que estava apertado.
    onFrame(read(pads), time);
    request = pads.length > 0 ? requestAnimationFrame(poll) : 0;
  };
  const start = (): void => {
    if (request === 0) request = requestAnimationFrame(poll);
  };

  window.addEventListener('gamepadconnected', () => {
    onConnect();
    start();
  });
  if (connected().length > 0) start();
}
