import { describe, expect, it } from 'vitest';
import { GAME_NAME, SAVE_KEY } from '../src/core/config';

describe('configuração', () => {
  it('define um nome de jogo', () => {
    expect(GAME_NAME.trim()).not.toBe('');
  });

  it('mantém a chave do save estável', () => {
    // Se este teste falhar, a mudança apagaria o progresso dos jogadores.
    expect(SAVE_KEY).toBe('vila-japonesa:save');
  });
});
