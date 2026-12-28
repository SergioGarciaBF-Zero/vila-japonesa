/**
 * As músicas da cidade, quatro para cada fase do dia (menos a madrugada, que só tem grilos): só as
 * notas, sem som. São composições
 * próprias em escalas japonesas; `ui/music.ts` é quem toca.
 *
 * A melodia é escrita em graus da escala, um compasso por texto, com 8 colcheias cada:
 * um número toca o grau (5 é a tônica uma oitava acima; negativos descem), `-` prolonga a
 * nota anterior e `.` é pausa.
 */
import type { DayPhase } from '../game/daytime';

export type Instrument = 'koto' | 'flute' | 'shakuhachi' | 'drone' | 'bell' | 'cricket';

/** As fases com música. */
export type MusicPhase = Exclude<DayPhase['id'], 'dawn'>;

export interface Song {
  readonly name: string;
  /** Semínimas por minuto. */
  readonly bpm: number;
  /** Os cinco graus, em semitons acima da tônica. */
  readonly scale: readonly number[];
  /** Nota MIDI da tônica da melodia. */
  readonly root: number;
  /**
   * Quem leva a melodia na primeira volta; na seguinte, koto e flauta trocam. Com
   * `shakuhachi`, a música é só de sopros: ele também faz o acompanhamento, e não há koto.
   */
  readonly lead: 'koto' | 'flute' | 'shakuhachi';
  readonly melody: readonly string[];
  /** Grau do baixo de cada quatro compassos. */
  readonly bass: readonly number[];
  /** Acompanhamento de cada compasso: graus acima do baixo, nos mesmos sinais da melodia. */
  readonly pattern: string;
  /** De quantos em quantos compassos soa um sino; 0 para nenhum. */
  readonly bellEvery: number;
}

export interface MusicEvent {
  /** Em tempos (semínimas) desde o começo da volta. */
  readonly at: number;
  readonly length: number;
  readonly instrument: Instrument;
  readonly midi: number;
  readonly volume: number;
}

export const STEPS_PER_BAR = 8;
const BEATS_PER_BAR = 4;
const BARS_PER_BASS = 4;

