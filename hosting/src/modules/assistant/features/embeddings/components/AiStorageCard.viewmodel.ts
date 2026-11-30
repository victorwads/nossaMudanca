import { useEffect, useState } from 'react';
import { formatMegabytes } from '@/shared/format/bytes';
import { useTranslation } from '@/shared/i18n';
import { useAiSettings } from '../../settings/context/aiSettingsContext';
import { useEmbeddings } from '../context/embeddingsContext';
import { modelCache } from '../services/embeddingClient';

export function useAiStorageCardViewModel() {
  const { scoped: t, current } = useTranslation((translation) => translation.assistant.embeddings);
  const ai = useAiSettings();
  const embeddings = useEmbeddings();
  const [cached, setCached] = useState<boolean | null>(null);
  const [token, setToken] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const modelReady = embeddings.model.status === 'ready';

  useEffect(() => {
    let active = true;
    void modelCache.isCached().then((value) => {
      if (active) setCached(value);
    });
    return () => {
      active = false;
    };
  }, [token, modelReady]);

  const number = new Intl.NumberFormat(current.locale);
  const lines = [
    embeddings.indexSize > 0
      ? t.storageIndex(
          number.format(embeddings.indexSize),
          formatMegabytes(embeddings.indexBytes, current.locale),
        )
      : t.storageIndexEmpty,
    ...(cached === null ? [] : [cached ? t.storageModelCached : t.storageModelMissing]),
  ];

  async function deleteModel() {
    if (!window.confirm(t.confirmDeleteModel)) return;
    ai.setModelConsent(false);
    await modelCache.clear();
    setFeedback(t.modelDeleted);
    setToken((value) => value + 1);
  }

  return {
    t,
    visible: ai.available,
    lines,
    canDelete: cached === true,
    feedback,
    deleteModel: () => void deleteModel(),
  };
}
