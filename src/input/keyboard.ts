import { ROTATE_KEY, shortcutFor, type ShortcutId } from '../core/shortcuts';
import type { Point } from '../iso/coords';

/** `code` é a posição física da tecla: WASD funciona em qualquer layout de teclado. */
const DIRECTIONS: Readonly<Record<string, Point>> = {
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyD: { x: 1, y: 0 },
};

export interface KeyboardHandlers {
  /** Uma tecla de movimento foi pressionada; consulte `direction()` a cada quadro. */
  onMoveStart(): void;
  onZoomStep(direction: 1 | -1): void;
  onConfirm(): void;
  onRotate(): void;
  onEscape(): void;
  onShortcut(id: ShortcutId): void;
  /** Com uma janela aberta, as teclas são só dela. */
  isBlocked(): boolean;
}

export interface Keyboard {
  /** Direção atual, com comprimento 1 (inclusive na diagonal) ou 0. */
  direction(): Point;
}

export function attachKeyboard(handlers: KeyboardHandlers): Keyboard {
  const held = new Set<string>();

  window.addEventListener('keydown', (event) => {
    // Ctrl/Cmd/Alt ficam para os atalhos do navegador.
    if (event.ctrlKey || event.metaKey || event.altKey || handlers.isBlocked()) return;
    const shortcut = shortcutFor(event.code);
    if (event.code in DIRECTIONS) {
      event.preventDefault();
      held.add(event.code);
      handlers.onMoveStart();
    } else if (event.key === '+' || event.key === '=') {
      handlers.onZoomStep(1);
    } else if (event.key === '-' || event.key === '_') {
      handlers.onZoomStep(-1);
    } else if (event.code === `Key${ROTATE_KEY}`) {
      if (!event.repeat) handlers.onRotate();
    } else if (shortcut) {
      if (!event.repeat) handlers.onShortcut(shortcut);
    } else if (event.key === 'Escape') {
      // Sem isto, o mesmo Esc que abre uma janela já a fecharia.
      event.preventDefault();
      if (!event.repeat) handlers.onEscape();
    } else if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) {
      // Com um botão em foco, Enter já aciona o próprio botão.
      handlers.onConfirm();
    }
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });

  // Sem isto, a tecla ficaria "presa" ao trocar de janela.
  window.addEventListener('blur', () => {
    held.clear();
  });

  return {
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        x += DIRECTIONS[code]?.x ?? 0;
        y += DIRECTIONS[code]?.y ?? 0;
      }
      x = Math.sign(x);
      y = Math.sign(y);
      const length = Math.hypot(x, y) || 1;
      return { x: x / length, y: y / length };
    },
  };
}
