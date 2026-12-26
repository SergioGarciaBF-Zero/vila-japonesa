/** O que cada botão do controle faz, no mapa e nas janelas. */
import {
  createPadTracker,
  DIRECTION_BUTTONS,
  SHORTCUT_BUTTONS,
  stickDirection,
  type PadButton,
  type PadDirection,
} from '../core/gamepad';
import type { ShortcutId } from '../core/shortcuts';
import type { Point } from '../iso/coords';
import {
  dismissDialog,
  focusDefault,
  focusedButton,
  itemList,
  moveFocus,
  openedDialog,
  scrollDialog,
  stepTab,
  stepToolbar,
} from '../ui/focus';
import { attachGamepad, type PadReading } from './gamepad';

/** Velocidades com o analógico no máximo, em pixels CSS por segundo. */
const CURSOR_SPEED = 500;
const PAN_SPEED = 600;
const SCROLL_SPEED = 700;
const MAX_FRAME_SECONDS = 0.05;

export interface PadHandlers {
  /** O jogador passou a usar o controle (ou voltou ao mouse, toque ou teclado). */
  onActiveChange(isActive: boolean): void;
  onConnect(): void;
  /** Move o cursor; `direction` tem comprimento de 0 a 1 e `distance` é em pixels CSS. */
  onCursor(direction: Point, distance: number): void;
  /** Move o mapa, nas mesmas medidas. */
  onPan(direction: Point, distance: number): void;
  onZoomStep(direction: 1 | -1): void;
  /** A apertado e solto sobre o mapa. */
  onPress(): void;
  onRelease(): void;
  onBack(): void;
  onShortcut(id: ShortcutId): void;
  onSettings(): void;
  /** Gira o que estiver na mão ou selecionado; `false` se não há o que girar. */
  onRotate(): boolean;
  /** Depois de um botão do painel: a escolha continua no painel? */
  keepsPanelFocus(): boolean;
}

function blur(): void {
  focusedButton()?.blur();
}

export function attachPadControls(handlers: PadHandlers): void {
  const track = createPadTracker();
  let isActive = false;
  let isPressingMap = false;
  let lastTime: number | null = null;

  const setActive = (next: boolean): void => {
    if (next === isActive) return;
    isActive = next;
    document.body.classList.toggle('using-gamepad', next);
    handlers.onActiveChange(next);
  };

  const release = (): void => {
    if (!isPressingMap) return;
    isPressingMap = false;
    handlers.onRelease();
  };

  /** A em um botão escolhido. */
  const activate = (element: HTMLButtonElement): void => {
    const wasInPanel = element.closest('.panel') !== null;
    const hadDialog = openedDialog() !== null;
    element.click();
    if (openedDialog()) {
      // Janela nova ou botão que sumiu ao trocar o conteúdo.
      if (!focusedButton() || !hadDialog) focusDefault();
    } else if (wasInPanel && handlers.keepsPanelFocus()) {
      if (!focusedButton()) focusDefault();
    } else {
      blur();
    }
  };

  const onDialogButton = (name: PadButton): void => {
    if (name === 'a') {
      const element = focusedButton();
      if (element) activate(element);
      else focusDefault();
    } else if (name === 'b') {
      dismissDialog();
      if (!openedDialog()) blur();
    } else if (name === 'lb' || name === 'rb') {
      stepTab(name === 'rb' ? 1 : -1);
    }
  };

  const onMapButton = (name: PadButton): void => {
    const element = focusedButton();
    const shortcut = SHORTCUT_BUTTONS[name];
    if (name === 'a') {
      if (element) {
        activate(element);
      } else {
        isPressingMap = true;
        handlers.onPress();
      }
    } else if (name === 'b') {
      // O botão do painel marcado com B vale mesmo com outro botão escolhido.
      const isCancel = document.querySelector('.panel:not([hidden]) [data-pad="B"]') !== null;
      blur();
      if (!element || isCancel) handlers.onBack();
    } else if (name === 'lt' || name === 'rt') {
      handlers.onZoomStep(name === 'rt' ? 1 : -1);
    } else if (name === 'lb' || name === 'rb') {
      stepToolbar(name === 'rb' ? 1 : -1);
    } else if (name === 'x' && handlers.onRotate()) {
      // Com algo para girar, o X gira; sem nada, continua ligando a coleta ao passar.
      return;
    } else if (name === 'menu') {
      blur();
      handlers.onSettings();
    } else if (shortcut) {
      blur();
      handlers.onShortcut(shortcut);
      if (openedDialog()) focusDefault();
    }
  };

  const onFrame = ({ down, leftStick, rightStick }: PadReading, time: number): void => {
    const seconds = lastTime === null ? 0 : Math.min(MAX_FRAME_SECONDS, (time - lastTime) / 1000);
    lastTime = time;

    const buttons = new Set(down);
    // Nas janelas, o analógico esquerdo também anda pelos botões; na loja, os dois.
    const stick = openedDialog()
      ? (stickDirection(leftStick) ?? (itemList() ? stickDirection(rightStick) : null))
      : null;
    if (stick) buttons.add(stick);
    const { pressed, released } = track(buttons, time);
    const isMoving = [leftStick, rightStick].some(({ x, y }) => x !== 0 || y !== 0);
    if (pressed.length > 0 || isMoving) setActive(true);
    if (!isActive) return;

    for (const name of pressed) {
      if ((DIRECTION_BUTTONS as readonly PadButton[]).includes(name)) {
        moveFocus(name as PadDirection);
      } else if (openedDialog()) {
        onDialogButton(name);
      } else {
        onMapButton(name);
      }
    }
    if (released.includes('a')) release();

    if (openedDialog()) {
      release();
      // Na loja, a lista rola sozinha, acompanhando o item escolhido.
      const scroll = itemList() ? 0 : rightStick.y * SCROLL_SPEED * seconds;
      if (scroll !== 0) scrollDialog(scroll);
      return;
    }
    // Pouco inclinado, o analógico anda devagar, para parar no tile certo.
    const move = (stick: Point, speed: number, run: PadHandlers['onPan']): void => {
      const tilt = Math.hypot(stick.x, stick.y);
      if (tilt === 0) return;
      blur();
      run(stick, speed * tilt * seconds);
    };
    move(rightStick, CURSOR_SPEED, handlers.onCursor);
    move(leftStick, PAN_SPEED, handlers.onPan);
  };

  attachGamepad(onFrame, () => {
    handlers.onConnect();
  });

  // Mouse, toque ou teclado assumem de volta.
  const leave = (): void => {
    release();
    setActive(false);
  };
  window.addEventListener('pointerdown', leave, { capture: true });
  window.addEventListener('keydown', leave, { capture: true });
  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.movementX !== 0 || event.movementY !== 0) leave();
    },
    { capture: true },
  );
}
