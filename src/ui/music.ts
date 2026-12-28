/** Toca a música da fase do dia, sintetizada na hora: não há arquivos de áudio. */
import {
  CRICKET_SECONDS,
  cricketEvents,
  playlist,
  songBeats,
  songEvents,
  type MusicEvent,
} from '../core/music';
import type { DayPhase } from '../game/daytime';

/** De quanto em quanto tempo se marcam as próximas notas, e com que antecedência. */
const SCHEDULE_MS = 250;
const LOOK_AHEAD_SECONDS = 1;
const FADE_SECONDS = 3;
const VOLUME = 0.7;
const REVERB_SECONDS = 2.8;
const PLUCK_SECONDS = 2.5;
/** Silêncio entre uma música e a próxima. */
const GAP_SECONDS = 5;

interface Track {
  readonly phase: DayPhase['id'];
  readonly output: GainNode;
  /** Quando o trecho atual começou, no relógio do áudio. */
  startedAt: number;
  /** As notas do trecho, com o tempo já em segundos, e quanto ele dura, com o silêncio. */
  events: readonly MusicEvent[];
  seconds: number;
  next: number;
}

const frequency = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

export interface Music {
  /** Passa o que deve tocar agora; `null` cala a música. */
  play(phase: DayPhase['id'] | null): void;
}

