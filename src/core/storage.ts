import type { Catalog } from '../game/catalog';
import { SAVE_KEY } from './config';
import { parseSave, SaveError, type LoadedSave } from './save';

export type LoadResult =
  | { readonly kind: 'empty' }
  | { readonly kind: 'loaded'; readonly save: LoadedSave }
  /** O save não pôde ser lido. O texto original continua guardado em `backupKey`. */
  | {
      readonly kind: 'corrupt';
      readonly text: string;
      readonly reason: string;
      readonly backupKey: string;
    };

/** Parte do localStorage que o jogo usa; trocada por um objeto simples nos testes. */
export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>;

export function loadFrom(store: KeyValueStore, catalog: Catalog, now: number): LoadResult {
  const text = store.getItem(SAVE_KEY);
  if (text === null) return { kind: 'empty' };
  try {
    return { kind: 'loaded', save: parseSave(text, catalog) };
  } catch (error) {
    if (!(error instanceof SaveError)) throw error;
    const backupKey = `${SAVE_KEY}:copia-${now}`;
    try {
      store.setItem(backupKey, text);
    } catch {
      // Sem espaço para a cópia: o original só é trocado se o jogador decidir recomeçar.
    }
    return { kind: 'corrupt', text, reason: error.message, backupKey };
  }
}

/** Devolve `false` se o navegador não deixar salvar (modo privado, armazenamento cheio). */
export function saveTo(store: KeyValueStore, text: string): boolean {
  try {
    store.setItem(SAVE_KEY, text);
    return true;
  } catch {
    return false;
  }
}
