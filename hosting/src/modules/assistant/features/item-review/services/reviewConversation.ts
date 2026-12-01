import { emptyConversation, type ChatEntry } from '../../chat/models/chatEntry';
import type { ChatProvider } from '../../chat/models/chatProvider';
import type { ChatTool } from '../../chat/models/chatTurn';
import type { createAssistantRuns } from '../../chat/services/assistantRuns';
import type { ConversationRepository } from '../../chat/services/conversationRepository';
import type { AiUsageService } from '../../usage/services/aiUsageService';
import type { ReviewRun } from './reviewController';

export const REVIEW_CONVERSATION_PREFIX = 'auto-review-';

export interface ReviewConversationDeps {
  runs: ReturnType<typeof createAssistantRuns>;
  uid: string;
  moveId: string;
  repository: Pick<ConversationRepository, 'writeRecords'>;
  usage: AiUsageService;
  tools: readonly ChatTool[];
  /** Builds the providers for this conversation (its id scopes prompt caching). */
  providers: (conversationId: string) => readonly ChatProvider[];
  locale: string;
  title: string;
  question: (codes: string) => string;
  rejected: string;
  presentError: (
    error: unknown,
    aborted: boolean,
  ) => Pick<Extract<ChatEntry, { kind: 'error' }>, 'text' | 'actions'>;
  newId?: () => string;
}

const newReviewId = () =>
  `${REVIEW_CONVERSATION_PREFIX}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * A review is a normal assistant conversation with tools, run by the same background runner as
 * the chat: it is saved, listed and can be opened like any other.
 */
export function startReviewConversation(
  deps: ReviewConversationDeps,
  codes: readonly string[],
): ReviewRun | null {
  const id = (deps.newId ?? newReviewId)();
  const key = JSON.stringify([deps.uid, deps.moveId, id]);
  const providers = deps.providers(id);
  if (!providers.length) return null;
  // Written by the runner's error callback; an object keeps it visible across the async boundary.
  const outcome: { failure: { error: unknown; aborted: boolean } | null } = { failure: null };
  let cancelled = false;
  const started = deps.runs.start(key, {
    conversation: {
      ...emptyConversation(deps.uid, deps.moveId, new Date().toISOString()),
      key: id,
    },
    question: deps.question(codes.join(', ')),
    forceTools: true,
    readOnly: false,
    quiet: true,
    create: true,
    title: deps.title,
    // A background run has nobody to confirm a removal: it only gets the tools that need none.
    tools: deps.tools.filter((tool) => !tool.needsConfirmation),
    providers,
    locale: deps.locale,
    rejected: deps.rejected,
    presentError: (error, aborted) => {
      outcome.failure = { error, aborted };
      return deps.presentError(error, aborted);
    },
    usage: deps.usage,
    repository: deps.repository,
  });
  if (!started) return null;
  const finished = deps.runs.outcome(key);
  return {
    conversationId: id,
    cancel: () => {
      cancelled = true;
      deps.runs.cancel(key);
    },
    done: (finished ?? Promise.resolve(false)).then((answered) => {
      const error = outcome.failure;
      return {
        answered,
        cancelled,
        aborted: cancelled || (error?.aborted ?? !answered),
        ...(error && !error.aborted ? { error: error.error } : {}),
      };
    }),
  };
}