/** As músicas de cada fase. Elas se revezam, para o mesmo tema não cansar. */
export const SONGS: Readonly<Record<MusicPhase, readonly Song[]>> = {
  morning: [
    {
      name: 'Jardim ao amanhecer',
      bpm: 72,
      scale: [0, 2, 5, 7, 9],
      root: 62,
      lead: 'koto',
      melody: [
        '0 - 2 - 3 - 5 -',
        '4 - 3 - 2 - - -',
        '3 - 5 - 6 - 5 -',
        '3 - - - - - . .',
        '5 - 6 - 7 - 8 -',
        '7 - 6 - 5 - 3 -',
        '4 - 3 - 2 - 1 -',
        '2 - - - - - . .',
        '7 - 7 8 7 - 5 -',
        '6 - 5 - 3 - - -',
        '5 - 5 6 5 - 3 -',
        '2 - 3 - - - . .',
        '0 - 2 - 3 - 5 -',
        '6 - 5 - 3 - 2 -',
        '1 - 2 - 1 - -1 -',
        '0 - - - - - . .',
      ],
      bass: [0, 3, -2, 0],
      pattern: '0 3 5 3 0 3 5 7',
      bellEvery: 8,
    },
    {
      name: 'Água do moinho',
      bpm: 76,
      scale: [0, 2, 4, 7, 9],
      root: 62,
      lead: 'koto',
      melody: [
        '2 - 3 2 0 - 2 -',
        '3 - 5 - 3 - . .',
        '5 - 6 5 3 - 5 -',
        '6 - - - - - . .',
        '7 - 5 - 6 - 3 -',
        '5 - 3 - 2 - . .',
        '3 2 0 - 2 - 3 -',
        '2 - - - - - . .',
        '5 - 8 - 7 - 6 -',
        '7 - 5 - - - . .',
        '8 - 9 8 7 - 5 -',
        '6 - - - - - . .',
        '3 - 5 - 6 - 7 -',
        '5 - 3 - 2 - 3 -',
        '1 - 2 - -1 - - -',
        '0 - - - - - . .',
      ],
      bass: [0, -2, -1, 0],
      pattern: '0 5 3 5 2 5 3 5',
      bellEvery: 8,
    },
    {
      name: 'Pardais no telhado',
      bpm: 84,
      scale: [0, 2, 5, 7, 9],
      root: 64,
      lead: 'flute',
      melody: [
        '5 5 . 6 5 - 3 -',
        '7 7 . 8 7 - 5 -',
        '6 - 5 3 5 - - -',
        '. . 3 5 6 - - -',
        '8 - 7 - 6 5 6 -',
        '5 - - - . . . .',
        '3 3 . 5 3 - 2 -',
        '3 - - - . . . .',
        '10 - 9 8 9 - 7 -',
        '8 - 7 6 7 - 5 -',
        '6 - 7 - 5 - 3 -',
        '4 - - - - - . .',
        '2 2 . 3 5 - 6 -',
        '7 - 6 5 3 - . .',
        '2 - 1 - 2 - 1 -',
        '0 - - - . . . .',
      ],
      bass: [0, -1, -3, 0],
      pattern: '0 . 5 . 3 . 5 .',
      bellEvery: 8,
    },
    {
      name: 'Brisa nos bambus',
      bpm: 66,
      scale: [0, 2, 5, 7, 10],
      root: 60,
      lead: 'flute',
      melody: [
        '3 - - - 5 - 6 -',
        '7 - - - - - . .',
        '6 - 7 - 6 - 5 -',
        '3 - - - - - . .',
        '2 - - 3 5 - - -',
        '6 - 5 - 3 - 2 -',
        '0 - - - 2 - - -',
        '3 - - - - - . .',
        '7 - - 8 10 - - -',
        '8 - - - 7 - 5 -',
        '6 - - - 5 - 6 -',
        '7 - - - - - . .',
        '5 - 3 - 2 - 3 -',
        '5 - - - 6 - 5 -',
        '3 - 2 - 1 - - -',
        '0 - - - - - . .',
      ],
      bass: [0, -3, -2, 0],
      pattern: '0 . 2 . 5 . 2 .',
      bellEvery: 4,
    },
  ],
  noon: [
    {
      name: 'Caminho das cerejeiras',
      bpm: 80,
      scale: [0, 2, 4, 7, 9],
      root: 60,
      lead: 'koto',
      melody: [
        '5 - 7 8 7 - 5 -',
        '6 - 5 3 5 - - -',
        '3 - 5 6 5 - 3 -',
        '2 - 3 - - - . .',
        '5 - 7 8 9 - 8 -',
        '7 - 8 7 5 - - -',
        '6 - 7 6 5 - 3 -',
        '5 - - - - - . .',
        '8 - - 9 10 - 9 -',
        '8 - 7 - 5 - - -',
        '7 - - 8 7 - 6 -',
        '5 - 3 - - - . .',
        '2 - 3 5 3 - 2 -',
        '3 - 5 6 7 - - -',
        '6 - 5 3 2 - 1 -',
        '0 - - - - - . .',
      ],
      bass: [0, -1, -2, 0],
      pattern: '0 . 3 5 2 . 3 5',
      bellEvery: 8,
    },
    {
      name: 'Feira na ponte',
      bpm: 88,
      scale: [0, 2, 4, 7, 9],
      root: 62,
      lead: 'koto',
      melody: [
        '3 3 5 - 3 3 5 -',
        '6 5 3 - 2 - . .',
        '3 3 5 - 6 6 8 -',
        '7 - 5 - - - . .',
        '8 8 9 - 8 - 7 -',
        '6 - 7 6 5 - . .',
        '3 - 2 3 5 - 6 -',
        '5 - - - - - . .',
        '10 - 8 - 9 - 7 -',
        '8 - 6 - 7 - 5 -',
        '6 6 7 - 6 - 5 -',
        '3 - - - - - . .',
        '2 3 5 - 3 5 6 -',
        '8 - 7 - 6 - 5 -',
        '3 - 2 - 1 - 2 -',
        '0 - - - . . . .',
      ],
      bass: [0, -2, -3, 0],
      pattern: '0 . 5 3 0 . 5 3',
      bellEvery: 8,
    },
    {
      name: 'Sombra da cerejeira',
      bpm: 68,
      scale: [0, 2, 5, 7, 9],
      root: 60,
      lead: 'flute',
      melody: [
        '5 - - - 7 - 8 -',
        '9 - - 8 7 - - -',
        '8 - 7 - 5 - 6 -',
        '7 - - - - - . .',
        '3 - - - 5 - 6 -',
        '7 - - 6 5 - - -',
        '6 - 5 - 3 - 2 -',
        '3 - - - - - . .',
        '10 - - - 9 - 8 -',
        '7 - 8 - 9 - - -',
        '8 - - 7 5 - 3 -',
        '5 - - - - - . .',
        '2 - - 3 5 - - -',
        '6 - 5 - 3 - - -',
        '2 - 3 - 1 - - -',
        '0 - - - - - . .',
      ],
      bass: [0, -2, -1, 0],
      pattern: '0 3 5 7 5 3 5 3',
      bellEvery: 8,
    },
    {
      name: 'Carpas no lago',
      bpm: 74,
      scale: [0, 2, 4, 7, 9],
      root: 57,
      lead: 'koto',
      melody: [
        '5 - 6 - 8 - - -',
        '7 - 6 - 7 - - -',
        '9 - 8 - 6 - 5 -',
        '6 - - - - - . .',
        '8 - 7 - 5 - - -',
        '6 - 5 - 3 - - -',
        '5 - 3 - 2 - 3 -',
        '5 - - - - - . .',
        '7 - 8 - 10 - - -',
        '11 - 10 - 8 - - -',
        '9 - 8 - 7 - 5 -',
        '8 - - - - - . .',
        '6 - 8 - 7 - 5 -',
        '3 - 6 - 5 - 3 -',
        '2 - 3 - 1 - -1 -',
        '0 - - - - - . .',
      ],
      bass: [0, -1, -2, 0],
      pattern: '0 . 2 . 3 . 5 .',
      bellEvery: 4,
    },
  ],
  afternoon: [
    {
      name: 'Chá na varanda',
      bpm: 64,
      scale: [0, 2, 5, 7, 10],
      root: 57,
      lead: 'flute',
      melody: [
        '5 - - 6 7 - - -',
        '6 - 5 - 3 - - -',
        '5 - 6 - 5 - 3 -',
        '2 - - - - - . .',
        '3 - - 5 6 - - -',
        '7 - 8 - 7 - 5 -',
        '6 - - - 5 - 3 -',
        '5 - - - - - . .',
        '10 - - - 8 - 7 -',
        '8 - 7 - 5 - - -',
        '7 - - - 6 - 5 -',
        '3 - - - - - . .',
        '2 - 3 - 5 - 6 -',
        '5 - - 3 2 - - -',
        '1 - 2 - 1 - - -',
        '0 - - - - - . .',
      ],
      bass: [0, -2, -3, 0],
      pattern: '0 . 5 . 3 . 5 .',
      bellEvery: 8,
    },
    {
      name: 'Folhas de bordo',
      bpm: 60,
      scale: [0, 2, 5, 7, 9],
      root: 57,
      lead: 'koto',
      melody: [
        '7 - - - 6 - 5 -',
        '3 - - - 5 - - -',
        '6 - - 5 3 - 2 -',
        '3 - - - - - . .',
        '8 - - - 7 - 5 -',
        '6 - - - 7 - - -',
        '5 - - 3 5 - 6 -',
        '5 - - - - - . .',
        '2 - - - 3 - 5 -',
        '6 - - - 8 - - -',
        '7 - - 6 5 - 3 -',
        '2 - - - - - . .',
        '5 - - - 6 - 5 -',
        '3 - - - 2 - 1 -',
        '2 - - - 1 - - -',
        '0 - - - - - - .',
      ],
      bass: [0, -3, -2, 0],
      pattern: '0 . . 3 5 . . 3',
      bellEvery: 8,
    },
    {
      name: 'Caminho de volta',
      bpm: 70,
      scale: [0, 2, 3, 7, 9],
      root: 59,
      lead: 'koto',
      melody: [
        '0 - 2 3 5 - - -',
        '3 - 2 - 0 - - -',
        '2 - 3 5 6 - - -',
        '5 - - - - - . .',
        '6 - 7 8 7 - - -',
        '5 - 6 - 3 - - -',
        '5 - 3 2 3 - 2 -',
        '0 - - - - - . .',
        '8 - - 7 8 - 10 -',
        '9 - 8 - 7 - - -',
        '6 - - 5 6 - 8 -',
        '7 - - - - - . .',
        '5 - 6 7 5 - 3 -',
        '2 - 3 5 3 - 2 -',
        '1 - 2 - 3 - 1 -',
        '0 - - - - - . .',
      ],
      bass: [0, -2, -1, 0],
      pattern: '0 3 . 5 0 3 . 5',
      bellEvery: 8,
    },
    {
      name: 'Garças no arrozal',
      bpm: 54,
      scale: [0, 2, 5, 7, 10],
      root: 62,
      lead: 'flute',
      melody: [
        '. . 5 - 8 - - -',
        '- - 7 - 6 - - -',
        '. . 3 - 6 - - -',
        '5 - - - - - . .',
        '. . 7 - 10 - - -',
        '9 - 8 - - - - -',
        '7 - - - 5 - 7 -',
        '6 - - - - - . .',
        '3 - - - 2 - - -',
        '5 - - - 3 - - -',
        '6 - 5 - 3 - 5 -',
        '- - - - . . . .',
        '8 - - - 7 - 5 -',
        '6 - - - 3 - - -',
        '2 - - - 1 - - -',
        '0 - - - - - . .',
      ],
      bass: [0, -2, -4, 0],
      pattern: '0 . . . 2 . 5 .',
      bellEvery: 4,
    },
  ],
  // A noite é só de sopros e em escalas sem meio-tom, para soar macia e acolhedora.
  night: [
    {
      name: 'Lanternas no lago',
      bpm: 50,
      scale: [0, 2, 4, 7, 9],
      root: 60,
      lead: 'shakuhachi',
      melody: [
        '5 - - - - - 4 -',
        '3 - - - - - - -',
        '4 - - - 5 - 6 -',
        '5 - - - - - . .',
        '3 - - - - - 2 -',
        '3 - - - 5 - - -',
        '4 - - - - - 3 -',
        '2 - - - - - . .',
        '5 - - - 6 - - -',
        '7 - - - - - 6 -',
        '5 - - - 4 - - -',
        '3 - - - - - . .',
        '2 - - - 3 - - -',
        '4 - - - 3 - 2 -',
        '1 - - - - - - -',
        '0 - - - - - . .',
      ],
      bass: [0, -2, -1, 0],
      pattern: '0 - - - 3 - - -',
      bellEvery: 0,
    },
    {
      name: 'Vaga-lumes',
      bpm: 54,
      scale: [0, 2, 5, 7, 9],
      root: 62,
      lead: 'shakuhachi',
      melody: [
        '. . 3 - 4 - - -',
        '5 - - - - - . .',
        '4 - 3 - 4 - - -',
        '3 - - - - - . .',
        '. . 5 - 6 - - -',
        '5 - - - 4 - - -',
        '3 - - - 2 - 3 -',
        '2 - - - - - . .',
        '. . 3 - 5 - - -',
        '6 - - - - - 7 -',
        '5 - - - - - 4 -',
        '3 - - - - - . .',
        '4 - - - 3 - 2 -',
        '3 - - - 1 - - -',
        '2 - - - 1 - - -',
        '0 - - - - - . .',
      ],
      bass: [0, -3, -2, 0],
      pattern: '0 - - - - - 2 -',
      bellEvery: 0,
    },
    {
      name: 'Lua sobre o telhado',
      bpm: 46,
      scale: [0, 2, 4, 7, 9],
      root: 60,
      lead: 'shakuhachi',
      melody: [
        '3 - - - - - - -',
        '4 - - - - - 5 -',
        '4 - - - 3 - - -',
        '- - - - . . . .',
        '2 - - - - - 3 -',
        '5 - - - - - - -',
        '4 - - - - - 3 -',
        '- - - - . . . .',
        '5 - - - - - 6 -',
        '7 - - - - - - -',
        '6 - - - 5 - 4 -',
        '- - - - . . . .',
        '3 - - - - - 2 -',
        '1 - - - 2 - - -',
        '1 - - - - - - -',
        '0 - - - - - - .',
      ],
      bass: [0, -2, -3, 0],
      pattern: '0 - - - - - - -',
      bellEvery: 0,
    },
    {
      name: 'Histórias ao braseiro',
      bpm: 52,
      scale: [0, 2, 5, 7, 9],
      root: 60,
      lead: 'shakuhachi',
      melody: [
        '0 - - - 2 - - -',
        '3 - - - - - 2 -',
        '3 - - - 4 - - -',
        '3 - - - - - . .',
        '2 - - - 3 - - -',
        '5 - - - 4 - - -',
        '3 - - - 2 - - -',
        '1 - - - - - . .',
        '3 - - - 5 - - -',
        '6 - - - - - 5 -',
        '4 - - - 5 - - -',
        '3 - - - - - . .',
        '4 - - - 3 - - -',
        '2 - - - 3 - - -',
        '1 - - - -1 - - -',
        '0 - - - - - . .',
      ],
      bass: [0, -1, -3, 0],
      pattern: '0 - - - 2 - - -',
      bellEvery: 0,
    },
  ],
};

