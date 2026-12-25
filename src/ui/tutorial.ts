import type { Editor } from '../core/editor';
import type { Game } from '../core/game';
import { tutorialStep, type TutorialStep } from '../game/tutorial';
import { button, el } from './dom';

const TEXT: Readonly<Record<TutorialStep, string>> = {
  house: 'Bem-vindo à sua ilha! Toque em Construir e escolha uma casa.',
  road: 'Casas só rendem ao lado de uma rua. Em Construir, abra "Ruas e terras", escolha um tipo de rua e trace uma encostada na casa.',
  collect: 'A casa já está rendendo. Quando a moeda aparecer em cima dela, toque para coletar.',
  business:
    'Quem mora aqui também trabalha! Em Construir, abra Empreendimentos e monte a sua primeira loja.',
};

/** Texto que troca enquanto o jogador já está fazendo o que o passo pede. */
const PLACING_TEXT = 'Arraste até um bom lugar e toque em Confirmar.';
const ROAD_DONE_TEXT = 'A rua ficou ótima! Toque em Concluir.';
const ROAD_TEXT = 'Arraste pelo mapa para traçar a rua. Ela precisa encostar em um lado da casa.';

/** Balão de ajuda dos primeiros minutos. Some sozinho quando o tutorial acaba. */
export function createTutorial(
  root: HTMLElement,
  game: Game,
  editor: Editor,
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
      const roadText = step === 'road' ? ROAD_TEXT : ROAD_DONE_TEXT;
      const next = kind === 'placing' ? PLACING_TEXT : kind === 'road' ? roadText : TEXT[step];
      if (text.textContent !== next) text.textContent = next;
    },
  };
}
