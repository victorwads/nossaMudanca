/** Extract prose for speech. Tool entries are excluded by the caller, never parsed here. */
export function speechText(markdown: string): string {
  const text = markdown.trim();
  if (text.startsWith('{') || text.startsWith('[')) {
    try {
      JSON.parse(text);
      return '';
    } catch {
      // A normal sentence can begin with a Markdown link.
    }
  }
  return text
    .replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1[^\S\n]*$|(?![\s\S]))/gm, '')
    .replace(/^ {0,3}\[[^\]]+\]:[^\n]*$/gm, '')
    .replace(/!?\[([^\]\n]*)\]\((?:[^()\n]|\([^()\n]*\))*\)|!?\[([^\]\n]+)\]\[[^\]\n]*\]/g, '$1$2')
    .replace(/https?:\/\/[^\s)>]+/g, '')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/^\s*(?:>\s*)+/gm, '')
    .replace(/^\s*(?:#{1,6}[ \t]+|[-*+] [ \t]*|\d+[.)][ \t]+)/gm, '')
    .replace(/^ *[-_*:|= ]{3,}$/gm, '')
    .replace(/^[ \t]*\[[ xX]\] /gm, '')
    .replace(/\*\*\*|___|\*\*|__|~~|`+/g, '')
    .replace(/(?<![\p{L}\p{N}])([*_])(\S(?:[^\n]*?\S)?)\1(?![\p{L}\p{N}])/gu, '$2')
    .replace(/ *[|] */g, ', ')
    .replace(/(?:^|\n)[ \t]*,[ \t]*|[ \t]*,[ \t]*(?=\n|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Short utterances avoid speech engines that cut off long paragraphs. */
export function speechChunks(text: string, locale: string): string[] {
  const max = 220;
  const sentences =
    typeof Intl.Segmenter === 'function'
      ? Array.from(
          new Intl.Segmenter(locale, { granularity: 'sentence' }).segment(text),
          ({ segment }) => segment,
        )
      : [text];
  const chunks: string[] = [];
  for (const segment of sentences) {
    let remaining = segment.trim();
    while (remaining.length > max) {
      const boundary = remaining.lastIndexOf(' ', max);
      const split = boundary > 0 ? boundary : max;
      chunks.push(remaining.slice(0, split));
      remaining = remaining.slice(split).trim();
    }
    if (remaining) chunks.push(remaining);
  }
  return chunks;
}
