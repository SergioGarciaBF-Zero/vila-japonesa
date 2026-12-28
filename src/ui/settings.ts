import type { Game } from '../core/game';
import { SaveError } from '../core/save';
import { closeAction, openDialog } from './dialogs';
import { button, el } from './dom';
import type { ShowToast } from './toasts';

export function downloadText(text: string, fileName: string): void {
  const link = el('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = fileName;
  link.click();
  window.setTimeout(() => {
    URL.revokeObjectURL(link.href);
  }, 1000);
}

export function saveFileName(date = new Date()): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `cidade-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}

export function openSettings(root: HTMLElement, game: Game, showToast: ShowToast): void {
  const picker = el('input');
  picker.type = 'file';
  picker.accept = 'application/json,.json';
  picker.hidden = true;
  picker.addEventListener('change', () => {
    const file = picker.files?.[0];
    if (!file) return;
    file
      .text()
      .then((text) => {
        game.importSave(text);
        dialog.close();
        showToast('Cidade importada.');
      })
      .catch((error: unknown) => {
        const reason =
          error instanceof SaveError ? error.message : 'Não foi possível ler o arquivo.';
        showToast(`Nada foi alterado. ${reason}`);
      });
  });

  const soundLabel = (): string =>
    game.state.settings.isMuted ? 'Efeitos: desligados' : 'Efeitos: ligados';
  const soundButton = button({
    label: soundLabel(),
    run: () => {
      game.setMuted(!game.state.settings.isMuted);
      soundButton.textContent = soundLabel();
    },
  });

  const musicLabel = (): string =>
    game.state.settings.isMusicOff ? 'Música: desligada' : 'Música: ligada';
  const musicButton = button({
    label: musicLabel(),
    run: () => {
      game.setMusicOff(!game.state.settings.isMusicOff);
      musicButton.textContent = musicLabel();
    },
  });

  const clockLabel = (): string =>
    game.state.settings.isClockSynced ? 'Relógio: do aparelho' : 'Relógio: do jogo';
  const clockButton = button({
    label: clockLabel(),
    run: () => {
      game.setClockSynced(!game.state.settings.isClockSynced);
      clockButton.textContent = clockLabel();
    },
  });

  const dialog = openDialog(root, {
    title: 'Ajustes',
    body: [
      el(
        'p',
        '',
        'Sua cidade fica salva neste navegador. Exporte uma cópia para guardar ou levar a outro aparelho.',
      ),
      el(
        'div',
        'stack',
        musicButton,
        soundButton,
        clockButton,
        button({
          label: 'Exportar cidade',
          run: () => {
            downloadText(game.serialize(), saveFileName());
          },
        }),
        button({
          label: 'Importar cidade',
          run: () => {
            picker.click();
          },
        }),
        button({
          label: 'Começar de novo',
          style: 'danger',
          run: () => {
            openDialog(root, {
              title: 'Apagar a cidade atual?',
              body: ['Isso não pode ser desfeito. Exporte uma cópia antes, se quiser guardar.'],
              actions: [
                closeAction('Cancelar'),
                {
                  label: 'Apagar e recomeçar',
                  style: 'danger',
                  run: () => {
                    game.reset();
                    dialog.close();
                  },
                },
              ],
            });
          },
        }),
        picker,
      ),
    ],
    actions: [closeAction()],
  });
}
