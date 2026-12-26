/** Botões que também têm tecla. Esc fica de fora: cancela ou abre os Ajustes. */
export type ShortcutId =
  'build' | 'sell' | 'move' | 'missions' | 'roads' | 'hover-collect' | 'buttons';

export interface Shortcut {
  /** Número mostrado no botão, na ordem em que eles aparecem na tela. */
  readonly digit: number;
  /** Letra com o mesmo efeito. */
  readonly letter: string;
}

export const SHORTCUTS: Readonly<Record<ShortcutId, Shortcut>> = {
  build: { letter: 'C', digit: 1 },
  sell: { letter: 'V', digit: 2 },
  move: { letter: 'B', digit: 3 },
  missions: { letter: 'N', digit: 4 },
  'hover-collect': { letter: 'F', digit: 5 },
  roads: { letter: 'R', digit: 6 },
  buttons: { letter: 'O', digit: 7 },
};

const BY_CODE: ReadonlyMap<string, ShortcutId> = new Map<string, ShortcutId>(
  (Object.entries(SHORTCUTS) as [ShortcutId, Shortcut][]).flatMap(([id, { letter, digit }]) => [
    [`Key${letter}`, id] as const,
    [`Digit${digit}`, id] as const,
    [`Numpad${digit}`, id] as const,
  ]),
);

/** Tecla que gira a prévia ou a construção selecionada; não tem botão fixo, nem número. */
export const ROTATE_KEY = 'G';

/** Atalho de uma tecla, pela posição física dela (`KeyboardEvent.code`). */
export function shortcutFor(code: string): ShortcutId | null {
  return BY_CODE.get(code) ?? null;
}
