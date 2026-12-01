import { appToolMetadata, assistantUiTools, assistantUiToolSchema } from '@nossa-mudanca/app-tools';
import type { DocAttribute } from '@design/docs';

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function schemaType(schema: Record<string, unknown>): string {
  if (schema.const !== undefined) return JSON.stringify(schema.const);
  if (Array.isArray(schema.enum))
    return schema.enum.map((value) => JSON.stringify(value)).join(' | ');
  const choices = schema.anyOf ?? schema.oneOf;
  if (Array.isArray(choices))
    return [...new Set(choices.map((choice) => schemaType(record(choice))))].join(' | ');
  if (schema.type === 'array') {
    if (Array.isArray(schema.prefixItems)) {
      return `[${schema.prefixItems.map((item) => schemaType(record(item))).join(', ')}]`;
    }
    const itemType = schemaType(record(schema.items));
    return itemType.includes(' | ') ? `(${itemType})[]` : `${itemType}[]`;
  }
  if (Array.isArray(schema.type))
    return schema.type.filter((type) => typeof type === 'string').join(' | ');
  return typeof schema.type === 'string' ? schema.type : 'unknown';
}

export function toolAttributes(schema: Record<string, unknown>): DocAttribute[] {
  // Use the input schema so fields filled by a Zod default are not marked required.
  const required = new Set(Array.isArray(schema.required) ? schema.required : []);
  return Object.entries(record(schema.properties)).map(([name, value]) => {
    const field = record(value);
    return {
      name,
      type: schemaType(field),
      required: required.has(name),
      ...(typeof field.description === 'string' ? { description: field.description } : {}),
    };
  });
}

// Read-only documentation: does not instantiate adapters, fetch data, or execute tools.
const chatTools = Object.entries(assistantUiTools).map(([name, tool]) => ({
  name,
  title: tool.title,
  description: tool.description,
  example: tool.example,
  module: 'chat' as const,
  inputSchema: assistantUiToolSchema(tool.input),
}));
export const toolReference = [...appToolMetadata, ...chatTools].map((tool) => ({
  ...tool,
  fields: toolAttributes(tool.inputSchema),
  example: JSON.stringify(tool.example, null, 2),
}));
