/**
 * Porta genérica de chat com IA. O ViewModel fala só com ChatProvider; cada provedor (Firebase
 * AI Logic no navegador hoje, Genkit no backend no futuro) converte mensagens e ferramentas
 * para o próprio formato.
 */

/** Quem atende: 'google-ai-logic' (Gemini direto do app) ou 'backend' (Genkit, futuro). */
export type ChatProviderId = 'google-ai-logic' | 'backend';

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
}

export type ChatMessage =
  { role: 'user'; text: string } | AssistantMessage | { role: 'tool'; results: ChatToolResult[] };

/** Ferramenta oferecida ao modelo; parameters em JSON Schema (o provedor converte). */
export interface ChatToolDeclaration {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface ChatUsage {
  inputTokens: number;
  outputTokens: number;
}

export type ChatStreamEvent =
  | { type: 'text'; delta: string }
  | { type: 'usage'; usage: ChatUsage }
  /** Último evento: a resposta completa (texto + chamadas de ferramenta). */
  | { type: 'message'; message: AssistantMessage };

export interface ChatRequest {
  system: string;
  messages: readonly ChatMessage[];
  tools: readonly ChatToolDeclaration[];
  signal?: AbortSignal;
}

export interface ChatProvider {
  readonly id: ChatProviderId;
  readonly model: string;
  send(request: ChatRequest): AsyncIterable<ChatStreamEvent>;
}

/** Erro conhecido do provedor, para a tela mostrar uma mensagem útil. */
export type ChatProviderErrorCode = 'app-check' | 'quota' | 'unavailable' | 'aborted' | 'unknown';

export class ChatProviderError extends Error {
  constructor(
    readonly code: ChatProviderErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ChatProviderError';
  }
}
