/** Dados mínimos que qualquer módulo envia para gerar uma etiqueta. */
export interface LabelSource {
  code: string;
  category: string;
  items: readonly { name: string; quantity: number }[];
}

export interface LabelContent {
  code: string;
  /** Valor do QR: o próprio código da caixa, não um link. */
  qrValue: string;
  category: string | null;
  items: { name: string; quantity: number }[];
  hiddenCount: number;
}

/** Textos finais (já traduzidos) desenhados na etiqueta. */
export interface LabelText {
  code: string;
  category: string;
  lines: string[];
}

export interface LabelTextFormat {
  noItems: string;
  itemLine: (quantity: number, name: string) => string;
  moreItems: (count: number) => string;
}

export const MAX_LABEL_ITEMS = 3;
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
} as const;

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
  const visible = source.items.slice(0, MAX_LABEL_ITEMS);
  const category = source.category.trim();
  return {
    code: source.code,
    qrValue: source.code,
    category: category ? abbreviate(category, MAX_CATEGORY_CHARS) : null,
    items: visible.map((item) => ({
      name: abbreviate(item.name, MAX_ITEM_CHARS),
      quantity: item.quantity,
    })),
    hiddenCount: Math.max(0, source.items.length - MAX_LABEL_ITEMS),
  };
}

export function labelText(content: LabelContent, format: LabelTextFormat): LabelText {
  const lines = content.items.map((item) => format.itemLine(item.quantity, item.name));
  if (lines.length === 0) lines.push(format.noItems);
  if (content.hiddenCount > 0) lines.push(format.moreItems(content.hiddenCount));
  return { code: content.code, category: content.category ?? '', lines };
}
