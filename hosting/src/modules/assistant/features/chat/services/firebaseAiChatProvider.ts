import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import type { FirebaseApp } from 'firebase/app';
import {
  AIError,
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  FunctionCallingMode,
  type Content,
  type EnhancedGenerateContentResponse,
  type FunctionDeclaration,
  type ObjectSchemaRequest,
  type Part,
} from 'firebase/ai';
import {
  ChatProviderError,
  type AssistantMessage,
  type ChatMessage,
  type ChatInlineImage,
  type ChatProvider,
  type ChatStreamEvent,
  type ChatToolDeclaration,
} from '../models/chatProvider';
import { toGeminiSchema } from '../models/geminiSchema';

/**
 * Gemini Flash usado no Google AI via Firebase AI Logic. Ver
 * https://firebase.google.com/docs/ai-logic/models — trocar aqui quando o modelo for aposentado.
 */
export const GEMINI_CHAT_MODEL = 'gemini-3.8-flash';

const toDeclaration = (tool: ChatToolDeclaration): FunctionDeclaration => ({
  name: tool.name,
  description: tool.description,
  parameters: toGeminiSchema(tool.parameters) as unknown as ObjectSchemaRequest,
});

/** Transcript genérico → conteúdo do Gemini (a resposta do modelo volta crua, com assinaturas). */
export function toGeminiContents(
  messages: readonly ChatMessage[],
  inlineImages?: ReadonlyMap<string, ChatInlineImage>,
): Content[] {
  return messages.map((message): Content => {
    if (message.role === 'user') {
      return {
        role: 'user',
        parts: [
          {
            type: 'text',
            text: message.text + (message.appContext ? `\n${message.appContext}` : ''),
          },
        ],
      };
    }
    if (message.role === 'tool') {
      return {
        // Gemini 3.6+ requires `user` for functionResponse on both Google backends.
        role: 'user',
        parts: message.results.map((result): Part => {
          const image = inlineImages?.get(result.id);
          return {
            type: 'functionResponse',
            functionResponse: {
              ...(result.id.startsWith('call-') ? {} : { id: result.id }),
              name: result.name,
              response: result.response,
              ...(image ? { parts: [{ type: 'inlineData', inlineData: image }] } : {}),
            },
          };
        }),
      };
    }
    if (isContent(message.raw)) return message.raw;
    const parts: Part[] = [];
    if (message.text) parts.push({ type: 'text', text: message.text });
    for (const call of message.toolCalls) {
      parts.push({ type: 'functionCall', functionCall: { name: call.name, args: call.args } });
    }
    return { role: 'model', parts };
  });
}

function isContent(value: unknown): value is Content {
  const content = value as Partial<Content> | null | undefined;
  return content?.role === 'model' && Array.isArray(content.parts) && content.parts.length > 0;
}

function chunkText(chunk: EnhancedGenerateContentResponse): string {
  try {
    return chunk.text();
  } catch {
    return '';
  }
}

function toProviderError(error: unknown): unknown {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return new ChatProviderError('aborted', error.message);
  }
  if (error instanceof TypeError && /failed to fetch|load failed|network/i.test(error.message))
    return new ChatProviderError('unavailable', error.message);
  if (!(error instanceof AIError)) return error;
  const text = error.message;
  const status = error.customErrorData?.status;
  const statusText = error.customErrorData?.statusText;
  const detail = [error.code, statusText]
    .filter((part): part is string => Boolean(part) && /^[\w .:/-]{1,60}$/.test(part ?? ''))
    .join(' · ');
  const info = {
    ...(typeof status === 'number' ? { status } : {}),
    ...(detail ? { detail } : {}),
  };
  if (/\bspend cap breached\b/i.test(text)) return new ChatProviderError('spend-cap', text, info);
  if (/app.?check/i.test(text)) return new ChatProviderError('app-check', text, info);
  if (
    /prepayment|credits?.*(?:depleted|exhausted|insufficient)|billing.*(?:disabled|not enabled|required)/i.test(
      text,
    )
  ) {
    return new ChatProviderError('credits', text, info);
  }
  if (/\b429\b|quota|resource.exhausted/i.test(text))
    return new ChatProviderError('quota', text, info);
  if (
    error.code === 'api-not-enabled' ||
    /\b(?:404|500|502|503|504)\b|not found|unavailable|failed to fetch/i.test(text)
  ) {
    return new ChatProviderError('unavailable', text, info);
  }
  return new ChatProviderError('unknown', text, info);
}

