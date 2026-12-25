import type { Point } from '../iso/coords';

/** Distância, em pixels CSS, a partir da qual um toque vira arrasto. */
const DRAG_THRESHOLD = 6;

/** Rolagem acumulada, em pixels, que equivale a um nível de zoom. */
const WHEEL_STEP = 60;
/** Pixels por linha, para navegadores que informam a rolagem em linhas. */
const WHEEL_LINE = 20;
/** A pinça no touchpad chega como roda + Ctrl, com valores bem menores. */
const TRACKPAD_PINCH_BOOST = 6;

/** Todas as posições e distâncias são em pixels do dispositivo. */
export interface PointerHandlers {
  /**
   * Um arrasto começou nesta posição. Devolver `true` entrega o gesto à ferramenta ativa
   * (`onToolDrag` e `onToolEnd`); `false` move o mapa (`onDrag`).
   */
  onToolStart(position: Point): boolean;
  onToolDrag(position: Point): void;
  /** `interrupted` indica que um segundo dedo transformou o gesto em pinça. */
  onToolEnd(interrupted: boolean): void;
  onDrag(deltaX: number, deltaY: number): void;
  onTap(position: Point): void;
  /**
   * Posição do mouse sobre o mapa, ou `null` quando ele sai ou quando a entrada é por toque.
   * `isPressed` indica que um botão está apertado: o movimento pode ser um arrasto.
   */
  onHover(position: Point | null, isPressed: boolean): void;
  /** `scale` é a razão entre a distância atual e a inicial dos dedos. */
  onPinch(center: Point, scale: number, isStart: boolean): void;
  onZoomStep(position: Point, direction: 1 | -1): void;
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** `pressed`: ainda pode ser um toque. `pan`: move o mapa. `tool`: a ferramenta controla. */
type Gesture = 'pressed' | 'pan' | 'tool';

export function attachPointer(canvas: HTMLCanvasElement, handlers: PointerHandlers): void {
  const active = new Map<number, Point>();
  let pressedAt: Point | null = null;
  let gesture: Gesture = 'pressed';
  /** O botão direito sempre move o mapa, mesmo com uma ferramenta ativa. */
  let isPanButton = false;
  let pinchDistance = 0;
  let wheelTotal = 0;

  /** A classe troca o cursor do mouse enquanto o mapa é arrastado. */
  const setGesture = (next: Gesture): void => {
    gesture = next;
    canvas.classList.toggle('is-panning', next === 'pan');
  };

  const pixelRatio = (): number => canvas.width / canvas.getBoundingClientRect().width;

  const toDevice = (event: MouseEvent): Point => {
    const rect = canvas.getBoundingClientRect();
    const ratio = canvas.width / rect.width;
    return { x: (event.clientX - rect.left) * ratio, y: (event.clientY - rect.top) * ratio };
  };

  const fingers = (): [Point, Point] | null => {
    const [first, second] = active.values();
    return first && second ? [first, second] : null;
  };

  const startPinch = (): void => {
    const pair = fingers();
    if (!pair) return;
    if (gesture === 'tool') handlers.onToolEnd(true);
    setGesture('pan');
    pinchDistance = Math.max(1, distance(...pair));
    handlers.onPinch(midpoint(...pair), 1, true);
  };

  canvas.addEventListener('pointerdown', (event) => {
    const isPan = event.pointerType === 'mouse' && event.button === 2;
    if ((event.button !== 0 && !isPan) || active.size >= 2) return;
    canvas.setPointerCapture(event.pointerId);
    const position = toDevice(event);
    active.set(event.pointerId, position);
    if (event.pointerType !== 'mouse') handlers.onHover(null, true);
    if (active.size === 1) {
      pressedAt = position;
      setGesture('pressed');
      isPanButton = isPan;
    } else {
      startPinch();
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const position = toDevice(event);
    if (event.pointerType === 'mouse') handlers.onHover(position, active.size > 0);

    const previous = active.get(event.pointerId);
    if (!previous) return;

    const pairBefore = fingers();
    if (pairBefore) {
      active.set(event.pointerId, position);
      const pair = fingers();
      if (!pair) return;
      const from = midpoint(...pairBefore);
      const to = midpoint(...pair);
      handlers.onDrag(to.x - from.x, to.y - from.y);
      handlers.onPinch(to, distance(...pair) / pinchDistance, false);
      return;
    }

    if (gesture === 'pressed') {
      // Só atualiza a posição ao virar arrasto, para o mapa não ficar atrás do dedo.
      const start = pressedAt ?? previous;
      if (distance(start, position) < DRAG_THRESHOLD * pixelRatio()) return;
      setGesture(!isPanButton && handlers.onToolStart(start) ? 'tool' : 'pan');
    }
    active.set(event.pointerId, position);
    if (gesture === 'tool') {
      handlers.onToolDrag(position);
      return;
    }
    handlers.onDrag(position.x - previous.x, position.y - previous.y);
  });

  const release = (event: PointerEvent, isTap: boolean): void => {
    if (!active.delete(event.pointerId)) return;
    if (active.size > 0) return;
    if (gesture === 'tool') handlers.onToolEnd(false);
    else if (isTap && gesture === 'pressed' && !isPanButton) handlers.onTap(toDevice(event));
    pressedAt = null;
    setGesture('pressed');
  };

  canvas.addEventListener('pointerup', (event) => {
    release(event, true);
  });
  canvas.addEventListener('pointercancel', (event) => {
    release(event, false);
  });
  canvas.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse') handlers.onHover(null, false);
  });

  // Sem isto, o navegador também lê o arrasto como rolagem com inércia, e o próximo toque em
  // um botão serve só para "parar" essa rolagem, sem gerar o clique.
  canvas.addEventListener(
    'touchstart',
    (event) => {
      event.preventDefault();
    },
    { passive: false },
  );

  // O botão direito move o mapa; o menu do navegador atrapalharia.
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
  });

  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      const unit =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? WHEEL_LINE
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? WHEEL_STEP
            : 1;
      const delta = event.deltaY * unit * (event.ctrlKey ? TRACKPAD_PINCH_BOOST : 1);
      if (delta === 0) return;
      // Ao inverter o sentido, descarta o que sobrou do sentido anterior.
      wheelTotal = Math.sign(delta) === Math.sign(wheelTotal) ? wheelTotal + delta : delta;
      if (Math.abs(wheelTotal) < WHEEL_STEP) return;
      handlers.onZoomStep(toDevice(event), wheelTotal < 0 ? 1 : -1);
      wheelTotal = 0;
    },
    { passive: false },
  );
}
