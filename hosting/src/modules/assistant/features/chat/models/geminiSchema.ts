/**
 * Converte o JSON Schema das ferramentas (zod → draft 2020-12) no subconjunto OpenAPI 3.0 que
 * o Gemini aceita em FunctionDeclaration.parameters: anyOf [X, null] vira X com nullable,
 * exclusiveMinimum vira minimum e o que o Gemini não conhece (pattern, $schema, default,
 * limites de texto) sai. A validação completa continua no zod ao executar a ferramenta.
 */
export type GeminiSchema = Record<string, unknown>;

const PASSTHROUGH = ['type', 'description', 'minimum', 'maximum', 'minItems', 'maxItems', 'format'];
const FORMATS = new Set(['enum', 'date-time', 'int32', 'int64', 'float', 'double']);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNullSchema = (value: unknown) => isRecord(value) && value.type === 'null';

export function toGeminiSchema(schema: unknown): GeminiSchema {
  if (!isRecord(schema)) return { type: 'string' };
  const anyOf = Array.isArray(schema.anyOf) ? schema.anyOf : null;
  if (anyOf) {
    const options = anyOf.filter((option) => !isNullSchema(option));
    const nullable = options.length < anyOf.length;
    const description = typeof schema.description === 'string' ? schema.description : undefined;
    if (options.length === 1) {
      const single = toGeminiSchema(options[0]);
      return {
        ...single,
        ...(description ? { description } : {}),
        ...(nullable ? { nullable: true } : {}),
      };
    }
    return {
      anyOf: options.map(toGeminiSchema),
      ...(description ? { description } : {}),
      ...(nullable ? { nullable: true } : {}),
    };
  }
  const out: GeminiSchema = {};
  for (const key of PASSTHROUGH) {
    if (schema[key] === undefined) continue;
    if (key === 'format' && (typeof schema[key] !== 'string' || !FORMATS.has(schema[key])))
      continue;
    out[key] = schema[key];
  }
  if (Array.isArray(schema.type)) {
    const types = (schema.type as unknown[]).filter((type) => type !== 'null');
    out.type = types[0] ?? 'string';
    if (types.length < schema.type.length) out.nullable = true;
  }
  if (out.minimum === undefined && typeof schema.exclusiveMinimum === 'number') {
    out.minimum = schema.exclusiveMinimum;
  }
  if (Array.isArray(schema.enum)) {
    const values = (schema.enum as unknown[]).filter((value) => value !== null).map(String);
    out.type = 'string';
    out.enum = values;
  }
  if (isRecord(schema.properties)) {
    out.properties = Object.fromEntries(
      Object.entries(schema.properties).map(([name, value]) => [name, toGeminiSchema(value)]),
    );
    if (out.type === undefined) out.type = 'object';
  }
  if (Array.isArray(schema.required) && schema.required.length > 0) {
    out.required = schema.required;
  }
  if (schema.items !== undefined) out.items = toGeminiSchema(schema.items);
  if (out.type === undefined) out.type = 'string';
  return out;
}
