import { describe, expect, it } from 'vitest';
import { toolReference } from '../toolReference';
import { matchingGroups } from './AssistantTools.viewmodel';

describe('assistant reference navigation', () => {
  it('indexes each tool once under its official module', () => {
    const groups = matchingGroups('  ');
    expect(groups.map(({ id }) => id)).toEqual(['move', 'boxes', 'home', 'truck', 'chat']);
    expect(groups.flatMap(({ tools }) => tools)).toEqual(toolReference);
    expect(groups.every(({ id, tools }) => tools.every(({ module }) => module === id))).toBe(true);
  });

  it('filters names and titles case-insensitively without leaving empty anchors', () => {
    for (const query of [' MOVE_UPSERT ', 'Upsert move']) {
      expect(matchingGroups(query).map(({ tools }) => tools.map(({ name }) => name))).toEqual([
        ['move_upsert'],
      ]);
    }
    expect(matchingGroups('not-a-tool')).toEqual([]);
  });

  it('also finds tools by the translated title and summary', () => {
    const labels = {
      boxes_mark_reviewed: { title: 'Concluir revisão da caixa', summary: 'Grava os itens' },
    };
    expect(
      matchingGroups('REVISÃO', labels).flatMap(({ tools }) => tools.map(({ name }) => name)),
    ).toEqual(['boxes_mark_reviewed']);
    expect(matchingGroups('revisão')).toEqual([]);
  });
});
