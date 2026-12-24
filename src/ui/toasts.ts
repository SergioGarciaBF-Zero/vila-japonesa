import { el } from './dom';

const VISIBLE_MS = 3500;
const MAX_TOASTS = 3;

export type ShowToast = (text: string) => void;

/** Avisos curtos que somem sozinhos. */
export function createToasts(root: HTMLElement): ShowToast {
  const list = el('div', 'toasts');
  list.setAttribute('role', 'status');
  root.append(list);
  return (text) => {
    // Repetir o mesmo aviso só renova o que já está na tela.
    for (const item of [...list.children]) if (item.textContent === text) item.remove();
    while (list.children.length >= MAX_TOASTS) list.firstElementChild?.remove();
    const toast = el('p', 'toast', text);
    list.append(toast);
    window.setTimeout(() => {
      toast.remove();
    }, VISIBLE_MS);
  };
}