// Site key pública do app nossamudanca; projetos próprios podem sobrescrevê-la.
const DEFAULT_APP_CHECK_SITE_KEY = '6Ldm9DkuAAAAAIw-AiBkvhLa_Y5jxEG9jgbql1yw';
const appCheckApps = new WeakSet<FirebaseApp>();

let callCounter = 0;
const localCallId = () => {
  callCounter += 1;
  return `call-${Date.now().toString(36)}-${callCounter}`;
};

/**
 * Gemini pelo Firebase AI Logic, direto do navegador (sem backend). Sem estado: cada envio
 * manda o transcript inteiro. App Check: se a exigência estiver ligada no console, o app
 * precisa inicializar o App Check antes (docs/assistente.md).
 */
export function createFirebaseAiChatProvider(
  app: FirebaseApp,
  model: string = GEMINI_CHAT_MODEL,
): ChatProvider {
  const siteKey = import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY ?? DEFAULT_APP_CHECK_SITE_KEY;
  if (!appCheckApps.has(app)) {
    if (import.meta.env.DEV && import.meta.env.VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN) {
      Object.assign(globalThis, {
        FIREBASE_APPCHECK_DEBUG_TOKEN: import.meta.env.VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN,
      });
    }
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
    appCheckApps.add(app);
  }
  const ai = getAI(app, { backend: new GoogleAIBackend() });
  return {
    id: 'google-ai-studio',
    model,
    async *send({
      system,
      messages,
      tools,
      inlineImages,
      signal,
      forceTools,
    }): AsyncGenerator<ChatStreamEvent> {
      let response: EnhancedGenerateContentResponse;
      let streamedUsage: EnhancedGenerateContentResponse['usageMetadata'];
      try {
        const generative = getGenerativeModel(ai, {
          model,
          systemInstruction: system,
          ...(tools.length > 0
            ? {
                tools: [{ functionDeclarations: tools.map(toDeclaration) }],
                ...(forceTools
                  ? { toolConfig: { functionCallingConfig: { mode: FunctionCallingMode.ANY } } }
                  : {}),
              }
            : {}),
        });
        const result = await generative.generateContentStream(
          { contents: toGeminiContents(messages, inlineImages) },
          signal ? { signal } : undefined,
        );
        for await (const chunk of result.stream) {
          // Firebase 13 does not forward usageMetadata when it aggregates stream chunks.
          if (chunk.usageMetadata) streamedUsage = { ...streamedUsage, ...chunk.usageMetadata };
          const delta = chunkText(chunk);
          if (delta) yield { type: 'text', delta };
        }
        response = await result.response;
      } catch (error) {
        throw toProviderError(error);
      }
      // Streaming responses from the API can omit zero counts despite the SDK type.
      const usage = { ...streamedUsage, ...response.usageMetadata };
      yield {
        type: 'usage',
        usage: {
          inputTokens: usage.promptTokenCount ?? 0,
          cachedInputTokens: Math.min(
            usage.promptTokenCount ?? 0,
            usage.cachedContentTokenCount ?? 0,
          ),
          outputTokens: (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0),
        },
      };
      const calls = response.functionCalls() ?? [];
      const message: AssistantMessage = {
        role: 'assistant',
        text: chunkText(response),
        toolCalls: calls.map((call) => ({
          id: call.id ?? localCallId(),
          name: call.name,
          args: (call.args as Record<string, unknown> | undefined) ?? {},
        })),
        raw: response.candidates?.[0]?.content,
      };
      yield { type: 'message', message };
    },
  };
}
