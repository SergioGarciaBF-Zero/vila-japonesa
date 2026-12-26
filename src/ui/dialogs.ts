import { button, el, type Action } from './dom';

export interface DialogOptions {
  readonly title: string;
  readonly body: readonly (Node | string)[];
  readonly actions?: readonly Action[];
  readonly className?: string;
  /** Chamado uma vez, quando a janela fecha por qualquer motivo. */
  readonly onClose?: () => void;
  /** Quando falso, Esc não fecha: o jogador precisa escolher uma ação. */
  readonly isDismissable?: boolean;
}

export interface OpenDialog {
  close(): void;
}

/** Abre uma janela modal. As ações fecham a janela antes de rodar. */
export function openDialog(root: HTMLElement, options: DialogOptions): OpenDialog {
  const { title, body, actions = [], className = '', onClose, isDismissable = true } = options;
  const dialog = el('dialog', `dialog ${className}`.trim());
  const heading = el('h2', 'dialog-title', title);
  heading.id = `dialog-${Math.random().toString(36).slice(2)}`;
  dialog.setAttribute('aria-labelledby', heading.id);
  const close = (): void => {
    dialog.close();
  };
  dialog.append(
    heading,
    el('div', 'dialog-body', ...body),
    el(
      'div',
      'dialog-actions',
      ...actions.map((action) =>
        button({
          ...action,
          run: () => {
            close();
            action.run();
          },
        }),
      ),
    ),
  );
  dialog.addEventListener('close', () => {
    dialog.remove();
    onClose?.();
  });
  dialog.addEventListener('cancel', (event) => {
    if (!isDismissable) event.preventDefault();
  });
  dialog.addEventListener('click', (event) => {
    // Clique no fundo escuro, fora do conteúdo.
    if (isDismissable && event.target === dialog) close();
  });
  root.append(dialog);
  dialog.showModal();
  return { close };
}

export function closeAction(label = 'Fechar'): Action {
  return { label, pad: 'B', run: () => undefined };
}

/** Mostra um erro que impede o jogo de abrir. */
export function showFatalError(root: HTMLElement, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  const box = el('pre', 'fatal', `O jogo não pôde abrir.\n\n${message}`);
  box.setAttribute('role', 'alert');
  root.replaceChildren(box);
}
