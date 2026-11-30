import { describe, expect, it } from 'vitest';
import { highlightCode } from './highlight';

describe('documentation highlighting', () => {
  it('preserves JSON and separates escaped strings, keys, numbers, and keywords', () => {
    const code = JSON.stringify({ key: 'escaped " quote', amount: -100, flag: null });
    const tokens = highlightCode(code, 'json');
    expect(tokens.map(({ text }) => text).join('')).toBe(code);
    expect(
      tokens
        .filter(({ kind }) => ['key', 'string', 'number', 'keyword'].includes(kind))
        .map(({ kind }) => kind),
    ).toEqual(['key', 'string', 'key', 'number', 'key', 'keyword']);
  });
  it('preserves TypeScript and treats strings and comments as complete tokens', () => {
    const code = 'const route = `https://test`; // string\n/* a comment */\n';
    const tokens = highlightCode(code, 'ts');
    expect(tokens.map(({ text }) => text).join('')).toBe(code);
    expect(
      tokens
        .filter(({ kind }) => ['comment', 'string', 'keyword'].includes(kind))
        .map(({ kind }) => kind),
    ).toEqual(['keyword', 'string', 'comment', 'comment']);
  });
});
