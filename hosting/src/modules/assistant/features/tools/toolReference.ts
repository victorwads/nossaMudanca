import {
  appToolMetadata,
  assistantUiTools,
  assistantUiToolSchema,
  type ToolAnnotations,
} from '@nossa-mudanca/app-tools';
import type { DocAttribute } from '@design/docs';
import { discoveryReference } from '../chat/models/chatToolCatalog';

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

type UiTool = (typeof assistantUiTools)[keyof typeof assistantUiTools];
export type ToolAccess = 'read' | 'write' | 'remove';

function accessOf({ readOnlyHint, destructiveHint }: ToolAnnotations): ToolAccess {
  if (destructiveHint) return 'remove';
  return readOnlyHint ? 'read' : 'write';
}

// Read-only documentation: does not instantiate adapters, fetch data, or execute tools.
const dataTools = appToolMetadata.map((tool) => ({
  ...tool,
  access: accessOf(tool.annotations),
}));
const chatTools = [
  {
    ...discoveryReference,
    icon: 'layers',
    module: 'chat' as const,
    access: undefined as ToolAccess | undefined,
  },
  ...(Object.entries(assistantUiTools) as [keyof typeof assistantUiTools, UiTool][]).map(
    ([name, tool]) => ({
      name,
      title: tool.title,
      description: tool.description,
      example: tool.example,
      icon: tool.icon,
      module: 'chat' as const,
      inputSchema: assistantUiToolSchema(tool.input),
      access: undefined as ToolAccess | undefined,
    }),
  ),
];
export const toolReference = [...dataTools, ...chatTools].map((tool) => ({
  ...tool,
  fields: toolAttributes(tool.inputSchema),
  example: JSON.stringify(tool.example, null, 2),
}));
