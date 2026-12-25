/** Botões que também têm tecla. Esc fica de fora: cancela ou abre os Ajustes. */
export type ShortcutId =
  'build' | 'sell' | 'move' | 'missions' | 'roads' | 'hover-collect' | 'buttons';

export interface Shortcut {
  /** Letra mostrada no botão. */
  readonly letter: string;
  /** Número com o mesmo efeito, na ordem da barra de ferramentas. */
  readonly digit?: number;
}

export const SHORTCUTS: Readonly<Record<ShortcutId, Shortcut>> = {
  build: { letter: 'C', digit: 1 },
  sell: { letter: 'V', digit: 2 },
  move: { letter: 'B', digit: 3 },
  missions: { letter: 'N', digit: 4 },
  roads: { letter: 'R' },
  'hover-collect': { letter: 'F' },
  buttons: { letter: 'O' },
};

const BY_CODE: ReadonlyMap<string, ShortcutId> = new Map<string, ShortcutId>(
  (Object.entries(SHORTCUTS) as [ShortcutId, Shortcut][]).flatMap(([id, { letter, digit }]) => [
    [`Key${letter}`, id] as const,
    ...(digit === undefined
      ? []
      : ([
          [`Digit${digit}`, id],
          [`Numpad${digit}`, id],
        ] as const)),
  ]),
);

/** Atalho de uma tecla, pela posição física dela (`KeyboardEvent.code`). */
export function shortcutFor(code: string): ShortcutId | null {
  return BY_CODE.get(code) ?? null;
}
