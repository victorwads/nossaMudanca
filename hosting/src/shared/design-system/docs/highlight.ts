export type CodeLanguage = 'json' | 'ts';
type TokenKind = 'comment' | 'key' | 'string' | 'number' | 'keyword' | 'punctuation' | 'plain';
interface Token {
  offset: number;
  text: string;
  kind: TokenKind;
}

const patterns: Record<CodeLanguage, RegExp> = {
  json: /(?<key>"(?:\\.|[^"\\])*")(?=\s*:)|(?<string>"(?:\\.|[^"\\])*")|(?<number>-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|(?<keyword>\b(?:true|false|null)\b)|(?<punctuation>[{}[\],:])/g,
  ts: /(?<comment>\/\/[^\r\n]*|\/\*[\s\S]*?\*\/)|(?<string>"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\[\s\S]|[^`\\])*`)|(?<number>\b(?:0[xX][a-fA-F0-9]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)(?:n)?\b)|(?<keyword>\b(?:as|async|await|boolean|break|case|class|const|continue|default|delete|else|enum|export|extends|false|for|from|function|if|implements|import|in|interface|let|never|new|null|number|of|private|protected|public|readonly|return|satisfies|string|switch|this|throw|true|type|typeof|undefined|unknown|var|void|while)\b)|(?<punctuation>[{}[\](),:;?.=>|&<>])/g,
};
const kinds = ['comment', 'key', 'string', 'number', 'keyword', 'punctuation'] as const;

/** Lightweight lexical highlighting; tokens retain the source verbatim and are rendered as text. */
export function highlightCode(code: string, language: CodeLanguage): Token[] {
  const tokens: Token[] = [];
  let offset = 0;
  for (const match of code.matchAll(patterns[language])) {
    if (match.index > offset) {
      tokens.push({ offset, text: code.slice(offset, match.index), kind: 'plain' });
    }
    const kind = kinds.find((name) => match.groups?.[name] !== undefined) ?? 'plain';
    tokens.push({ offset: match.index, text: match[0], kind });
    offset = match.index + match[0].length;
  }
  if (offset < code.length) tokens.push({ offset, text: code.slice(offset), kind: 'plain' });
  return tokens;
}