export function createMusic(): Music {
  let context: AudioContext | null = null;
  let hasGesture = false;
  let isBroken = false;
  let wanted: DayPhase['id'] | null = null;
  let track: Track | null = null;
  let timer = 0;
  let bus: GainNode;
  let noise: AudioBuffer;
  const plucks = new Map<number, AudioBuffer>();
  /** Quantas músicas de cada fase já começaram: ao voltar a ela, a roda continua. */
  const turns = new Map<DayPhase['id'], number>();
  /** Cada vez que o jogo abre, a roda começa em um ponto diferente. */
  const first = Math.floor(Math.random() * 4);

  /** A próxima música da fase; de madrugada, mais um trecho de grilos. */
  const nextPart = (phase: DayPhase['id']): Pick<Track, 'events' | 'seconds'> => {
    if (phase === 'dawn') return { events: cricketEvents(Math.random), seconds: CRICKET_SECONDS };
    const turn = turns.get(phase) ?? 0;
    turns.set(phase, turn + 1);
    const { song, pass } = playlist(phase, turn, first);
    const beat = 60 / song.bpm;
    const events = songEvents(song, pass).map((event) => ({
      ...event,
      at: event.at * beat,
      length: event.length * beat,
    }));
    return { events, seconds: songBeats(song) * beat + GAP_SECONDS };
  };

  /** Caixa de som com eco de salão, para as notas se misturarem. */
  const open = (): AudioContext => {
    const audio = new AudioContext();
    bus = new GainNode(audio, { gain: VOLUME });
    bus.connect(audio.destination);
    const { sampleRate } = audio;
    const impulse = audio.createBuffer(2, Math.floor(REVERB_SECONDS * sampleRate), sampleRate);
    for (let channel = 0; channel < impulse.numberOfChannels; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
      }
    }
    const reverb = new ConvolverNode(audio, { buffer: impulse });
    bus
      .connect(reverb)
      .connect(new GainNode(audio, { gain: 0.35 }))
      .connect(audio.destination);
    noise = audio.createBuffer(1, sampleRate, sampleRate);
    const hiss = noise.getChannelData(0);
    for (let i = 0; i < hiss.length; i++) hiss[i] = Math.random() * 2 - 1;
    return audio;
  };

  /** Corda dedilhada (Karplus-Strong): um estouro de ruído que vai se alisando. */
  const pluck = (audio: AudioContext, midi: number): AudioBuffer => {
    const known = plucks.get(midi);
    if (known) return known;
    const { sampleRate } = audio;
    const buffer = audio.createBuffer(1, Math.floor(PLUCK_SECONDS * sampleRate), sampleRate);
    const data = buffer.getChannelData(0);
    const period = Math.round(sampleRate / frequency(midi));
    for (let i = 0; i < data.length; i++) {
      data[i] =
        i < period
          ? Math.random() * 2 - 1
          : 0.498 * ((data[i - period] ?? 0) + (data[i - period + 1] ?? 0));
    }
    const fade = Math.floor(sampleRate * 0.2);
    for (let i = 0; i < fade; i++) {
      const last = data.length - 1 - i;
      data[last] = ((data[last] ?? 0) * i) / fade;
    }
    plucks.set(midi, buffer);
    return buffer;
  };

  /** Uma voz com entrada, sustentação e saída, que se apaga sozinha. */
  const envelope = (
    audio: AudioContext,
    output: AudioNode,
    at: number,
    length: number,
    attack: number,
    release: number,
    volume: number,
  ): GainNode => {
    const gain = new GainNode(audio, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.setValueAtTime(volume, at + Math.max(attack, length));
    gain.gain.linearRampToValueAtTime(0, at + Math.max(attack, length) + release);
    gain.connect(output);
    return gain;
  };

  const sine = (
    audio: AudioContext,
    output: AudioNode,
    pitch: number,
    at: number,
    end: number,
    type: OscillatorType = 'sine',
  ): OscillatorNode => {
    const oscillator = new OscillatorNode(audio, { type, frequency: pitch });
    oscillator.connect(output);
    oscillator.start(at);
    oscillator.stop(end);
    return oscillator;
  };

  const sound = (
    audio: AudioContext,
    output: AudioNode,
    { instrument, midi, volume }: MusicEvent,
    at: number,
    length: number,
  ): void => {
    const pitch = frequency(midi);
    if (instrument === 'koto') {
      const source = new AudioBufferSourceNode(audio, { buffer: pluck(audio, midi) });
      source.connect(new GainNode(audio, { gain: volume })).connect(output);
      source.start(at);
    } else if (instrument === 'flute') {
      // Como um shakuhachi: entra devagar e por baixo da nota, com vibrato e sopro.
      const end = at + length + 0.5;
      const voice = envelope(audio, output, at, length, 0.18, 0.4, volume);
      const tone = sine(audio, voice, pitch, at, end, 'triangle');
      tone.frequency.setValueAtTime(pitch * 0.97, at);
      tone.frequency.exponentialRampToValueAtTime(pitch, at + 0.15);
      const depth = new GainNode(audio, { gain: 0 });
      depth.gain.setValueAtTime(0, at);
      depth.gain.linearRampToValueAtTime(pitch * 0.008, at + Math.min(length, 0.9));
      depth.connect(tone.frequency);
      sine(audio, depth, 5, at, end);
      const breath = new AudioBufferSourceNode(audio, { buffer: noise, loop: true });
      const band = new BiquadFilterNode(audio, { type: 'bandpass', frequency: pitch * 2, Q: 6 });
      breath
        .connect(band)
        .connect(new GainNode(audio, { gain: 0.5 }))
        .connect(voice);
      breath.start(at);
      breath.stop(end);
    } else if (instrument === 'shakuhachi') {
      // Sopro macio para a noite: quase uma onda pura, entrando e saindo bem devagar.
      const end = at + length + 1.4;
      const soft = new BiquadFilterNode(audio, { type: 'lowpass', frequency: 1400, Q: 0.5 });
      soft.connect(output);
      const voice = envelope(audio, soft, at, length, 0.4, 1.2, volume);
      const depth = new GainNode(audio, { gain: 0 });
      depth.gain.setValueAtTime(0, at);
      depth.gain.linearRampToValueAtTime(pitch * 0.004, at + Math.min(length, 1.5));
      sine(audio, depth, 4.2, at, end);
      for (const [ratio, strength] of [
        [1, 1],
        [2, 0.14],
        [3, 0.04],
      ] as const) {
        const harmonic = new GainNode(audio, { gain: strength });
        harmonic.connect(voice);
        const tone = sine(audio, harmonic, pitch * ratio, at, end);
        depth.connect(tone.frequency);
      }
      const breath = new AudioBufferSourceNode(audio, { buffer: noise, loop: true });
      const band = new BiquadFilterNode(audio, { type: 'bandpass', frequency: pitch, Q: 12 });
      breath
        .connect(band)
        .connect(new GainNode(audio, { gain: 0.35 }))
        .connect(voice);
      breath.start(at);
      breath.stop(end);
    } else if (instrument === 'cricket') {
      // Um canto são três pulsos curtos e agudos; cada grilo canta de um lado.
      const side = new StereoPannerNode(audio, { pan: (midi - 108) / 3 });
      side.connect(output);
      const gain = new GainNode(audio, { gain: 0 });
      gain.connect(side);
      for (let i = 0; i < 3; i++) {
        const start = at + i * 0.06;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(volume, start + 0.015);
        gain.gain.linearRampToValueAtTime(0, start + 0.04);
      }
      sine(audio, gain, pitch, at, at + length);
    } else if (instrument === 'drone') {
      const end = at + length + 2.5;
      const voice = envelope(audio, output, at, length, 2.5, 2.5, volume);
      // Fundamental, quinta e oitava, como o acorde parado de um sho.
      sine(audio, voice, pitch, at, end);
      sine(audio, voice, pitch * 1.5 + 0.4, at, end);
      sine(audio, voice, pitch * 2 - 0.3, at, end);
    } else {
      for (const [ratio, strength] of [
        [1, 1],
        [2.76, 0.35],
        [5.4, 0.12],
      ] as const) {
        const gain = new GainNode(audio, { gain: 0 });
        gain.gain.setValueAtTime(volume * strength, at);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 3.5 / ratio);
        gain.connect(output);
        sine(audio, gain, pitch * ratio, at, at + 3.5 / ratio);
      }
    }
  };

  const schedule = (): void => {
    if (!context || !track) return;
    const horizon = context.currentTime + LOOK_AHEAD_SECONDS;
    for (;;) {
      const event = track.events[track.next];
      if (!event) {
        const end = track.startedAt + track.seconds;
        if (end > horizon) return;
        Object.assign(track, nextPart(track.phase), { startedAt: end, next: 0 });
        continue;
      }
      const at = track.startedAt + event.at;
      if (at > horizon) return;
      track.next++;
      // Depois de uma pausa do aparelho, as notas que ficaram para trás não saem de uma vez.
      if (at >= context.currentTime - 0.1) {
        sound(context, track.output, event, at, event.length);
      }
    }
  };

  /** A música antiga some aos poucos enquanto a nova entra. */
  const fadeOut = (audio: AudioContext): void => {
    if (!track) return;
    const { output } = track;
    track = null;
    output.gain.cancelScheduledValues(audio.currentTime);
    output.gain.setValueAtTime(output.gain.value, audio.currentTime);
    output.gain.linearRampToValueAtTime(0, audio.currentTime + FADE_SECONDS);
    window.setTimeout(
      () => {
        output.disconnect();
      },
      (FADE_SECONDS + 1) * 1000,
    );
  };

  const update = (): void => {
    if (!hasGesture || isBroken) return;
    const phase = document.hidden ? null : wanted;
    if (!context) {
      if (phase === null) return;
      try {
        context = open();
      } catch {
        // Sem áudio neste aparelho: o jogo segue mudo e não tenta de novo.
        isBroken = true;
        return;
      }
    }
    if (context.state === 'suspended' && !document.hidden) void context.resume();
    if (track && track.phase === phase) return;
    fadeOut(context);
    window.clearInterval(timer);
    if (phase === null) return;
    const output = new GainNode(context, { gain: 0 });
    output.gain.setValueAtTime(0, context.currentTime);
    output.gain.linearRampToValueAtTime(1, context.currentTime + FADE_SECONDS);
    output.connect(bus);
    const startedAt = context.currentTime + 0.2;
    track = { phase, output, startedAt, ...nextPart(phase), next: 0 };
    schedule();
    timer = window.setInterval(schedule, SCHEDULE_MS);
  };

  // O navegador só libera áudio depois de um gesto do jogador.
  for (const type of ['pointerup', 'keydown']) {
    window.addEventListener(
      type,
      () => {
        hasGesture = true;
        update();
      },
      { capture: true },
    );
  }
  // Na aba oculta, o áudio para de vez, sem gastar bateria.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void context?.suspend();
    update();
  });

  return {
    play: (phase) => {
      wanted = phase;
      update();
    },
  };
}
