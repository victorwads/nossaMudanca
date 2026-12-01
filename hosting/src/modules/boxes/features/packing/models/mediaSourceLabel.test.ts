import { expect, test } from 'vitest';
import { mediaSourceLabel } from './mediaSourceLabel';

const labels = {
  manual: 'Manual',
  device: 'No aparelho',
  cloud: 'Vertex AI',
  mcp: 'MCP',
  ai: 'IA',
};
const at = '2026-10-08T13:00:00.000Z';

test('names both sources of a mixed transcription with their recorded models', () => {
  expect(
    mediaSourceLabel(
      { via: 'mixed', models: ['gemini-nano', 'gemini-3.8-flash'], at },
      'ai',
      labels,
    ),
  ).toEqual(['No aparelho · gemini-nano', 'Vertex AI · gemini-3.8-flash']);
});

test('preserves the distinction between unknown, legacy AI, manual and MCP', () => {
  expect(mediaSourceLabel(null, null, labels)).toBeNull();
  expect(mediaSourceLabel(null, 'ai', labels)).toEqual(['IA']);
  expect(mediaSourceLabel(null, 'user', labels)).toEqual(['Manual']);
  expect(mediaSourceLabel({ via: 'mcp', model: 'mcp', at }, 'ai', labels)).toEqual(['MCP']);
  expect(mediaSourceLabel({ via: 'mcp', model: 'test-model', at }, 'ai', labels)).toEqual([
    'MCP · test-model',
  ]);
});
