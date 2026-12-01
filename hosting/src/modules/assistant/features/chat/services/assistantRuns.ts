import type { Conversation } from '../models/chatEntry';
import { runConversation, type ConversationRunOptions } from './runConversation';

export interface AssistantRunState {
  conversation: Conversation;
  busy: boolean;
  streaming: boolean;
  unread: boolean;
  writeError: boolean;
}

export function createAssistantRuns(
  scope?: { uid: string | null; moveId: string },
  execute = runConversation,
) {
  const snapshots = new Map<string, AssistantRunState>();
  const controllers = new Map<string, AbortController>();
  const confirmations = new Map<string, Map<string, (accepted: boolean) => void>>();
  const outcomes = new Map<string, Promise<boolean>>();
  const grants = new Set<string>();
  const listeners = new Set<() => void>();
  const replies = new Set<(key: string, id: string, text: string) => void>();
  let viewed: string | null = null;
  let destination: AssistantRunState | undefined;

  const emit = () => {
    for (const listen of listeners) listen();
  };
  const refresh = () => {
    const ordered = [...snapshots.values()].reverse();
    destination = ordered.find((run) => run.unread) ?? ordered.find((run) => run.busy);
    emit();
  };
  const patch = (key: string, next: Partial<AssistantRunState>) => {
    const current = snapshots.get(key);
    if (!current) return;
    snapshots.set(key, { ...current, ...next });
    refresh();
  };

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    listenReply: (listener: (key: string, id: string, text: string) => void) => {
      replies.add(listener);
      return () => {
        replies.delete(listener);
      };
    },
    read(key: string | null) {
      return key ? snapshots.get(key) : undefined;
    },
    destination: () => destination,
    isBusy: (key: string) => controllers.has(key),
    view(key: string) {
      viewed = key;
      patch(key, { unread: false });
      return () => {
        if (viewed === key) viewed = null;
      };
    },
    approved(key: string | null) {
      return key !== null && grants.has(key);
    },
    approve(key: string, enabled: boolean) {
      if (enabled) grants.add(key);
      else grants.delete(key);
      patch(key, {});
    },
    start(key: string, options: ConversationRunOptions) {
      if (
        controllers.has(key) ||
        (scope &&
          (options.conversation.uid !== scope.uid || options.conversation.moveId !== scope.moveId))
      )
        return false;
      const controller = new AbortController();
      const pending = new Map<string, (accepted: boolean) => void>();
      controllers.set(key, controller);
      confirmations.set(key, pending);
      snapshots.delete(key);
      snapshots.set(key, {
        conversation: options.conversation,
        busy: true,
        streaming: false,
        unread: false,
        writeError: false,
      });
      patch(key, {});
      const runtime = {
        signal: controller.signal,
        confirmations: pending,
        update: (conversation: Conversation) => patch(key, { conversation }),
        setStreaming: (streaming: boolean) => patch(key, { streaming }),
        track: (writing: Promise<void>) => {
          void writing.catch(() => patch(key, { writeError: true }));
        },
        onReply: (id: string, text: string) => {
          if (viewed === key) for (const listen of replies) listen(key, id, text);
        },
        isAutoConfirmed: () => viewed === key && grants.has(key),
      };
      const finished = Promise.resolve()
        .then(() => {
          controller.signal.throwIfAborted();
          return execute(options, runtime);
        })
        .then((answered) => {
          // Background runs (automatic reviews) never raise the "new reply" badge.
          if (answered && !controller.signal.aborted && viewed !== key && !options.quiet)
            patch(key, { unread: true });
          return answered;
        })
        .catch(() => {
          patch(key, { writeError: true });
          return false;
        })
        .finally(() => {
          controllers.delete(key);
          confirmations.delete(key);
          patch(key, { busy: false, streaming: false });
        });
      outcomes.set(key, finished);
      return true;
    },
    /** Resolves with whether the last run on this key answered; false when it failed or was stopped. */
    outcome: (key: string) => outcomes.get(key),
    cancel(key: string) {
      controllers.get(key)?.abort();
    },
    answer(key: string, callId: string, decision: 'accept' | 'decline' | 'approve-conversation') {
      const finish = confirmations.get(key)?.get(callId);
      if (!finish || viewed !== key) return;
      if (decision === 'approve-conversation') {
        grants.add(key);
        patch(key, {});
      }
      finish(decision !== 'decline');
    },
    forget(key: string) {
      controllers.get(key)?.abort();
      grants.delete(key);
      snapshots.delete(key);
      refresh();
    },
    dispose() {
      for (const controller of controllers.values()) controller.abort();
      grants.clear();
      snapshots.clear();
      refresh();
    },
  };
}
