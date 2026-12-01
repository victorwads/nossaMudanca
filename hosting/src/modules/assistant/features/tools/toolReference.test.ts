import { appTools, assistantUiTools } from '@nossa-mudanca/app-tools';
import { describe, expect, it } from 'vitest';
import en from './i18n/en';
import pt from './i18n/pt';
import { toolReference } from './toolReference';

describe('assistant tool reference', () => {
  it('includes every registered tool and renders its sample as valid JSON input', () => {
    expect(toolReference.map(({ name }) => name)).toEqual([
      ...appTools.map(({ name }) => name),
      'tools_enable_domains',
      ...Object.keys(assistantUiTools),
    ]);
    for (const [index, tool] of appTools.entries()) {
      const reference = toolReference[index]!;
      expect(reference).toMatchObject({ module: tool.module, moduleTitle: tool.moduleTitle });
      expect(reference.inputSchema.type).toBe('object');
      expect(tool.input.safeParse(JSON.parse(reference.example)).success).toBe(true);
    }
  });

  it('documents the chat-only presentation with an example accepted by its real schema', () => {
    const tool = toolReference.find(({ name }) => name === 'ui_show')!;
    expect(tool.module).toBe('chat');
    expect(assistantUiTools.ui_show.input.safeParse(JSON.parse(tool.example)).success).toBe(true);
    expect(tool.fields).toContainEqual(
      expect.objectContaining({ name: 'display', required: false }),
    );
  });

  it('documents the chat-only domain discovery tool with its real input', () => {
    const tool = toolReference.find(({ name }) => name === 'tools_enable_domains')!;
    expect(tool.module).toBe('chat');
    expect(tool.fields).toContainEqual(
      expect.objectContaining({ name: 'domains', required: true }),
    );
    expect(JSON.parse(tool.example)).toEqual({ domains: ['boxes', 'home'] });
  });

  it('has a pt and en title and summary for every documented tool', () => {
    for (const catalog of [pt, en]) {
      expect(Object.keys(catalog.labels).sort()).toEqual(
        toolReference.map(({ name }) => name).sort(),
      );
      for (const { title, summary } of Object.values(catalog.labels)) {
        expect(title.trim()).not.toBe('');
        expect(summary.trim()).not.toBe('');
      }
    }
  });

  it('classifies data tools by what they do to the move', () => {
    const access = (name: string) => toolReference.find((tool) => tool.name === name)?.access;
    expect(access('boxes_get_box')).toBe('read');
    expect(access('boxes_mark_reviewed')).toBe('write');
    expect(access('home_remove_furniture')).toBe('remove');
    expect(access('ui_show')).toBeUndefined();
  });

  it('reads descriptions, enum types, nullability and optionality from the input schemas', () => {
    const fields = toolReference.find(({ name }) => name === 'boxes_update_box')?.fields;
    expect(fields).toEqual(
      expect.arrayContaining([
        {
          name: 'moveId',
          type: 'string',
          required: false,
          description: expect.stringContaining(
            'Optional. Move ID from move_list.',
          ) as unknown as string,
        },
        {
          name: 'dimensions',
          type: 'object | null',
          required: false,
          description: 'Use null to clear the dimensions.',
        },
        expect.objectContaining({ name: 'transport', type: '"truck" | "car"', required: false }),
      ]),
    );
    const addItem = toolReference.find(({ name }) => name === 'boxes_upsert_item');
    expect(addItem?.fields).toContainEqual({ name: 'quantity', type: 'integer', required: false });
  });
});
