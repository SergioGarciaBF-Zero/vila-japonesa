import { describe, expect, it } from 'vitest';
import {
  CRICKET_SECONDS,
  SONGS,
  cricketEvents,
  STEPS_PER_BAR,
  degreeToMidi,
  parseBar,
  playlist,
  songBeats,
  songEvents,
} from '../src/core/music';
import { DAY_PHASES } from '../src/game/daytime';

const all = Object.values(SONGS).flat();
const morning = playlist('morning', 0).song;

describe('músicas', () => {
  it('há quatro para cada fase com música, com nomes e melodias diferentes', () => {
    const phases = DAY_PHASES.map(({ id }) => id).filter((id) => id !== 'dawn');
    expect(Object.keys(SONGS).sort()).toEqual([...phases].sort());
    for (const songs of Object.values(SONGS)) expect(songs).toHaveLength(4);
    expect(new Set(all.map(({ name }) => name)).size).toBe(all.length);
    expect(new Set(all.map(({ melody }) => melody.join('|'))).size).toBe(all.length);
  });

  it('as músicas da fase se revezam, sem repetir em seguida', () => {
    const turns = [0, 1, 2, 3, 4].map((turn) => playlist('night', turn, 2));
    expect(new Set(turns.slice(0, 4).map(({ song }) => song.name)).size).toBe(4);
    expect(turns[4]).toEqual({ song: turns[0]?.song, pass: 1 });
  });

  it.each(all)('$name: compassos completos e só com sinais válidos', (song) => {
    for (const bar of [...song.melody, song.pattern]) {
      const tokens = bar.split(' ');
      expect(tokens, bar).toHaveLength(STEPS_PER_BAR);
      for (const token of tokens) expect(token, bar).toMatch(/^(-|\.|-?\d+)$/);
    }
  });

  it.each(all)('$name: dura mais de 40 s e cada nota cabe na volta', (song) => {
    expect((songBeats(song) * 60) / song.bpm).toBeGreaterThan(40);
    for (const { at, length, midi } of songEvents(song, 0)) {
      expect(at + length).toBeLessThanOrEqual(songBeats(song));
      expect(midi).toBeGreaterThanOrEqual(33);
      expect(midi).toBeLessThanOrEqual(90);
    }
  });

  it('os graus sobem e descem de oitava', () => {
    const song = morning;
    expect(degreeToMidi(song, 5)).toBe(song.root + 12);
    expect(degreeToMidi(song, -1)).toBe(song.root - 12 + 9);
  });

  it('o traço prolonga a nota e a pausa a encerra', () => {
    expect(parseBar('0 - - . - 2 - -')).toEqual([
      { step: 0, length: 3, degree: 0 },
      { step: 5, length: 3, degree: 2 },
    ]);
  });

  it('a noite é só de sopros, sem koto nem sinos, e sem meios-tons', () => {
    for (const song of SONGS.night) {
      for (const pass of [0, 1]) {
        const used = new Set(songEvents(song, pass).map(({ instrument }) => instrument));
        expect([...used].sort(), song.name).toEqual(['drone', 'shakuhachi']);
      }
      const steps = song.scale.map((note, i) => (song.scale[i + 1] ?? 12) - note);
      expect(Math.min(...steps), song.name).toBeGreaterThan(1);
    }
  });

  it('na volta seguinte, a melodia troca de instrumento', () => {
    const flutes = (pass: number) =>
      songEvents(morning, pass).filter(({ instrument }) => instrument === 'flute').length;
    expect(flutes(0)).toBe(0);
    expect(flutes(1)).toBeGreaterThan(0);
  });
});

describe('grilos da madrugada', () => {
  it('são baixinhos, só grilos, e cabem no trecho', () => {
    let seed = 0;
    const events = cricketEvents(() => (seed = (seed + 0.37) % 1));
    expect(events.length).toBeGreaterThan(10);
    for (const { instrument, at, volume } of events) {
      expect(instrument).toBe('cricket');
      expect(at).toBeLessThan(CRICKET_SECONDS);
      expect(volume).toBeLessThan(0.03);
    }
  });
});
