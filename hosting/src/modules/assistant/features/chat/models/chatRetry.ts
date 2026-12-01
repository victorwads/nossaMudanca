import type { ChatEntry } from './chatEntry';
import type { ChatTool } from './chatTurn';

/** Find the question associated with this error, including after history reload. */
export function failedQuestion(
  entries: readonly ChatEntry[],
  errorId: string,
  tools: readonly ChatTool[],
) {
  const end = entries.findIndex(({ id, kind }) => id === errorId && kind === 'error');
  if (end < 0) return null;
  const before = entries.slice(0, end);
  const start = before.findLastIndex(({ kind }) => kind === 'user');
  const question = before[start];
  if (start < 0 || question?.kind !== 'user' || !question.text.trim()) return null;
  const previousTools = before.slice(start + 1).filter((entry) => entry.kind === 'tool');
  // A write might have succeeded before an error or interruption was reported. Never replay it.
  const readOnly = previousTools.some((entry) => {
    const definitelyDeclined =
      entry.status === 'rejected' && entry.durationMs === null && entry.result !== null;
    return (
      !definitelyDeclined &&
      tools.find(({ declaration }) => declaration.name === entry.name)?.readOnly !== true
    );
  });
  return {
    text: question.text,
    forceTools: question.forceTools === true,
    readOnly: question.readOnly === true || readOnly,
  };
}
