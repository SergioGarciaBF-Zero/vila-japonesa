/** Número inteiro completo, com pontos: 1234567 vira "1.234.567". Nunca arredonda para cima. */
export function formatNumber(value: number): string {
  if (value < 0) return `-${formatNumber(-value)}`;
  // BigInt mostra todos os algarismos também acima de 1e21, onde o texto comum vira "1e+21".
  const digits = Number.isFinite(value) ? BigInt(Math.floor(value)).toString() : '0';
  return digits.replace(/\B(?=(\d{3})+$)/g, '.');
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

/** Quantia da moeda comum, por extenso: "1.200 de dinheiro". */
export function money(value: number): string {
  return `${formatNumber(value)} de dinheiro`;
}

export function plural(count: number, one: string, many: string): string {
  return `${formatNumber(count)} ${count === 1 ? one : many}`;
}
