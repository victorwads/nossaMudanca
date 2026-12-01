import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ChatMarkdown } from './ChatMarkdown';

const render = (text: string) => renderToStaticMarkup(createElement(ChatMarkdown, { text }));
describe('ChatMarkdown', () => {
  it('renders prose formatting without exposing delimiters', () => {
    const result = render('**CR-001** · *amarela*\n\n- `kit`\n- [Caixa](/boxes/CR-001)');
    for (const tag of ['strong', 'em', 'ul', 'li', 'code', 'a'])
      expect(result).toContain(`<${tag}`);
    expect(result).toContain('href="/boxes/CR-001"');
    expect(result).not.toContain('**');
  });
  it('omits raw HTML, remote images and unsupported link schemes', () => {
    const result = render(
      '<b>Texto</b> ![Foto](https://example.org/photo) [Link](unknown:destination)',
    );
    expect(result).not.toMatch(/<b>|<img|href=/);
  });
});
