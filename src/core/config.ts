/** Nome exibido ao jogador. É provisório e pode mudar à vontade. */
export const GAME_NAME = 'Vila Japonesa';

/**
 * Chave do save no localStorage. Não depende de GAME_NAME de propósito:
 * se ela mudar, os jogadores perdem o progresso.
 */
export const SAVE_KEY = 'vila-japonesa:save';

/** O mapa é dividido em blocos quadrados deste tamanho, em tiles. */
export const CHUNK_SIZE = 8;

/** A ilha começa com este número de blocos em cada lado. */
export const START_CHUNKS_PER_SIDE = 3;

/** Terreno do começo de toda ilha. Precisa existir em data/terrains.json. */
export const START_TERRAIN = 'meadow';
