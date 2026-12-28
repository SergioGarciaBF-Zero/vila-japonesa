/** Duração real de um dia do jogo. */
export const DAY_MS = 15 * 60_000;
const HOUR_MS = DAY_MS / 24;

/** Hora em que a primeira manhã de uma cidade começa. */
const FIRST_HOUR = 7;

export const DAY_PHASES = [
  { id: 'dawn', name: 'Madrugada', from: 0 },
  { id: 'morning', name: 'Manhã', from: 5 },
  { id: 'noon', name: 'Meio-dia', from: 11 },
  { id: 'afternoon', name: 'Tarde', from: 14 },
  { id: 'night', name: 'Noite', from: 18 },
] as const;

export type DayPhase = (typeof DAY_PHASES)[number];

export interface DayTime {
  /** Dia da cidade, a partir de 1. */
  readonly day: number;
  /** Hora com fração, de 0 até antes de 24. */
  readonly hour: number;
  readonly phase: DayPhase;
}

/** Meia-noite do dia 1 de uma cidade criada em `now`. */
export function firstMidnight(now: number): number {
  return now - FIRST_HOUR * HOUR_MS;
}

export function dayTime(midnight: number, now: number): DayTime {
  const days = Math.max(0, now - midnight) / DAY_MS;
  return { day: Math.floor(days) + 1, ...at((days % 1) * 24) };
}

function at(hour: number): Pick<DayTime, 'hour' | 'phase'> {
  const phase = DAY_PHASES.filter(({ from }) => hour >= from).at(-1) ?? DAY_PHASES[0];
  return { hour, phase };
}

/**
 * A hora e a fase tiradas do relógio do aparelho, no fuso dele. O número do dia continua o da
 * cidade: a sincronização é só visual.
 */
export function deviceDayTime(midnight: number, now: number): DayTime {
  const date = new Date(now);
  const hour = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
  return { ...dayTime(midnight, now), ...at(hour) };
}

/** Quanto do movimento do dia há nas ruas, por hora. Entre duas horas, muda aos poucos. */
const ACTIVITY: readonly (readonly [hour: number, activity: number])[] = [
  [0, 0.1],
  [5, 0.1],
  [7, 1],
  [16.5, 1],
  [18, 0.3],
  [22, 0.2],
  [24, 0.1],
];

/** Movimento de carros e moradores: 1 de dia, baixo à noite e quase nada de madrugada. */
export function streetActivity(hour: number): number {
  const next = ACTIVITY.findIndex(([from]) => from > hour);
  const [start, before] = ACTIVITY[next - 1] ?? [0, 1];
  const [end, after] = ACTIVITY[next] ?? [24, 1];
  return before + ((after - before) * (hour - start)) / (end - start);
}

/** "14:30", de 10 em 10 minutos: os minutos do jogo passam em menos de um segundo. */
export function clockText(hour: number): string {
  return hoursAndMinutes(Math.floor((hour * 60) / 10 + 1e-6) * 10);
}

/** "14:37", minuto a minuto, para quando o relógio segue o do aparelho. */
export function deviceClockText(hour: number): string {
  return hoursAndMinutes(Math.floor(hour * 60 + 1e-6));
}

function hoursAndMinutes(minutes: number): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;
}
