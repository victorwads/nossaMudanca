import { jsonBytes } from './chatContext';
import type { ChatMessage } from './chatProvider';

const MAX_PREVIOUS_BYTES = 8192;
export const NANO_HISTORY_NOTICE =
  'Only recent conversation turns fit on this device. Earlier turns may exist. If you need older evidence, retrieve it again with the appropriate read-only tool; never repeat a write just to recover its result.';

/** The current tool chain always stays intact. Only Nano limits previous turns. */
export function nanoChatHistory(messages: readonly ChatMessage[]) {
  const starts = messages.flatMap((message, i) => (message.role === 'user' ? [i] : []));
  let from = starts.at(-1) ?? 0;
  let available = MAX_PREVIOUS_BYTES;
  for (let i = starts.length - 2; i >= 0; i--) {
    const start = starts[i] ?? 0;
    const size = jsonBytes(messages.slice(start, from));
    if (size > available) break;
    available -= size;
    from = start;
  }
  return { messages: messages.slice(from), omitted: from > 0 };
}
