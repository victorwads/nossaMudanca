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

interface EvidenceRef {
  type: 'box' | 'photo' | 'audio';
  id: string;
}

function locationEvidence(results: readonly ChatToolResult[]) {
  const evidence = new Map<string, { ref: EvidenceRef; box: string }>();
  const add = (type: EvidenceRef['type'], id: string, box: string) => {
    const key = `${type}:${id}`;
    if (!evidence.has(key)) evidence.set(key, { ref: { type, id }, box });
  };
  for (const { name, response } of results) {
    if (name !== 'boxes_search' || !response.result || typeof response.result !== 'object')
      continue;
    const hits: unknown = (response.result as { hits?: unknown }).hits;
    if (!Array.isArray(hits)) continue;
    for (const hit of hits as unknown[]) {
      if (!hit || typeof hit !== 'object') continue;
      const { boxCode: code, path } = hit as { boxCode?: unknown; path?: unknown };
      if (typeof code !== 'string' || !BOX_CODE_PATTERN.test(code)) continue;
      add('box', code, code);
      if (typeof path !== 'string') continue;
      if (parsePhotoPath(path)?.boxCode === code) add('photo', path, code);
      else if (parseAudioPath(path)?.boxCode === code) add('audio', path, code);
    }
  }
  return evidence;
}

function minimalEvidence(refs: readonly EvidenceRef[]) {
  const photos = refs.filter(({ type }) => type === 'photo').slice(0, 2);
  const audio = photos.length ? [] : refs.filter(({ type }) => type === 'audio').slice(0, 1);
  return [...photos, ...audio, ...refs.filter(({ type }) => type === 'box').slice(0, 2)];
}

/** Keep the model's choices, but only attach real hits and never copy their descriptions. */
export function selectedLocationEvidence(results: readonly ChatToolResult[], selection: unknown) {
  if (!Array.isArray(selection)) return [];
  const available = locationEvidence(results);
  const choices = new Map<string, EvidenceRef>();
  for (const item of selection as unknown[]) {
    if (!item || typeof item !== 'object') continue;
    const { type, id } = item as { type?: unknown; id?: unknown };
    if (typeof type !== 'string' || typeof id !== 'string') continue;
    const key = `${type}:${id}`;
    const seen = available.get(key);
    if (seen) choices.set(key, seen.ref);
  }
  return minimalEvidence([...choices.values()]);
}

/** If the model did not select evidence, attach only hits for boxes named in its answer. */
export function locationEvidenceForAnswer(results: readonly ChatToolResult[], answer: string) {
  const codes = new Set(answer.toUpperCase().match(/\b(?:CX|CR|CI)-\d+\b/g));
  return minimalEvidence(
    [...locationEvidence(results).values()]
      .filter(({ box }) => codes.has(box))
      .map(({ ref }) => ref),
  );
}
