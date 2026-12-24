/** Sons curtos, todos sintetizados na hora: não há arquivos de áudio. */
export type SoundName =
  'tap' | 'coin' | 'gem' | 'place' | 'road' | 'finish' | 'sell' | 'upgrade' | 'level' | 'denied';

interface Note {
  /** Frequência em hertz. */
  readonly pitch: number;
  /** Frequência no fim da nota, para escorregar. */
  readonly slideTo?: number;
  readonly at: number;
  readonly length: number;
  readonly wave: OscillatorType;
  readonly volume: number;
}

const note = (
  pitch: number,
  at: number,
  length: number,
  volume = 0.12,
  wave: OscillatorType = 'square',
  slideTo?: number,
): Note => ({ pitch, at, length, volume, wave, ...(slideTo !== undefined && { slideTo }) });

const SOUNDS: Readonly<Record<SoundName, readonly Note[]>> = {
  tap: [note(520, 0, 0.04, 0.05)],
  coin: [note(988, 0, 0.06, 0.09), note(1319, 0.06, 0.16, 0.09)],
  gem: [note(1047, 0, 0.07), note(1568, 0.07, 0.07), note(2093, 0.14, 0.2)],
  place: [note(190, 0, 0.12, 0.25, 'triangle', 80), note(120, 0.09, 0.1, 0.2, 'triangle', 60)],
  road: [note(240, 0, 0.05, 0.12, 'triangle', 180)],
  finish: [note(659, 0, 0.09), note(784, 0.09, 0.09), note(1047, 0.18, 0.2)],
  sell: [note(660, 0, 0.08, 0.1), note(440, 0.08, 0.14, 0.1)],
  upgrade: [note(523, 0, 0.3, 0.1, 'square', 1568), note(1568, 0.26, 0.18, 0.08)],
  level: [
    note(523, 0, 0.12),
    note(659, 0.12, 0.12),
    note(784, 0.24, 0.12),
    note(1047, 0.36, 0.36),
    note(659, 0.36, 0.36, 0.06),
  ],
  denied: [note(196, 0, 0.1, 0.1, 'sawtooth'), note(147, 0.1, 0.16, 0.1, 'sawtooth')],
};

/** O mesmo som pedido várias vezes de uma vez toca uma só. */
const REPEAT_SECONDS = 0.03;
/** Intervalo em que coletas seguidas sobem de tom. */
const COMBO_SECONDS = 1.2;
const MAX_COMBO = 12;
/** Espera para abrir o áudio, o bastante para o quadro da primeira ação sair antes. */
const OPEN_DELAY_MS = 50;

/**
 * Toca os efeitos. O navegador só libera áudio depois de um gesto do jogador, então o
 * contexto nasce no primeiro som pedido depois disso.
 */
export function createSounds(isMuted: () => boolean): { play(name: SoundName): void } {
  let context: AudioContext | null = null;
  let hasGesture = false;
  let isOpening = false;
  const lastPlayed = new Map<SoundName, number>();
  let lastCoin = -Infinity;
  let combo = 0;

  for (const type of ['pointerup', 'keydown']) {
    window.addEventListener(
      type,
      () => {
        hasGesture = true;
      },
      { once: true, capture: true },
    );
  }

  /** Abrir o áudio pode levar décimos de segundo; por isso não acontece durante a ação. */
  const open = (name: SoundName): void => {
    if (isOpening) return;
    isOpening = true;
    window.setTimeout(() => {
      try {
        context = new AudioContext();
        play(name);
      } catch {
        // Sem áudio neste aparelho: o jogo segue mudo e não tenta de novo.
      }
    }, OPEN_DELAY_MS);
  };

  const play = (name: SoundName): void => {
    if (isMuted() || document.hidden || !hasGesture) return;
    if (!context) {
      open(name);
      return;
    }
    if (context.state === 'suspended') void context.resume();
    const now = context.currentTime;
    if (now - (lastPlayed.get(name) ?? -Infinity) < REPEAT_SECONDS) return;
    lastPlayed.set(name, now);
    let factor = 1;
    if (name === 'coin') {
      combo = now - lastCoin < COMBO_SECONDS ? Math.min(MAX_COMBO, combo + 1) : 0;
      lastCoin = now;
      factor = 2 ** (combo / 12);
    }
    for (const { pitch, slideTo, at, length, wave, volume } of SOUNDS[name]) {
      const start = now + at;
      const oscillator = new OscillatorNode(context, { type: wave, frequency: pitch * factor });
      if (slideTo !== undefined) {
        oscillator.frequency.exponentialRampToValueAtTime(slideTo * factor, start + length);
      }
      const gain = new GainNode(context, { gain: 0 });
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + length);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + length);
    }
  };

  return { play };
}
