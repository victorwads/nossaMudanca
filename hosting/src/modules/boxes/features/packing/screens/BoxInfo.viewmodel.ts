import { useState } from 'react';
import { useCurrentMove } from '@/modules/moves';
import { useTranslation } from '@/shared/i18n';
import {
  dimensionsToInput,
  parseDimensions,
  setCategory,
  setClosed,
  setDimensions,
  setFragile,
  setFragileNote,
  FRAGILE_NOTE_SUGGESTIONS,
  parentCandidates,
  setName,
  setParentBox,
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
  const { memberProfiles } = useCurrentMove();
  const [name, setNameDraft] = useState(box.name);
  const [category, setCategoryDraft] = useState(box.category);
  const [dimensions, setDimensionsDraft] = useState<DimensionsInput>(
    dimensionsToInput(box.dimensions),
  );
  const [dimensionsError, setDimensionsError] = useState<string | null>(null);
  const { scoped: nestingT } = useTranslation((translation) => translation.boxes.packing.nesting);
  const [parentError, setParentError] = useState<string | null>(null);
  const [fragileNote, setFragileNoteDraft] = useState(box.fragileNote);

  const candidates = parentCandidates(box, session.boxes);
  const parentOptions = [
    { value: '', label: nestingT.none },
    ...candidates.map((candidate) => ({
      value: candidate.code,
      label: nestingT.option(candidate.code, candidate.name),
    })),
    // Mãe removida (ou ainda carregando): mantém o valor atual visível no seletor.
    ...(box.parentBoxCode && !candidates.some((candidate) => candidate.code === box.parentBoxCode)
      ? [
          {
            value: box.parentBoxCode,
            label:
              session.boxes.length === 0
                ? box.parentBoxCode
                : nestingT.removedOption(box.parentBoxCode),
          },
        ]
      : []),
  ];

  function changeParent(value: string) {
    const result = setParentBox(box, value || null, session.boxes, now());
    if (!result.ok) {
      setParentError(result.error === 'self' ? nestingT.self : nestingT.cycle(value));
      return;
    }
    setParentError(null);
    if (result.box !== box) session.commitBox(result.box);
  }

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

  function commitFragileNote(value = fragileNote) {
    const next = setFragileNote(box, value, now());
    setFragileNoteDraft(next.fragileNote);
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
    parentLabel: nestingT.field,
    parentValue: box.parentBoxCode ?? '',
    parentOptions,
    changeParent,
    parentError,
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
    contributorsTitle: t.contributorsTitle,
    noContributors: t.noContributors,
    /** Quem contribuiu: nome e foto de memberProfiles da mudança. */
    contributors: box.contributors.map((uid) => {
      const profile = memberProfiles[uid];
      return {
        id: uid,
        name: profile?.name.trim() ? profile.name : t.unknownMember,
        photoURL: profile?.photoURL ?? null,
      };
    }),
    deleteBox: session.deleteBox,
    fragile: {
      checked: box.fragile,
      setChecked: (checked: boolean) => {
        session.commitBox(setFragile(box, checked, now()));
      },
      note: fragileNote,
      setNote: setFragileNoteDraft,
      commitNote: () => {
        commitFragileNote();
      },
      suggestions: FRAGILE_NOTE_SUGGESTIONS.map((key) => {
        const label = t.fragile.suggestions[key];
        return {
          key,
          label,
          selected: label === fragileNote,
          apply: () => {
            commitFragileNote(label);
          },
        };
      }),
    },
    closed: !!box.closed,
    toggleClosed: () => {
      session.commitBox(setClosed(box, !box.closed, now()));
    },
  };
}