/**
 * O que tocar na vez `turn` de uma fase: as músicas vão em roda, a partir de `first`, e a cada
 * roda completa a melodia troca de instrumento.
 */
export function playlist(phase: MusicPhase, turn: number, first = 0): { song: Song; pass: number } {
  const songs = SONGS[phase];
  const song = songs[(first + turn) % songs.length];
  if (!song) throw new Error(`Fase ${phase} sem música.`);
  return { song, pass: Math.floor(turn / songs.length) };
}

/** Nota MIDI de um grau da escala, em qualquer oitava. */
export function degreeToMidi({ root, scale }: Song, degree: number): number {
  const size = scale.length;
  const step = scale[((degree % size) + size) % size] ?? 0;
  return root + 12 * Math.floor(degree / size) + step;
}

/** As notas de um compasso escrito: em que colcheia começam e quantas duram. */
export function parseBar(bar: string): { step: number; length: number; degree: number }[] {
  const notes: { step: number; length: number; degree: number }[] = [];
  let isHeld = false;
  bar.split(' ').forEach((token, step) => {
    if (token === '-') {
      const last = notes.at(-1);
      if (last && isHeld) last.length++;
      return;
    }
    isHeld = token !== '.';
    if (isHeld) notes.push({ step, length: 1, degree: Number(token) });
  });
  return notes;
}

