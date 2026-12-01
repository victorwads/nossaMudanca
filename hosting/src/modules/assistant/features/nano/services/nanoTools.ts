import { NanoUnavailableError, type NanoUsage } from './nanoModel';

interface NanoToolDeclaration {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}
export interface NanoToolCall {
  callId: string;
  name: string;
  arguments: Record<string, unknown>;
}
interface ToolSuccess {
  callId: string;
  name: string;
  result: { type: 'object'; value: Record<string, unknown> }[];
}
interface ToolError {
  callId: string;
  name: string;
  errorMessage: string;
}
type Part =
  | { type: 'text'; value: string }
  | { type: 'image'; value: Blob }
  | { type: 'tool-call' | 'tool-response'; value: object };
export interface NanoToolMessage {
  role: 'user' | 'assistant';
  content: Part[];
}
interface ToolOptions {
  expectedInputs: { type: string; languages?: string[] }[];
  expectedOutputs: { type: string; languages?: string[] }[];
  tools: readonly NanoToolDeclaration[];
  initialPrompts?: { role: 'system'; content: string }[];
  signal?: AbortSignal;
}
interface ToolSession {
  destroy(): void;
  prompt: (messages: NanoToolMessage[], options?: { signal: AbortSignal }) => Promise<unknown>;
}
interface ToolGlobals {
  LanguageModel?: {
    availability(options: ToolOptions): Promise<string>;
    create(options: ToolOptions): Promise<ToolSession>;
  };
  LanguageModelToolCall?: new (call: NanoToolCall) => object;
  LanguageModelToolSuccess?: new (result: ToolSuccess) => object;
  LanguageModelToolError?: new (error: ToolError) => object;
}
export class NanoToolsUnavailableError extends Error {}
const api = () => globalThis as ToolGlobals;
const text = { type: 'text', languages: ['en'] };

export function nanoToolCallingEnabled() {
  const globals = api();
  return (
    typeof globals.LanguageModelToolCall === 'function' &&
    typeof globals.LanguageModelToolSuccess === 'function' &&
    typeof globals.LanguageModelToolError === 'function'
  );
}

export function nanoToolCall(call: NanoToolCall): Part {
  const Call = api().LanguageModelToolCall;
  if (!Call) throw new NanoToolsUnavailableError();
  return { type: 'tool-call', value: new Call(call) };
}

export function nanoToolResult(
  callId: string,
  name: string,
  result: Record<string, unknown>,
): Part {
  const { LanguageModelToolSuccess: Success, LanguageModelToolError: Failure } = api();
  if (!Success || !Failure) throw new NanoToolsUnavailableError();
  return {
    type: 'tool-response',
    value:
      typeof result.error === 'string'
        ? new Failure({ callId, name, errorMessage: result.error })
        : new Success({ callId, name, result: [{ type: 'object', value: result }] }),
  };
}

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** Chrome tool requests are inert. The caller validates/dispatches; nothing executes here. */
export async function promptNanoTools({
  messages,
  tools,
  system,
  signal,
  onUsage,
}: {
  messages: NanoToolMessage[];
  tools: readonly NanoToolDeclaration[];
  system?: string;
  signal?: AbortSignal | undefined;
  onUsage?: (usage: NanoUsage) => void;
}) {
  signal?.throwIfAborted();
  const lm = api().LanguageModel;
  if (!lm || !globalThis.isSecureContext) throw new NanoUnavailableError();
  if (!nanoToolCallingEnabled()) throw new NanoToolsUnavailableError();
  const expectedInputs = [text, { type: 'tool-response' }, { type: 'tool-call' }];
  if (messages.some(({ content }) => content.some(({ type }) => type === 'image')))
    expectedInputs.push({ type: 'image' });
  const options = { expectedInputs, expectedOutputs: [text, { type: 'tool-call' }], tools };
  let session: ToolSession;
  try {
    const available = await lm.availability(options);
    signal?.throwIfAborted();
    if (available !== 'available') throw new NanoToolsUnavailableError();
    session = await lm.create({
      ...options,
      ...(system ? { initialPrompts: [{ role: 'system', content: system }] } : {}),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    signal?.throwIfAborted();
    if (error instanceof DOMException && error.name === 'NotSupportedError')
      throw new NanoToolsUnavailableError();
    throw error;
  }
  try {
    signal?.throwIfAborted();
    const output = await session.prompt(messages, signal ? { signal } : undefined);
    signal?.throwIfAborted();
    if (!Array.isArray(output)) throw new NanoToolsUnavailableError();
    const parts: unknown[] = output;
    const calls: NanoToolCall[] = [];
    const ids = new Set<string>();
    const lines: string[] = [];
    for (const part of parts) {
      if (!record(part)) throw new TypeError('Invalid Nano tool response');
      if (part.type === 'text' && typeof part.value === 'string') {
        lines.push(part.value);
        continue;
      }
      const call = part.value;
      if (
        part.type !== 'tool-call' ||
        !record(call) ||
        typeof call.callId !== 'string' ||
        typeof call.name !== 'string' ||
        !record(call.arguments) ||
        ids.has(call.callId) ||
        !tools.some(({ name }) => name === call.name)
      )
        throw new TypeError('Invalid Nano tool request');
      ids.add(call.callId);
      calls.push({ callId: call.callId, name: call.name, arguments: call.arguments });
    }
    const answer = lines.join('');
    if (onUsage)
      onUsage({
        inputTokens: Math.ceil(JSON.stringify({ system, tools, messages }).length / 4),
        outputTokens: Math.ceil((answer.length + JSON.stringify(calls).length) / 4),
        estimated: true,
      });
    return { text: answer, calls };
  } finally {
    session.destroy();
  }
}
