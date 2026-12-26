/** Navegação pelos botões da tela com o direcional do controle. */
import { nextInDirection, type PadDirection } from '../core/gamepad';

/** Listas que rolam: o que saiu de vista nelas só é alcançado por quem está dentro. */
const SCROLLERS = '.cards, .dialog-body, .panel';

export function openedDialog(): HTMLDialogElement | null {
  return [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1) ?? null;
}

/** Botão escolhido, na janela aberta ou, sem janela, na tela. */
export function focusedButton(): HTMLButtonElement | null {
  const active = document.activeElement;
  const root = openedDialog() ?? document.getElementById('ui');
  return active instanceof HTMLButtonElement && root?.contains(active) ? active : null;
}

function buttonsIn(root: Element): HTMLButtonElement[] {
  return [...root.querySelectorAll('button')].filter(
    (item) => !item.disabled && item.getClientRects().length > 0,
  );
}

export function focusOn(element: HTMLElement | null | undefined): void {
  if (!element) return;
  element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  element.focus({ preventScroll: true });
}

/** A lista de itens da loja, quando ela está aberta. */
export function itemList(): Element | null {
  return openedDialog()?.querySelector('.cards') ?? null;
}

/** O primeiro botão que faz sentido: cartão da loja, painel ou barra de baixo. */
export function focusDefault(): void {
  const root = openedDialog() ?? document.getElementById('ui');
  if (!root) return;
  const preferred = root.querySelector<HTMLElement>(
    '.card:not([aria-disabled]), .card, .panel:not([hidden]) button:not(:disabled), .tools button',
  );
  focusOn(preferred?.getClientRects().length ? preferred : buttonsIn(root)[0]);
}

function isInView(element: Element, scroller: Element): boolean {
  const box = element.getBoundingClientRect();
  const view = scroller.getBoundingClientRect();
  const middle = (box.top + box.bottom) / 2;
  return middle >= view.top && middle <= view.bottom;
}

export function moveFocus(direction: PadDirection): void {
  const current = focusedButton();
  const list = itemList();
  // Na loja, as direções só escolhem itens: as abas são do LB e do RB, e Fechar, do B.
  const root = list ?? openedDialog() ?? document.getElementById('ui');
  if (!current || !root?.contains(current)) {
    focusDefault();
    return;
  }
  const inside = current.closest(SCROLLERS);
  const others = buttonsIn(root).filter((item) => {
    if (item === current) return false;
    const scroller = item.closest(SCROLLERS);
    return !scroller || scroller === inside || isInView(item, scroller);
  });
  const boxes = others.map((item) => item.getBoundingClientRect());
  focusOn(others[nextInDirection(current.getBoundingClientRect(), boxes, direction)]);
}

/** Anda pelos botões da barra de baixo, dando a volta nas pontas. */
export function stepToolbar(step: 1 | -1): void {
  const bar = document.querySelector('.tools');
  const items = bar ? buttonsIn(bar) : [];
  const current = items.indexOf(focusedButton() as HTMLButtonElement);
  // Sem nenhum escolhido, RB começa pelo primeiro e LB pelo último.
  const from = current === -1 && step === -1 ? 0 : current;
  focusOn(items[(from + step + items.length) % items.length]);
}

/** Troca a aba da loja. Devolve falso quando a janela não tem abas. */
export function stepTab(step: 1 | -1): boolean {
  const dialog = openedDialog();
  const tabs = [...(dialog?.querySelectorAll<HTMLButtonElement>('.tab') ?? [])];
  if (tabs.length === 0) return false;
  const current = tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true');
  tabs[(current + step + tabs.length) % tabs.length]?.click();
  focusDefault();
  return true;
}

export function scrollDialog(pixels: number): void {
  openedDialog()?.querySelector('.cards, .dialog-body')?.scrollBy({ top: pixels });
}

/** O mesmo que Esc: janelas que exigem uma escolha continuam abertas. */
export function dismissDialog(): void {
  const dialog = openedDialog();
  if (dialog?.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
}
