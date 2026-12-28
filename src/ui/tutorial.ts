import type { Editor } from '../core/editor';
import type { Game } from '../core/game';
import { tutorialStep, type TutorialStep } from '../game/tutorial';
import { button, el } from './dom';

const TEXT: Readonly<Record<TutorialStep, string>> = {
  house: 'Bem-vindo à sua ilha! Toque em Construir e escolha uma casa.',
  road: 'Casas só rendem ao lado de um caminho. Em Construir, abra Caminhos, escolha um tipo de caminho e trace um encostado na casa.',
  collect: 'A casa já está rendendo. Quando a cédula aparecer em cima dela, toque para coletar.',
  business:
    'Quem mora aqui também trabalha! Em Construir, abra Empreendimentos e monte a sua primeira loja.',
};

/** Texto que troca enquanto o jogador já está fazendo o que o passo pede. */
const PLACING_TEXT = 'Arraste até um bom lugar e toque em Confirmar.';
const ROAD_DONE_TEXT = 'O caminho ficou ótimo! Toque em Concluir.';
const ROAD_TEXT =
  'Arraste pelo mapa para traçar o caminho. Ele precisa encostar em um lado da casa.';

/** Os mesmos passos, para quem joga com controle. */
const PAD_TEXT: Readonly<Record<TutorialStep, string>> = {
  house: 'Bem-vindo à sua ilha! Aperte Y, escolha uma casa com o direcional e aperte A.',
  road: 'Casas só rendem ao lado de um caminho. Aperte Y, vá até Caminhos com RB, escolha um tipo de caminho, segure A e trace um encostado na casa.',
  collect:
    'A casa já está rendendo. Quando a cédula aparecer em cima dela, leve o cursor até lá e aperte A.',
  business:
    'Quem mora aqui também trabalha! Aperte Y, vá até Empreendimentos com RB e monte a sua primeira loja.',
};

const PAD_PLACING_TEXT = 'Mova o analógico direito até um bom lugar e aperte A para confirmar.';
const PAD_ROAD_DONE_TEXT = 'O caminho ficou ótimo! Aperte B para concluir.';
const PAD_ROAD_TEXT =
  'Segure A e mova o analógico direito. O caminho precisa encostar em um lado da casa.';

/** Balão de ajuda dos primeiros minutos. Some sozinho quando o tutorial acaba. */
export function createTutorial(
  root: HTMLElement,
  game: Game,
  editor: Editor,
  isPad: () => boolean,
  onFinish: () => void,
): { update(): void } {
  const text = el('p', '');
  const box = el(
    'aside',
    'tutorial',
    text,
    button({
      label: 'Pular',
      run: () => {
        game.finishTutorial();
      },
    }),
  );
  box.setAttribute('role', 'status');
  root.append(box);

  return {
    update() {
      const { state, catalog } = game;
      const step = tutorialStep(state, catalog);
      if (!step && !state.settings.isTutorialDone) {
        game.finishTutorial();
        onFinish();
        return;
      }
      box.hidden = step === null;
      // Aponta o botão Construir só quando é hora de tocar nele.
      const needsShop = step !== null && step !== 'collect' && editor.mode.kind === 'idle';
      document.body.classList.toggle('hint-build', needsShop);
      if (!step) return;
      const { kind } = editor.mode;
      const pad = isPad();
      const roadText =
        step === 'road'
          ? pad
            ? PAD_ROAD_TEXT
            : ROAD_TEXT
          : pad
            ? PAD_ROAD_DONE_TEXT
            : ROAD_DONE_TEXT;
      const placing = pad ? PAD_PLACING_TEXT : PLACING_TEXT;
      const stepText = (pad ? PAD_TEXT : TEXT)[step];
      const next = kind === 'placing' ? placing : kind === 'road' ? roadText : stepText;
      if (text.textContent !== next) text.textContent = next;
    },
  };
}
