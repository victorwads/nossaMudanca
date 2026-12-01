import type { ChatEntry, Conversation } from '../models/chatEntry';
import type { ChatMessage } from '../models/chatProvider';

export interface ConversationSummary {
  id: string;
  title: string | null;
  automaticTitle: string | null;
  createdAt: string;
  updatedAt: string;
}

type RecordKind = 'entry' | 'message';

export interface ConversationFragment {
  kind: RecordKind;
  turn: string;
  position: number;
  part: number;
  total: number;
  payload: string;
}

export const titleLimit = 100;
export const formatConversationTitle = (text: string) =>
  Array.from(text.trim().replace(/\s+/g, ' ')).slice(0, titleLimit).join('');
export const firstQuestionTitle = (entries: readonly ChatEntry[]) => {
  const first = entries.find((entry) => entry.kind === 'user');
  return first ? formatConversationTitle(first.text) || null : null;
};

// Mantém cada documento bem abaixo de 1 MiB, mesmo com caracteres multibyte.
// JSON também preserva payloads arbitrários das ferramentas sem a restrição de arrays aninhados.
const PART_LENGTH = 96_000;
export function fragmentRecord(
  turn: string,
  kind: RecordKind,
  position: number,
  value: ChatEntry | ChatMessage,
): ConversationFragment[] {
  const json = JSON.stringify(value);
  const parts: string[] = [];
  for (let start = 0; start < json.length;) {
    let end = Math.min(json.length, start + PART_LENGTH);
    const code = json.charCodeAt(end - 1);
    if (end < json.length && code >= 0xd800 && code <= 0xdbff) end--;
    parts.push(json.slice(start, end));
    start = end;
  }
  return parts.map((payload, part) => ({
    kind,
    turn,
    position,
    part,
    total: parts.length,
    payload,
  }));
}

const recordKey = ({
  kind,
  turn,
  position,
}: Omit<ConversationFragment, 'part' | 'total' | 'payload'>) => `${turn}__${kind}__${position}`;
export const fragmentKey = (fragment: ConversationFragment) =>
  `${recordKey(fragment)}__${fragment.part}`;

export function restoreRecords(
  fragments: readonly ConversationFragment[],
): Pick<Conversation, 'entries' | 'messages'> {
  const records = new Map<string, ConversationFragment[]>();
  for (const fragment of fragments) {
    const key = recordKey(fragment);
    const existing = records.get(key);
    if (existing) existing.push(fragment);
    else records.set(key, [fragment]);
  }
  const ordered = Array.from(records.values())
    .flatMap((parts) => {
      parts.sort((a, b) => a.part - b.part);
      const first = parts[0];
      return first ? [{ first, parts }] : [];
    })
    .sort(
      (a, b) => a.first.turn.localeCompare(b.first.turn) || a.first.position - b.first.position,
    );
  const turns = new Map<string, { entries: ChatEntry[]; messages: ChatMessage[] }>();
  for (const { first, parts } of ordered) {
    const current = parts.slice(0, first.total);
    if (current.length !== first.total || current.some((part, index) => part.part !== index)) {
      throw new Error('Incomplete conversation record');
    }
    const value: unknown = JSON.parse(current.map((part) => part.payload).join(''));
    let turn = turns.get(first.turn);
    if (!turn) {
      turn = { entries: [], messages: [] };
      turns.set(first.turn, turn);
    }
    if (first.kind === 'entry') {
      const entry = value as ChatEntry;
      const interrupted =
        entry.kind === 'tool' && (entry.status === 'running' || entry.status === 'awaiting');
      turn.entries.push(interrupted ? { ...entry, status: 'rejected' } : entry);
    } else {
      turn.messages.push(value as ChatMessage);
    }
  }
  const entries: ChatEntry[] = [];
  const messages: ChatMessage[] = [];
  for (const turn of turns.values()) {
    entries.push(...turn.entries);
    messages.push(...recoverTranscript(turn.entries, turn.messages));
  }
  return { entries, messages };
}

type ToolEntry = Extract<ChatEntry, { kind: 'tool' }>;

/** A completed result that can be handed back to the model without running the tool again. */
function recoveredResponse(entry: ToolEntry): Record<string, unknown> | null {
  if ((entry.status !== 'done' && entry.status !== 'error') || !entry.result) return null;
  try {
    const value: unknown = JSON.parse(entry.result);
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

const split = <T>(items: readonly T[], starts: (item: T) => boolean) => {
  const groups: T[][] = [];
  for (const item of items) {
    if (starts(item) || !groups.length) groups.push([item]);
    else groups.at(-1)?.push(item);
  }
  return groups;
};

/**
 * Older runners only saved the model transcript when the reply finished, and an interrupted
 * round can leave finished tool entries without their transcript pair. Rebuild from entries that
 * hold a valid JSON result, in order, for questions that never got a final reply. Nothing runs.
 */
function recoverTranscript(
  entries: readonly ChatEntry[],
  messages: readonly ChatMessage[],
): ChatMessage[] {
  if (!entries.some((entry) => entry.kind === 'tool')) return [...messages];
  const asked = split(entries, (entry) => entry.kind === 'user');
  const sent = split(messages, (message) => message.role === 'user');
  const out: ChatMessage[] = [];
  let next = 0;
  for (const group of asked) {
    const question = group[0];
    if (question?.kind !== 'user') continue;
    const index = sent.findIndex(
      (reply, at) => at >= next && reply[0]?.role === 'user' && reply[0].text === question.text,
    );
    if (index >= 0) for (const reply of sent.slice(next, index)) out.push(...reply);
    const reply: ChatMessage[] = index >= 0 ? [...(sent[index] ?? [])] : [];
    if (index >= 0) next = index + 1;
    const last = reply.at(-1);
    const answered = last?.role === 'assistant' && !last.toolCalls.length;
    if (!answered) {
      const known = new Set(
        reply.flatMap((message) =>
          message.role === 'assistant'
            ? message.toolCalls.map(({ id }) => id)
            : message.role === 'tool'
              ? message.results.map(({ id }) => id)
              : [],
        ),
      );
      const recovered = group.flatMap((entry) => {
        const response = entry.kind === 'tool' ? recoveredResponse(entry) : null;
        if (entry.kind !== 'tool' || !response || known.has(entry.callId)) return [];
        known.add(entry.callId);
        return [{ entry, response }];
      });
      if (!reply.length) reply.push({ role: 'user', text: question.text });
      if (recovered.length) {
        reply.push(
          {
            role: 'assistant',
            text: '',
            toolCalls: recovered.map(({ entry }) => ({
              id: entry.callId,
              name: entry.name,
              args: entry.args,
            })),
          },
          {
            role: 'tool',
            results: recovered.map(({ entry, response }) => ({
              id: entry.callId,
              name: entry.name,
              response,
            })),
          },
        );
      }
    }
    out.push(...reply);
  }
  for (const reply of sent.slice(next)) out.push(...reply);
  return out;
}
