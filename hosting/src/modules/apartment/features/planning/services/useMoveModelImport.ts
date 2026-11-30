import { useState } from 'react';
import { useMoves } from '@/modules/moves';
import { importMoveModels, type ModelImportResult } from './importMoveModel';

export function useMoveModelImport(onImported?: () => void) {
  const { current, local } = useMoves();
  const moveId = local ? undefined : current?.id;
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ModelImportResult | null>(null);
  async function importFiles(files: File[]) {
    if (!moveId || pending) return;
    setPending(true);
    setResult(null);
    try {
      const next = await importMoveModels(files, moveId);
      setResult(next);
      if (next.created) onImported?.();
    } finally {
      setPending(false);
    }
  }
  return {
    allowed: Boolean(moveId),
    pending,
    result,
    importFiles: (files: File[]) => void importFiles(files),
  };
}
