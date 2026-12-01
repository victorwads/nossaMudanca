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
  const entries: ChatEntry[] = [];
  const messages: ChatMessage[] = [];
  for (const { first, parts } of ordered) {
    const current = parts.slice(0, first.total);
    if (current.length !== first.total || current.some((part, index) => part.part !== index)) {
      throw new Error('Incomplete conversation record');
    }
    const value: unknown = JSON.parse(current.map((part) => part.payload).join(''));
    if (first.kind === 'entry') {
      const entry = value as ChatEntry;
      const interrupted =
        entry.kind === 'tool' && (entry.status === 'running' || entry.status === 'awaiting');
      entries.push(interrupted ? { ...entry, status: 'rejected' } : entry);
    } else {
      messages.push(value as ChatMessage);
    }
  }
  return { entries, messages };
}
