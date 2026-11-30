const join = (parts: readonly (string | null | undefined)[], separator: string): string =>
  parts
    .map((part) => (part ?? '').trim())
    .filter(Boolean)
    .join(separator);

/** Caixa: código + nome + categoria + nota de frágil. */
export function boxText(box: {
  code: string;
  name?: string | null;
  category?: string | null;
  fragileNote?: string | null;
}): string {
  return join([box.code, box.name, box.category, box.fragileNote], ' · ');
}

/** Item: quantidade + nome + descrição. */
export function itemText(item: {
  name: string;
  quantity?: number | null;
  description?: string | null;
}): string {
  const name = item.name.trim();
  if (!name) return join([item.description], '');
  const quantity = item.quantity && item.quantity > 1 ? `${item.quantity} × ${name}` : name;
  return join([quantity, item.description], '. ');
}

/** Foto: descrição + texto lido na imagem. */
export function photoText(photo: {
  description?: string | null;
  extractedText?: string | null;
}): string {
  return join([photo.description, photo.extractedText], '\n');
}

/** Áudio: transcrição. */
export function audioText(audio: { transcript?: string | null }): string {
  return join([audio.transcript], '');
}
