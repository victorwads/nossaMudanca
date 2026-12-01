import type { ChatTool } from './chatTurn';

export const jsonBytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;
const normalized = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
const domains = {
  boxes:
    /\b(caixas?|boxes?|cx-\d+|cr-\d+|ci-\d+|guardei|guarde|embalad[oa]s?|packed|itens?|items?|fotos?|photos?|audios?|recordings?|ocr|transcri\w*)\b/,
  home: /\b(planta|floor plan|apartamento|apartment|novo lar|new home|moveis|movel|furniture|comodos?|rooms?|texturas?|textures?|materiais?|materials?)\b/,
  truck: /\b(transporte|transport|truck|caminhao|carro|carga|cargo)\b/,
  move: /\b(mudancas?|moving|moves?|enderecos?|address|horarios?|membros?|members?|datas?)\b/,
};

/** Stable by scope, not by tool result, date or message ID. Ambiguous turns retain all tools. */
export function selectChatTools(
  tools: readonly ChatTool[],
  userText: string,
  previousUserText = '',
) {
  const find = (text: string) =>
    Object.entries(domains)
      .filter(([, rule]) => rule.test(normalized(text)))
      .map(([domain]) => domain);
  const requested = find(userText);
  const scopes = new Set(requested.length ? requested : find(previousUserText));
  if (!scopes.size) return tools;
  return tools
    .filter(
      ({ declaration: { name } }) => name === 'ui_show' || scopes.has(name.split('_')[0] ?? ''),
    )
    .sort((a, b) => a.declaration.name.localeCompare(b.declaration.name, 'en'));
}
