const SUFFIXES = ['', ' mil', ' mi', ' bi', ' tri', ' qua', ' qui', ' sex', ' set', ' oct', ' non'];

/** Número abreviado com uma casa, sem arredondar para cima: 1.290 vira "1,2 mil". */
export function formatNumber(value: number): string {
  if (value < 0) return `-${formatNumber(-value)}`;
  if (value < 1000) return String(Math.floor(value));
  const group = Math.min(SUFFIXES.length - 1, Math.floor(Math.log10(value) / 3 + 1e-9));
  const scaled = Math.floor((value / 1000 ** group) * 10 + 1e-6) / 10;
  return `${String(scaled).replace('.', ',')}${SUFFIXES[group] ?? ''}`;
}

/** Duração curta: "45s", "5min 10s", "1h 30min". Arredonda para cima. */
export function formatDuration(milliseconds: number): string {
  const total = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours > 0) return minutes > 0 ? `${hours}h ${minutes}min` : `${hours}h`;
  if (minutes > 0) return seconds > 0 ? `${minutes}min ${seconds}s` : `${minutes}min`;
  return `${seconds}s`;
}

export function plural(count: number, one: string, many: string): string {
  return `${formatNumber(count)} ${count === 1 ? one : many}`;
}
