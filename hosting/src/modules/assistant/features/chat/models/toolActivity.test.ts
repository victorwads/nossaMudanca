import { appTools } from '@nossa-mudanca/app-tools';
import { expect, it } from 'vitest';
import { historicalToolSummary, summarizeTool, toolActivity } from './toolActivity';

it('labels current, historical and unknown calls without leaking a technical ID into the row', () => {
  expect(toolActivity('move_get_overview', 'pt', 'Outra atividade')).toEqual(
    toolActivity('move_get', 'pt', 'Outra atividade'),
  );
  expect(toolActivity('boxes_search', 'en', 'Assistant activity')).toEqual({
    icon: 'search',
    title: 'Searching boxes',
  });
  expect(toolActivity('removed_tool', 'en', 'Assistant activity')).toEqual({
    icon: 'wrench',
    title: 'Assistant activity',
  });
});

it('summarizes search, review and listings from registry metadata', () => {
  for (const tool of appTools.filter(({ name }) =>
    /(?:^|_)list(?:_|$)|_search(?:_|$)/.test(name),
  )) {
    expect(tool.summarize, tool.name).toBeTypeOf('function');
  }
  expect(
    summarizeTool('boxes_search', {
      result: {
        hits: [
          { boxCode: 'CX-001', source: 'item' },
          { boxCode: 'CX-001', source: 'photo_description', path: 'p1' },
          { boxCode: 'CX-001', source: 'photo_text', path: 'p1' },
          { boxCode: 'CX-002', source: 'audio_transcript', path: 'a1' },
        ],
      },
    }),
  ).toEqual({
    pt: '2 caixas · 1 foto · 1 áudio',
    en: '2 boxes · 1 photo · 1 recording',
  });
  expect(
    summarizeTool('boxes_list_pending_review', {
      result: { boxes: [{ photos: [{}, {}] }, { audios: [{}] }, {}] },
    }),
  ).toEqual({
    pt: '3 caixas · 2 fotos · 1 áudio',
    en: '3 boxes · 2 photos · 1 recording',
  });
  expect(summarizeTool('boxes_list_boxes', { result: { boxes: [] } })).toEqual({
    pt: 'nenhuma caixa',
    en: 'no boxes',
  });
  expect(summarizeTool('home_list_models', { result: { standard: [{}], models: [{}] } })?.pt).toBe(
    '2 modelos',
  );
});

it('recovers summaries from complete history and omits unknown, errored or partial results', () => {
  expect(historicalToolSummary('move_list', JSON.stringify({ result: { moves: [{}] } }))?.pt).toBe(
    '1 mudança',
  );
  expect(historicalToolSummary('move_list', '{…')).toBeUndefined();
  expect(summarizeTool('move_list', { error: 'denied', result: { moves: [] } })).toBeUndefined();
  expect(summarizeTool('boxes_search', { result: { hits: [{}] } })).toBeUndefined();
  expect(summarizeTool('removed_tool', { result: {} })).toBeUndefined();
});
