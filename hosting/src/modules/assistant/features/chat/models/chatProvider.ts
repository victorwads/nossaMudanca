/**
 * Porta genérica de chat com IA. O ViewModel fala só com ChatProvider; cada provedor (Firebase
 * AI Logic no navegador hoje, Genkit no backend no futuro) converte mensagens e ferramentas
 * para o próprio formato.
 */

export type ChatProviderId = 'google-ai-studio' | 'gemini-nano-local' | 'openai' | 'anthropic';

export interface ChatSource {
  provider: ChatProviderId;
  model: string;
}

export interface ChatToolCall {
  /** ID da chamada (o Gemini Developer API não manda: geramos um local). */
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export interface ChatToolResult {
  id: string;
  name: string;
  response: Record<string, unknown>;
}

export interface AssistantMessage {
  role: 'assistant';
  text: string;
  toolCalls: ChatToolCall[];
  /** Conteúdo cru do provedor (ex.: assinaturas de raciocínio do Gemini), reenviado como veio. */
  raw?: unknown;
  source?: ChatSource;
}

export type ChatMessage =
  | { role: 'user'; text: string; appContext?: string }
  | AssistantMessage
  | { role: 'tool'; results: ChatToolResult[] };

/** Ferramenta oferecida ao modelo; parameters em JSON Schema (o provedor converte). */
export interface ChatToolDeclaration {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface ChatUsage {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens?: number;
  estimated?: boolean;
}

export type ChatStreamEvent =
  | { type: 'text'; delta: string }
  | { type: 'usage'; usage: ChatUsage }
  /** Último evento: a resposta completa (texto + chamadas de ferramenta). */
  | { type: 'message'; message: AssistantMessage };

export interface ChatInlineImage {
  mimeType: string;
  data: string;
}

export interface ChatRequest {
  system: string;
  messages: readonly ChatMessage[];
  tools: readonly ChatToolDeclaration[];
  /** Transient vision data keyed by tool call id; never part of ChatMessage/history. */
  inlineImages?: ReadonlyMap<string, ChatInlineImage>;
  forceTools?: boolean;
  /** Final answer after the tool loop, with evidence already in the text. */
  finalAnswer?: boolean;
  signal?: AbortSignal;
}

export interface ChatProvider {
  readonly id: ChatProviderId;
  readonly model: string;
  readonly modelTimeoutMs?: number;
  send(request: ChatRequest): AsyncIterable<ChatStreamEvent>;
}

/** Erro conhecido do provedor, para a tela mostrar uma mensagem útil. */
export type ChatProviderErrorCode =
  | 'app-check'
  | 'openai-key'
  | 'anthropic-key'
  | 'openai-flex'
  | 'quota'
  | 'credits'
  | 'spend-cap'
  | 'unavailable'
  | 'requires-tools'
  | 'aborted'
  | 'unknown';

export const canFallback = (error: unknown): error is ChatProviderError =>
  error instanceof ChatProviderError &&
  (error.code === 'quota' ||
    error.code === 'credits' ||
    error.code === 'openai-key' ||
    error.code === 'anthropic-key' ||
    error.code === 'openai-flex' ||
    error.code === 'spend-cap' ||
    error.code === 'unavailable' ||
    error.code === 'requires-tools');

/** Safe facts about a provider failure: no keys, prompts or response bodies. */
export interface ChatProviderErrorInfo {
  /** HTTP status of the provider response, when there was one. */
  status?: number;
  /** Provider error code or status text (e.g. invalid_api_key), never free text. */
  detail?: string;
}

export class ChatProviderError extends Error {
  constructor(
    readonly code: ChatProviderErrorCode,
    message: string,
    readonly info: ChatProviderErrorInfo = {},
  ) {
    super(message);
    this.name = 'ChatProviderError';
  }
}

export interface ChatProviderFailure {
  provider: ChatProviderId;
  error: unknown;
}

export class ChatProvidersError extends Error {
  constructor(readonly failures: readonly ChatProviderFailure[]) {
    super('Chat provider failed', { cause: failures.at(-1)?.error });
    this.name = 'ChatProvidersError';
  }
}
