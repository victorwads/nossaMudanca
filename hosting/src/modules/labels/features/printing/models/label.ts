/** Dados mínimos que qualquer módulo envia para gerar uma etiqueta. */
export interface LabelSource {
  code: string;
  category: string;
  items: readonly { name: string; quantity: number }[];
  /** Caixa frágil: selo FRÁGIL na etiqueta e etiquetas FRÁGIL separadas (nota opcional). */
  fragile?: { note: string } | null;
}

export interface LabelContent {
  code: string;
  /** Valor do QR: o próprio código da caixa, não um link. */
  qrValue: string;
  category: string | null;
  items: { name: string; quantity: number }[];
  hiddenCount: number;
  fragile: boolean;
}

/** Textos finais (já traduzidos) desenhados na etiqueta. */
export interface LabelText {
  code: string;
  category: string;
  lines: string[];
  /** Selo da caixa frágil (ex.: "FRÁGIL"), na faixa preta embaixo dos itens. */
  fragile?: string;
}

export interface LabelTextFormat {
  noItems: string;
  itemLine: (quantity: number, name: string) => string;
  moreItems: (count: number) => string;
  fragileBadge: string;
}

/** Textos da etiqueta FRÁGIL separada. */
export interface FragileLabelText {
  title: string;
  note: string;
  code: string;
}

export interface FragileLabelFormat {
  fragileTitle: string;
  fragileCaution: (note: string) => string;
}

export const MAX_LABEL_ITEMS = 3;
/** Na caixa frágil a faixa FRÁGIL ocupa o lugar da última linha de itens. */
export const MAX_FRAGILE_LABEL_ITEMS = 2;
export const MAX_FRAGILE_NOTE_CHARS = 60;
export const MAX_ITEM_CHARS = 32;
export const MAX_CATEGORY_CHARS = 38;

/**
 * Tamanho físico e posições (mm) da etiqueta larga (antes de girar). O QR ocupa a altura inteira
 * com 1 mm de margem em cima, embaixo e à direita; os textos usam o espaço à esquerda.
 * Mantenha em sincronia com `.ds-label*` em design-system/tokens/styles.css.
 */
export const MOVING_BOX_LAYOUT = {
  width: 58,
  height: 34,
  code: { x: 1.5, y: 2.5, size: 3.5, maxWidth: 22.5, weight: 'bold' },
  category: { x: 1.5, y: 9.25, size: 2.2, maxWidth: 22.5, weight: 'bold' },
  lines: { x: 1.5, y: 14.5, size: 2.85, maxWidth: 22.5, weight: 'normal' },
  qr: { x: 25, y: 1, width: 32 },
  /** Faixa preta FRÁGIL (texto branco) embaixo dos itens, só na caixa frágil; o QR não muda. */
  fragileBadge: { x: 1, y: 26.5, width: 23, height: 6.5, icon: 4.6, size: 4.2, gap: 0.8 },
} as const;

/**
 * Etiqueta FRÁGIL separada (mesmo papel 58 × 34 mm e mesma rotação da etiqueta da caixa):
 * moldura, "FRÁGIL" na largura toda, taça, aviso (nota) e o código da caixa pequeno.
 * Mantenha em sincronia com `.ds-fragile-label*` em design-system/tokens/styles.css.
 */
export const FRAGILE_LABEL_LAYOUT = {
  width: 58,
  height: 34,
  frame: { inset: 0.6, stroke: 0.7 },
  title: { x: 2, y: 2.2, maxWidth: 54, maxSize: 14.5 },
  icon: { x: 2, y: 18, size: 14 },
  note: { x: 17.5, y: 19, size: 3.6, maxWidth: 38.5, maxLines: 2 },
  code: { x: 17.5, y: 28.9, size: 2.6, maxWidth: 38.5 },
} as const;

/** Largura aproximada (em "em") de um texto em Arial negrito maiúsculo, para caber sem medir. */
function boldEmWidth(text: string): number {
  return Array.from(text).reduce((sum, character) => {
    if (character === ' ') return sum + 0.28;
    if ('IÍ1'.includes(character)) return sum + 0.3;
    if ('FLEÉJT'.includes(character)) return sum + 0.64;
    if ('MW'.includes(character)) return sum + 0.9;
    return sum + 0.76;
  }, 0);
}

/** Maior tamanho (mm) em que o texto cabe na largura, limitado a `maxSize`. */
export function fittedSize(text: string, maxWidth: number, maxSize: number): number {
  const em = boldEmWidth(text);
  if (em <= 0) return maxSize;
  return Math.round(Math.min(maxSize, maxWidth / em) * 100) / 100;
}

/** Tamanho do texto da faixa FRÁGIL (cabe ao lado da taça). */
export function fragileBadgeSize(text: string): number {
  const badge = MOVING_BOX_LAYOUT.fragileBadge;
  const room = badge.width - badge.icon - badge.gap * 3;
  return fittedSize(text, room, badge.size);
}

/** Tamanho do "FRÁGIL" da etiqueta separada (o máximo que cabe na largura). */
export function fragileTitleSize(text: string): number {
  const { title } = FRAGILE_LABEL_LAYOUT;
  return fittedSize(text, title.maxWidth, title.maxSize);
}

export function fragileLabelText(
  source: Pick<LabelSource, 'code' | 'fragile'>,
  format: FragileLabelFormat,
): FragileLabelText | null {
  if (!source.fragile) return null;
  const note = abbreviate(source.fragile.note.trim().replace(/\s+/g, ' '), MAX_FRAGILE_NOTE_CHARS);
  return { title: format.fragileTitle, note: format.fragileCaution(note), code: source.code };
}

/** Zona de silêncio do QR, em módulos (mínimo aceitável para leitura). */
export const QR_QUIET_MODULES = 2;

export function abbreviate(text: string, limit: number): string {
  const characters = Array.from(text);
  if (characters.length <= limit) return text;
  return (
    characters
      .slice(0, limit - 3)
      .join('')
      .trimEnd() + '...'
  );
}

export function buildLabelContent(source: LabelSource): LabelContent {
  const fragile = !!source.fragile;
  const limit = fragile ? MAX_FRAGILE_LABEL_ITEMS : MAX_LABEL_ITEMS;
  const visible = source.items.slice(0, limit);
  const category = source.category.trim();
  return {
    code: source.code,
    qrValue: source.code,
    category: category ? abbreviate(category, MAX_CATEGORY_CHARS) : null,
    items: visible.map((item) => ({
      name: abbreviate(item.name, MAX_ITEM_CHARS),
      quantity: item.quantity,
    })),
    hiddenCount: Math.max(0, source.items.length - limit),
    fragile,
  };
}

export function labelText(content: LabelContent, format: LabelTextFormat): LabelText {
  const lines = content.items.map((item) => format.itemLine(item.quantity, item.name));
  if (lines.length === 0) lines.push(format.noItems);
  if (content.hiddenCount > 0) lines.push(format.moreItems(content.hiddenCount));
  return {
    code: content.code,
    category: content.category ?? '',
    lines,
    ...(content.fragile ? { fragile: format.fragileBadge } : {}),
  };
}
