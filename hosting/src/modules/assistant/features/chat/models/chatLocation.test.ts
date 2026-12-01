import { expect, it } from 'vitest';
import { locationEvidenceForAnswer, selectedLocationEvidence } from './chatLocation';
import { ASSISTANT_SYSTEM } from './systemPrompt';
import type { ChatToolResult } from './chatProvider';

const photo = 'moves/test/boxes/CX-014/photos/iphone';
const audio = 'moves/test/boxes/CX-014/audios/iphone';
const unrelated = 'moves/test/boxes/CX-006/photos/adapters';
const results: ChatToolResult[] = [
  {
    id: 'search',
    name: 'boxes_search',
    response: {
      result: {
        hits: [
          { boxCode: 'CX-014', path: photo, snippet: 'Caixa verde do iPhone com desgaste' },
          { boxCode: 'CX-014', path: audio, snippet: 'Guardei a caixa do iPhone na CX-014.' },
          { boxCode: 'CX-006', path: unrelated, snippet: 'Adaptadores' },
        ],
      },
    },
  },
];

it('keeps the selected iPhone photo without an automatic caption or a redundant recording', () => {
  expect(
    selectedLocationEvidence(results, [
      { type: 'box', id: 'CX-014' },
      { type: 'audio', id: audio },
      { type: 'photo', id: photo, caption: 'Caixa verde com desgaste' },
      { type: 'photo', id: 'moves/test/boxes/CX-014/photos/invented' },
    ]),
  ).toEqual([
    { type: 'photo', id: photo },
    { type: 'box', id: 'CX-014' },
  ]);
  expect(locationEvidenceForAnswer(results, 'A caixa do iPhone está na CX-014.')).toEqual([
    { type: 'photo', id: photo },
    { type: 'box', id: 'CX-014' },
  ]);
});

it('keeps an audio recording when it is the chosen evidence', () => {
  expect(selectedLocationEvidence(results, [{ type: 'audio', id: audio }])).toEqual([
    { type: 'audio', id: audio },
  ]);
});

it('does not attach irrelevant results when the requested thing was not found', () => {
  expect(locationEvidenceForAnswer(results, 'Não achei.')).toEqual([]);
  expect(locationEvidenceForAnswer([], 'Não achei.')).toEqual([]);
});

it('provides short examples for exact, similar, and absent matches', () => {
  expect(ASSISTANT_SYSTEM).toContain('A caixa do iPhone está na CX-014.');
  expect(ASSISTANT_SYSTEM).toContain('Não achei exatamente');
  expect(ASSISTANT_SYSTEM).toContain('Não achei.');
});
