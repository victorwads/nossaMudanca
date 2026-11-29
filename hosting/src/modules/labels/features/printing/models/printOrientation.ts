/**
 * Orientação da etiqueta no papel. O conteúdo é sempre desenhado no layout largo (58 × 34 mm);
 * "portrait" gira 90° na saída para o rolo em pé da PD01 (lado curto = largura do cabeçote).
 */
export const PRINT_ORIENTATIONS = ['portrait', 'landscape'] as const;
export type PrintOrientation = (typeof PRINT_ORIENTATIONS)[number];
export const DEFAULT_PRINT_ORIENTATION: PrintOrientation = 'portrait';

export function isPrintOrientation(value: unknown): value is PrintOrientation {
  return typeof value === 'string' && (PRINT_ORIENTATIONS as readonly string[]).includes(value);
}
