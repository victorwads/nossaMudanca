import { appTools } from '@nossa-mudanca/app-tools';
import { describe, expect, it } from 'vitest';
import { toolReference } from './toolReference';

describe('assistant tool reference', () => {
  it('includes every registered tool and renders its sample as valid JSON input', () => {
    expect(toolReference.map(({ name }) => name)).toEqual(appTools.map(({ name }) => name));
    for (const [index, tool] of appTools.entries()) {
      expect(tool.input.safeParse(JSON.parse(toolReference[index]!.example)).success).toBe(true);
    }
  });

  it('reads descriptions, enum types, nullability and optionality from the input schemas', () => {
    const fields = toolReference.find(({ name }) => name === 'update_box')?.fields;
    expect(fields).toEqual(
      expect.arrayContaining([
        {
          name: 'moveId',
          type: 'string',
          required: true,
          description: 'Move ID returned by list_moves.',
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
    const addItem = toolReference.find(({ name }) => name === 'add_item');
    expect(addItem?.fields).toContainEqual({ name: 'quantity', type: 'integer', required: false });
  });
});
