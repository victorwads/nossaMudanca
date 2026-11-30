import { appTools, toolInputJsonSchema } from '@nossa-mudanca/app-tools';
import { describe, expect, it } from 'vitest';
import { toGeminiSchema } from './geminiSchema';

const ALLOWED = new Set([
  'type',
  'description',
  'properties',
  'required',
  'items',
  'enum',
  'nullable',
  'anyOf',
  'minimum',
  'maximum',
  'minItems',
  'maxItems',
  'format',
]);

function keysOf(value: unknown, into = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((item) => keysOf(item, into));
  else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      into.add(key);
      if (key === 'properties')
        Object.values(child as object).forEach((item) => keysOf(item, into));
      else keysOf(child, into);
    }
  }
  return into;
}

describe('toGeminiSchema', () => {
  it('converte todas as ferramentas só com chaves aceitas pelo Gemini', () => {
    for (const tool of appTools) {
      const schema = toGeminiSchema(toolInputJsonSchema(tool));
      expect(schema.type, tool.name).toBe('object');
      for (const key of keysOf(schema)) expect(ALLOWED.has(key), `${tool.name}: ${key}`).toBe(true);
    }
  });

  it('anyOf com null vira nullable e exclusiveMinimum vira minimum', () => {
    expect(
      toGeminiSchema({
        type: 'object',
        properties: {
          parent: {
            description: 'mãe',
            anyOf: [{ type: 'string', pattern: 'x' }, { type: 'null' }],
          },
          width: { type: 'number', exclusiveMinimum: 0, maximum: 10 },
          kind: { type: 'string', enum: ['a', 'b'] },
        },
        required: ['kind'],
      }),
    ).toEqual({
      type: 'object',
      properties: {
        parent: { type: 'string', description: 'mãe', nullable: true },
        width: { type: 'number', minimum: 0, maximum: 10 },
        kind: { type: 'string', enum: ['a', 'b'] },
      },
      required: ['kind'],
    });
  });
});
