import { watchLocalCollection, syncStamp } from '@/shared/config/firestoreLocalFirst';
import { collection, doc, increment, setDoc, type Firestore } from 'firebase/firestore';
import {
  parseAiUsage,
  usageDocumentId,
  usagePeriod,
  type AiUsage,
  type AiUsageKind,
} from '../models/aiUsage';

export interface UsageIncrement {
  provider: string;
  model: string;
  kind: AiUsageKind;
  requests: number;
  /** Tokens de entrada (em embeddings, também somados em embeddingTokens). */
  inputTokens: number;
  outputTokens?: number;
  cachedInputTokens?: number;
  /** Duration billed by transcription models that do not report tokens. */
  audioSeconds?: number;
  estimated?: boolean;
}

/**
 * Consumo de IA do usuário, agregado por mês/provedor/modelo só com FieldValue.increment
 * (vários aparelhos somam sem conflito). O embedding local é contado no próprio aparelho.
 */
export function createAiUsageService(db: Firestore, uid: string) {
  const usage = collection(db, 'users', uid, 'aiUsage');
  return {
    record: (entry: UsageIncrement, now: Date): void => {
      const output = entry.outputTokens ?? 0;
      const seconds = Math.max(0, entry.audioSeconds ?? 0);
      if (entry.requests <= 0 && entry.inputTokens <= 0 && output <= 0) return;
      const period = usagePeriod(now);
      const tokens = increment(entry.inputTokens);
      const cached = Math.max(0, Math.min(entry.inputTokens, entry.cachedInputTokens ?? 0));
      setDoc(
        doc(usage, usageDocumentId(period, entry.provider, entry.model)),
        {
          period,
          provider: entry.provider,
          model: entry.model,
          kind: entry.kind,
          requests: increment(entry.requests),
          ...(entry.estimated ? { estimatedRequests: increment(entry.requests) } : {}),
          inputTokens: tokens,
          ...(cached > 0 ? { cachedInputTokens: increment(cached) } : {}),
          ...(entry.outputTokens !== undefined ? { outputTokens: increment(output) } : {}),
          ...(seconds > 0 ? { audioSeconds: increment(seconds) } : {}),
          ...(entry.kind === 'embedding' ? { embeddingTokens: tokens } : {}),
          updatedAt: now.toISOString(),
          ...syncStamp(),
        },
        { merge: true },
      ).catch(() => undefined);
    },
    /** Todos os meses da réplica local (cache offline + atualizações); a tela escolhe o mês. */
    subscribe: (onChange: (usage: AiUsage[]) => void, onError: () => void): (() => void) =>
      watchLocalCollection(
        usage,
        usage.path,
        (snapshot) => {
          onChange(snapshot.docs.map((item) => parseAiUsage(item.data())));
        },
        onError,
        uid,
      ),
  };
}

export type AiUsageService = ReturnType<typeof createAiUsageService>;
