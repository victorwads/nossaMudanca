import { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import {
  dimensionsToInput,
  parseDimensions,
  setCategory,
  setDimensions,
  setName,
  totalUnits,
  type DimensionsInput,
} from '../models/box';
import { useBoxSession } from '../context/boxSession';

const now = () => new Date().toISOString();

/** Aba Detalhes: nome, categoria, medidas, resumo e exclusão. */
export function useBoxInfoViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.boxes.packing.detail);
  const session = useBoxSession();
  const { box } = session;
  const [name, setNameDraft] = useState(box.name);
  const [category, setCategoryDraft] = useState(box.category);
  const [dimensions, setDimensionsDraft] = useState<DimensionsInput>(
    dimensionsToInput(box.dimensions),
  );
  const [dimensionsError, setDimensionsError] = useState<string | null>(null);

  function commitName() {
    const next = setName(box, name, now());
    setNameDraft(next.name);
    if (next !== box) session.commitBox(next);
  }

  function commitCategory() {
    const next = setCategory(box, category, now());
    setCategoryDraft(next.category);
    if (next !== box) session.commitBox(next);
  }

  function saveDimensions() {
    const result = parseDimensions(dimensions);
    if (!result.ok) {
      setDimensionsError(
        result.error === 'incomplete' ? t.dimensionsIncomplete : t.dimensionsInvalid,
      );
      return;
    }
    setDimensionsError(null);
    session.commitBox(setDimensions(box, result.value, now()));
    setDimensionsDraft(dimensionsToInput(result.value));
  }

  function clearDimensions() {
    setDimensionsError(null);
    setDimensionsDraft(dimensionsToInput(null));
    session.commitBox(setDimensions(box, null, now()));
  }

  const setDimension = (key: keyof DimensionsInput) => (value: string) => {
    setDimensionsDraft((current) => ({ ...current, [key]: value }));
  };

  return {
    t,
    code: box.code,
    name,
    setName: setNameDraft,
    commitName,
    category,
    setCategory: setCategoryDraft,
    commitCategory,
    dimensions,
    setWidth: setDimension('width'),
    setHeight: setDimension('height'),
    setDepth: setDimension('depth'),
    dimensionsError,
    dimensionsSummary: box.dimensions
      ? t.dimensionsSaved(
          t.dimensionsSummary(
            box.dimensions.widthCm,
            box.dimensions.heightCm,
            box.dimensions.depthCm,
          ),
        )
      : null,
    saveDimensions,
    clearDimensions,
    summary: [
      t.summaryCode(box.code),
      t.summaryContents(totalUnits(box), box.items.length, box.photoCount),
      t.summaryUpdated(new Date(box.updatedAt)),
    ],
    deleteBox: session.deleteBox,
  };
}
