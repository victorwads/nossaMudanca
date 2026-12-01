import type { ReactNode } from 'react';
import { LOCAL_MOVE_ID, useMoves } from '@/modules/moves';
import { useTranslation } from '@/shared/i18n';
import { useAudioQueue } from '../../audio-queue/hooks/useAudioQueue';
import { EmbeddingsProvider } from '../../embeddings/context/EmbeddingsProvider';
import { useReviewQueue } from '../../item-review/hooks/useReviewQueue';
import { useNanoStatus } from '../../nano/hooks/useNanoStatus';
import { usePhotoQueue } from '../../photo-queue/hooks/usePhotoQueue';
import { useAiSettings } from '../../settings/context/aiSettingsContext';
import { useQueueLeadershipLease } from '../hooks/useQueueLeadershipLease';
import { MediaQueuesContext } from './mediaQueuesContext';
import { QueueLeadershipContext } from './queueLeadershipContext';

export function AiBackgroundQueuesProvider({ children }: { children: ReactNode }) {
  const { uid, settings } = useAiSettings();
  const moveId = useMoves().current?.id;
  const lease = useQueueLeadershipLease(
    uid && moveId && moveId !== LOCAL_MOVE_ID && settings.enabled
      ? JSON.stringify([uid, moveId])
      : null,
  );
  return (
    <QueueLeadershipContext.Provider value={lease}>
      <MediaQueuesProvider>
        <EmbeddingsProvider>{children}</EmbeddingsProvider>
      </MediaQueuesProvider>
    </QueueLeadershipContext.Provider>
  );
}

function MediaQueuesProvider({ children }: { children: ReactNode }) {
  const { uid, settings } = useAiSettings();
  const { current } = useTranslation((translation) => translation.assistant.settings);
  const nanoImage = useNanoStatus('image', settings.enabled, false);
  const nanoAudio = useNanoStatus('audio', settings.enabled, false);
  const allowCloud = settings.textProvider !== 'gemini-nano-local';
  const photoQueue = usePhotoQueue(
    uid,
    settings.enabled,
    allowCloud && settings.photoCloudFallback,
    nanoImage?.state === 'available',
    current.locale,
  );
  const audioQueue = useAudioQueue(
    uid,
    settings.enabled,
    allowCloud && settings.audioCloudFallback,
    nanoAudio?.state === 'available',
    current.locale,
  );
  const review = useReviewQueue(current.locale);
  return (
    <MediaQueuesContext.Provider value={{ photoQueue, audioQueue, nanoImage, nanoAudio, review }}>
      {children}
    </MediaQueuesContext.Provider>
  );
}
