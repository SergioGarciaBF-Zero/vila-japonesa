import { el } from './dom';

/** Distância entre a ponta do cursor e o balão, em pixels CSS. O cursor tem até 32. */
const OFFSET = 20;
const MARGIN = 4;

export interface Tooltip {
  /** Mostra o balão perto de um ponto da tela, em pixels CSS. */
  show(x: number, y: number, title: string, lines: readonly string[]): void;
  hide(): void;
}

/** Balão de texto que acompanha o mouse. Fica por cima de tudo, até de uma janela aberta. */
export function createTooltip(root: HTMLElement): Tooltip {
  const box = el('div', 'tooltip');
  box.popover = 'manual';
  box.setAttribute('role', 'tooltip');
  root.append(box);
  let shown = '';
  let size = { width: 0, height: 0 };

  return {
    show(x, y, title, lines) {
      const text = [title, ...lines].join('\n');
      if (text !== shown) {
        shown = text;
        box.replaceChildren(el('strong', '', title), ...lines.map((line) => el('span', '', line)));
        // Reabrir coloca o balão acima de uma janela aberta depois dele.
        box.hidePopover();
        box.showPopover();
        size = { width: box.offsetWidth, height: box.offsetHeight };
      }
      // Sem espaço depois do cursor, passa para antes dele.
      const place = (at: number, length: number, limit: number): number =>
        at + OFFSET + length + MARGIN <= limit
          ? at + OFFSET
          : Math.max(MARGIN, at - length - MARGIN * 2);
      box.style.left = `${place(x, size.width, window.innerWidth)}px`;
      box.style.top = `${place(y, size.height, window.innerHeight)}px`;
    },
    hide() {
      if (shown === '') return;
      shown = '';
      box.hidePopover();
    },
  };
}