/** Duração de uma volta inteira, em tempos. */
export function songBeats(song: Song): number {
  return song.melody.length * BEATS_PER_BAR;
}

/** Tudo o que soa em uma volta, em ordem. Com `pass` ímpar, a melodia troca de instrumento. */
export function songEvents(song: Song, pass: number): MusicEvent[] {
  const events: MusicEvent[] = [];
  const beat = BEATS_PER_BAR / STEPS_PER_BAR;
  const isWinds = song.lead === 'shakuhachi';
  const swapped = song.lead === 'koto' ? 'flute' : 'koto';
  const lead = isWinds || pass % 2 === 0 ? song.lead : swapped;
  // Só de sopros, a variação é a melodia uma oitava abaixo, a cada outra vez.
  const shift = isWinds && pass % 2 === 1 ? -song.scale.length : 0;
  const add = (
    instrument: Instrument,
    at: number,
    length: number,
    degree: number,
    volume: number,
  ): void => {
    events.push({ instrument, at, length, volume, midi: degreeToMidi(song, degree) });
  };
  song.melody.forEach((bar, i) => {
    const start = i * BEATS_PER_BAR;
    const bass = song.bass[Math.floor(i / BARS_PER_BASS) % song.bass.length] ?? 0;
    for (const { step, length, degree } of parseBar(bar)) {
      const volume = { koto: 0.3, flute: 0.11, shakuhachi: 0.13 }[lead];
      add(lead, start + step * beat, length * beat, degree + shift, volume);
    }
    // O acompanhamento fica uma oitava abaixo da melodia.
    for (const { step, length, degree } of parseBar(song.pattern)) {
      const voice = isWinds ? 'shakuhachi' : 'koto';
      const volume = isWinds ? 0.04 : step === 0 ? 0.13 : 0.08;
      add(voice, start + step * beat, length * beat, bass + degree - 5, volume);
    }
    if (i % BARS_PER_BASS === 0) {
      add('drone', start, BARS_PER_BASS * BEATS_PER_BAR, bass - 5, 0.03);
    }
    if (song.bellEvery > 0 && i % song.bellEvery === 0)
      add('bell', start, BEATS_PER_BAR, bass + 10, 0.035);
  });
  return events.sort((one, other) => one.at - other.at);
}

/** Quanto dura cada trecho de grilos, em segundos. */
export const CRICKET_SECONDS = 20;

/** Cada grilo tem o seu tom (nota MIDI), o seu intervalo entre cantos e o seu volume. */
const CRICKETS = [
  { midi: 108, every: 1.3, volume: 0.018 },
  { midi: 106, every: 1.9, volume: 0.012 },
  { midi: 110, every: 3.1, volume: 0.007 },
] as const;

/**
 * Um trecho do coro de grilos da madrugada, com `at` e `length` em segundos. O intervalo varia a
 * cada canto, e de vez em quando um deles se cala, para não soar como máquina.
 */
export function cricketEvents(random: () => number): MusicEvent[] {
  const events: MusicEvent[] = [];
  for (const { midi, every, volume } of CRICKETS) {
    for (let at = random() * every; at < CRICKET_SECONDS; at += every * (0.8 + random() * 0.4)) {
      if (random() < 0.15) continue;
      events.push({ instrument: 'cricket', at, length: 0.18, midi, volume });
    }
  }
  return events.sort((one, other) => one.at - other.at);
}
