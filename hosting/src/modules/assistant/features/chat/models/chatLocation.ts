import { BOX_CODE_PATTERN, parsePhotoPath, parseAudioPath } from '@nossa-mudanca/app-tools';
import type { ChatToolResult } from './chatProvider';

export function isLocationQuestion(text: string) {
  const plain = text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
  return /\b(onde (esta|estao|ficou|guardei|coloquei|foi parar)|em (que|qual|quais) caixas?|where (is|are|did i)|which box|achar (uma|a) caixa|encontrar (uma|a) caixa|quais caixas? (tem|contem))\b/.test(
    plain,
  );
}

const lookupTools = new Map([
  ['boxes_search', 2],
  ['ui_show', 1],
]);
export function locationToolAllowed(name: string, used: number) {
  if (name === 'tools_enable_domains' || name === 'tools_describe') return used < 2;
  return used < (lookupTools.get(name) ?? 0);
}

export function locationCandidates(results: readonly ChatToolResult[]) {
  const boxes = new Map<string, { type: 'box'; id: string; caption?: string }>();
  const media = new Map<string, { type: 'photo' | 'audio'; id: string; caption?: string }>();
  for (const { name, response } of results) {
    if (name !== 'boxes_search' || !response.result || typeof response.result !== 'object')
      continue;
    const hits: unknown = (response.result as { hits?: unknown }).hits;
    if (!Array.isArray(hits)) continue;
    for (const hit of hits as unknown[]) {
      if (!hit || typeof hit !== 'object') continue;
      const {
        boxCode: code,
        path,
        snippet,
      } = hit as { boxCode?: unknown; path?: unknown; snippet?: unknown };
      if (
        typeof code !== 'string' ||
        !BOX_CODE_PATTERN.test(code) ||
        (!boxes.has(code) && boxes.size >= 3)
      )
        continue;
      const caption =
        typeof snippet === 'string' && snippet.trim() ? snippet.trim().slice(0, 220) : undefined;
      if (!boxes.has(code))
        boxes.set(code, { type: 'box', id: code, ...(caption ? { caption } : {}) });
      if (typeof path !== 'string' || media.size >= 3 || media.has(path)) continue;
      const photo = parsePhotoPath(path);
      const audio = parseAudioPath(path);
      if (photo?.boxCode === code)
        media.set(path, { type: 'photo', id: path, ...(caption ? { caption } : {}) });
      else if (audio?.boxCode === code)
        media.set(path, { type: 'audio', id: path, ...(caption ? { caption } : {}) });
    }
  }
  return [...boxes.values(), ...media.values()];
}
