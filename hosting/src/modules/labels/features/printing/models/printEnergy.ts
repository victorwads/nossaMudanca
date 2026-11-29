/**
 * Energia térmica da PD01 enviada no comando 0xAF (uint16 big-endian) seguido de 0xBE=01.
 * Sem ele a impressora usa o padrão de fábrica (~0x3000), que sai fraco; na prática só valores
 * próximos do máximo imprimem bem, por isso a faixa útil é 0xC000–0xFFFF e o padrão é 0xFFFF.
 * Fontes: rbaron/catprinter cmds.py (cmd_set_energy big-endian, padrão 0xFFFF),
 * rhnvrm/catprinter docs/pd01-protocol.md, NaitLee/Cat-Printer commander.py
 * ("default seems around 0x3000") e EtiquetaFácil pd01-printer.js (energyFrames).
 */
export const MIN_PRINT_ENERGY = 0xc000;
export const MAX_PRINT_ENERGY = 0xffff;
/** Passo 1: com passos maiores o controle não alcança exatamente 0xFFFF. */
export const PRINT_ENERGY_STEP = 1;
export const DEFAULT_PRINT_ENERGY = MAX_PRINT_ENERGY;

/** Limiar de binarização do raster: o mais escuro (luminância abaixo dele vira ponto preto). */
export const RASTER_THRESHOLD = 192;

/** Ajusta um valor qualquer à faixa útil (inteiro entre 0xC000 e 0xFFFF). */
export function clampPrintEnergy(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_PRINT_ENERGY;
  return Math.min(MAX_PRINT_ENERGY, Math.max(MIN_PRINT_ENERGY, Math.round(value)));
}

/** Ex.: 65535 / 0xFFFF. */
export function formatPrintEnergy(value: number): string {
  return `${value} / 0x${value.toString(16).toUpperCase().padStart(4, '0')}`;
}
