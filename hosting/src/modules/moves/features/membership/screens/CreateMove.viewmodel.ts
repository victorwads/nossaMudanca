import { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { useMoves } from '../context/moveContext';
import { normalizeMoveName } from '../models/move';

export function useCreateMoveViewModel(onCreated?: () => void) {
  const { scoped: t } = useTranslation((translation) => translation.moves.membership.create);
  const { create } = useMoves();
  const [name, setName] = useState(t.defaultName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const value = normalizeMoveName(name);
    if (!value) {
      setError(t.nameRequired);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await create(value);
      onCreated?.();
    } catch {
      setError(t.error);
    } finally {
      setSaving(false);
    }
  }

  return { t, name, setName, saving, error, submit: () => void submit() };
}
