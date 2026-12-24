import { GAME_NAME } from './core/config';

const BACKGROUND_COLOR = '#2f9fc4';

function requireElement<T extends Element>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector);
  if (!(element instanceof type)) {
    throw new Error(`Elemento "${selector}" não encontrado no index.html.`);
  }
  return element;
}

const canvas = requireElement('#world', HTMLCanvasElement);
const title = requireElement('#title', HTMLHeadingElement);

const context = canvas.getContext('2d');
if (!context) {
  throw new Error('Este navegador não oferece suporte a Canvas 2D.');
}

document.title = GAME_NAME;
title.textContent = GAME_NAME;

// F0: só preenche o fundo. Tamanho em pixels do dispositivo e zoom entram na F1.
context.fillStyle = BACKGROUND_COLOR;
context.fillRect(0, 0, canvas.width, canvas.height);
