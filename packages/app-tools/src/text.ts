/** Normaliza nomes para comparar itens (sem acento, minúsculo, espaços simples). */
export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/** Mesmo critério do app: pt-BR, ignorando maiúsculas e acentos. */
export function sameName(a: string, b: string): boolean {
  return normalizeName(a).localeCompare(normalizeName(b), 'pt-BR', { sensitivity: 'base' }) === 0;
}
