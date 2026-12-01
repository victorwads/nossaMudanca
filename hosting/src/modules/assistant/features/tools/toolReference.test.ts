import { appTools, assistantUiTools } from '@nossa-mudanca/app-tools';
import { describe, expect, it } from 'vitest';
import { toolReference } from './toolReference';

describe('assistant tool reference', () => {
  it('includes every registered tool and renders its sample as valid JSON input', () => {
    expect(toolReference.map(({ name }) => name)).toEqual([
      ...appTools.map(({ name }) => name),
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

  it('reads descriptions, enum types, nullability and optionality from the input schemas', () => {
    const fields = toolReference.find(({ name }) => name === 'boxes_update_box')?.fields;
    expect(fields).toEqual(
      expect.arrayContaining([
        {
          name: 'moveId',
          type: 'string',
          required: true,
          description: 'Move ID returned by move_list.',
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
