import { UserFacingError, z, type Genkit } from 'genkit';
import { AI_PROVIDERS, normalizePreference, resolveProvider, type AiPreference, type AiProvider, type AiTask } from '../providers.js';
import { normalizeUsage, type NormalizedUsage } from '../usage.js';

const TASK: AiTask = 'describe_photo';

export const DescribePhotoInputSchema = z.object({
  image: z.object({
    url: z.string().min(1).describe('URL https (ex.: link temporário da foto) ou data: URL em base64'),
    contentType: z.string().optional().describe('image/jpeg, image/png, image/webp…'),
  }),
  moveId: z.string().optional(),
  boxCode: z.string().optional(),
  hint: z.string().max(500).optional().describe('Contexto opcional, ex.: nome/categoria da caixa'),
  language: z.string().optional().describe('Idioma da resposta (padrão pt-BR)'),
  provider: z.enum(['auto', 'gemini', ...AI_PROVIDERS]).optional().describe('Sobrescreve a preferência do usuário'),
});

export const PhotoAnalysisSchema = z.object({
  description: z.string().describe('Descrição objetiva do que aparece na foto'),
  extractedText: z.string().describe('Texto visível na imagem (OCR); string vazia se não houver'),
  items: z
    .array(z.object({ name: z.string(), quantity: z.number().int().min(1).default(1) }))
    .default([])
    .describe('Objetos identificáveis, para sugerir itens da caixa'),
});

export const NormalizedUsageSchema = z.object({
  provider: z.enum(AI_PROVIDERS),
  model: z.string(),
  task: z.string(),
  kind: z.enum(['generate', 'embedding', 'transcription']),
  modalities: z.array(z.enum(['text', 'image', 'audio'])),
  requests: z.number(),
  inputTokens: z.number(),
  cachedInputTokens: z.number(),
  outputTokens: z.number(),
  reasoningTokens: z.number(),
  images: z.number(),
  audioFiles: z.number(),
});

export const DescribePhotoOutputSchema = PhotoAnalysisSchema.extend({
  provider: z.enum(AI_PROVIDERS),
  model: z.string(),
  fallback: z.boolean(),
  usage: NormalizedUsageSchema,
});

export type DescribePhotoInput = z.input<typeof DescribePhotoInputSchema>;
export type DescribePhotoOutput = z.infer<typeof DescribePhotoOutputSchema>;

export interface DescribePhotoDeps {
  available: readonly AiProvider[];
  /** Preferência salva do usuário (users/{uid}.ai.visionProvider). */
  loadPreference(uid: string, task: AiTask): Promise<AiPreference>;
  /** Registro único do consumo (users/{uid}/aiUsage). */
  recordUsage(uid: string, usage: NormalizedUsage): Promise<unknown>;
  /** Sobrescreve o modelo por provedor (testes/experimentos). */
  models?: Partial<Record<AiProvider, string>>;
}

export function buildDescribePhotoPrompt(input: { language?: string; hint?: string }): string {
  return [
    `Você analisa fotos de uma mudança residencial. Responda em ${input.language ?? 'pt-BR'}.`,
    'Descreva objetivamente o conteúdo (caixa aberta, objetos, etiquetas).',
    'Transcreva em extractedText TODO texto legível (etiquetas, rótulos, escrita à mão), sem inventar; use "" se não houver.',
    'Liste em items os objetos identificáveis com a quantidade aproximada.',
    input.hint ? `Contexto: ${input.hint}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Flow describePhoto (visão + OCR). O uid vem do contexto da ação (`context.auth.uid`),
 * nunca da entrada, para o chamador (ex.: a função mcp) repassar o usuário já autenticado.
 */
export function defineDescribePhotoFlow(ai: Genkit, deps: DescribePhotoDeps) {
  return ai.defineFlow(
    { name: 'describePhoto', inputSchema: DescribePhotoInputSchema, outputSchema: DescribePhotoOutputSchema },
    async (input, { context }) => {
      const uid = typeof context?.auth?.uid === 'string' ? context.auth.uid : '';
      if (!uid) throw new UserFacingError('UNAUTHENTICATED', 'describePhoto exige context.auth.uid.');
      const preference = input.provider ? normalizePreference(input.provider) : await deps.loadPreference(uid, TASK);
      let choice;
      try {
        choice = resolveProvider({ task: TASK, preference, available: deps.available, models: deps.models });
      } catch (error) {
        throw new UserFacingError('FAILED_PRECONDITION', (error as Error).message);
      }
      const response = await ai.generate({
        model: choice.model,
        prompt: [
          { text: buildDescribePhotoPrompt(input) },
          { media: { url: input.image.url, contentType: input.image.contentType } },
        ],
        output: { schema: PhotoAnalysisSchema },
      });
      const analysis = response.output;
      if (!analysis) throw new UserFacingError('INTERNAL', 'O modelo não devolveu a análise no formato esperado.');
      const usage = normalizeUsage({
        provider: choice.provider,
        model: choice.model,
        task: TASK,
        modalities: ['text', 'image'],
        usage: response.usage,
      });
      await deps.recordUsage(uid, usage);
      return { ...PhotoAnalysisSchema.parse(analysis), provider: choice.provider, model: usage.model, fallback: choice.fallback, usage };
    },
  );
}
