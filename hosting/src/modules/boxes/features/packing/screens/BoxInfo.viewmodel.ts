import { useEffect, useState } from 'react';
import { boxRooms, defaultBoxRoom, type ApartmentPlan } from '@nossa-mudanca/planner-core';
import { goesInTruck } from '@nossa-mudanca/app-tools';
import { planningPaths, useMovePlanRepository } from '@/modules/apartment';
import { useBoxRepository } from '../context/boxRepositoryContext';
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
  prefixOf,
  setName,
  setTransport,
  suggestedPrefix,
  BOX_PREFIXES,
  type BoxPrefix,
  type BoxTransport,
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
  const plans = useMovePlanRepository();
  const repository = useBoxRepository();
  const eligible = goesInTruck({ ...box });
  const [plan, setPlan] = useState<ApartmentPlan | null>();
  const [planError, setPlanError] = useState(false);
  const [destinationError, setDestinationError] = useState(false);
  const [destinationBusy, setDestinationBusy] = useState(false);
  useEffect(() => {
    if (!eligible) return;
    let current = true;
    void plans
      .get()
      .then((value) => {
        if (current) setPlan(value);
      })
      .catch(() => {
        if (current) setPlanError(true);
      });
    return () => {
      current = false;
    };
  }, [plans, eligible]);

  const rooms = boxRooms(plan?.rooms ?? []);
  const defaultRoom = defaultBoxRoom(rooms, plan?.defaultBoxRoomId);
  const destinationValue = rooms.some(({ id }) => id === box.destinationRoomId)
    ? (box.destinationRoomId ?? '')
    : '';
  async function changeDestination(value: string) {
    setDestinationError(false);
    setDestinationBusy(true);
    try {
      await repository.setDestination(box.code, value || null);
      session.replace((current) => {
        const { destinationRoomId: previous, placement, ...fields } = current;
        return {
          ...fields,
          ...(value ? { destinationRoomId: value } : {}),
          ...(placement && (!placement.auto || previous === (value || undefined))
            ? { placement }
            : {}),
        };
      });
    } catch {
      setDestinationError(true);
    } finally {
      setDestinationBusy(false);
    }
  }
  const [name, setNameDraft] = useState(box.name);
  const [category, setCategoryDraft] = useState(box.category);
  const [dimensions, setDimensionsDraft] = useState<DimensionsInput>(
    dimensionsToInput(box.dimensions),
  );
  const [dimensionsError, setDimensionsError] = useState<string | null>(null);
  const { scoped: nestingT } = useTranslation((translation) => translation.boxes.packing.nesting);
  const [parentError, setParentError] = useState<string | null>(null);
  const [fragileNote, setFragileNoteDraft] = useState(box.fragileNote);
  /** Troca de código aberta: prefixo escolhido, prévia do novo código e se está trocando. */
  const [codeChange, setCodeChange] = useState<{
    prefix: BoxPrefix;
    preview: string | null;
    changing: boolean;
  } | null>(null);
  const currentPrefix = prefixOf(box);
  const suggestion = suggestedPrefix(box);

  function selectPrefix(prefix: BoxPrefix) {
    setCodeChange({ prefix, preview: null, changing: false });
    void session
      .previewCode(prefix)
      .then((preview) => {
        // Só aplica se o usuário não trocou de prefixo nesse meio-tempo.
        setCodeChange((current) =>
          current?.prefix === prefix && !current.changing ? { ...current, preview } : current,
        );
      })
      .catch(() => undefined);
  }

  async function confirmCodeChange() {
    if (!codeChange?.preview || codeChange.changing) return;
    setCodeChange({ ...codeChange, changing: true });
    const ok = await session.changeCode(codeChange.prefix);
    // Sucesso: a tela navega para o código novo; falha: reabre para tentar de novo.
    if (!ok) setCodeChange({ ...codeChange, changing: false });
  }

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
    destination: eligible
      ? {
          value: destinationValue,
          options: [
            { value: '', label: t.destinationDefault(defaultRoom?.name) },
            ...rooms.map(({ id, name }) => ({ value: id, label: name })),
          ],
          change: (value: string) => void changeDestination(value),
          busy: destinationBusy || (plan === undefined && !planError),
          error: destinationError || planError,
          hasRooms: rooms.length > 0,
          homeTo: planningPaths.tab('planta'),
        }
      : null,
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
    transportCode: {
      title: t.code.title,
      transportLabel: t.code.transport,
      transport: box.transport,
      transportOptions: [
        { value: 'truck', label: t.code.transportTruck },
        { value: 'car', label: t.code.transportCar },
      ],
      setTransport: (value: string) => {
        session.commitBox(setTransport(box, value as BoxTransport, now()));
      },
      /** Sugestão de prefixo (dentro de outra → CI; carro → CR) com ação que abre a troca. */
      suggestion:
        suggestion && !codeChange
          ? {
              text: suggestion === 'CI' ? t.code.suggestInternal : t.code.suggestCar,
              action: t.code.suggestAction(suggestion),
              apply: () => {
                selectPrefix(suggestion);
              },
            }
          : null,
      changeLabel: t.code.change,
      open: !!codeChange,
      start: () => {
        selectPrefix(suggestion ?? BOX_PREFIXES.find((prefix) => prefix !== currentPrefix) ?? 'CX');
      },
      prefixLabel: t.code.prefixLabel,
      prefix: codeChange?.prefix ?? '',
      prefixOptions: BOX_PREFIXES.filter((prefix) => prefix !== currentPrefix).map((prefix) => ({
        value: prefix,
        label: t.code.prefixes[prefix],
      })),
      selectPrefix: (value: string) => {
        selectPrefix(value as BoxPrefix);
      },
      preview: codeChange?.preview ? t.code.preview(codeChange.preview) : t.code.previewLoading,
      changing: !!codeChange?.changing,
      confirmLabel: codeChange?.changing
        ? t.code.changing
        : codeChange?.preview
          ? t.code.confirm(codeChange.preview)
          : t.code.previewLoading,
      canConfirm: !!codeChange?.preview && !codeChange.changing,
      confirm: () => void confirmCodeChange(),
      cancelLabel: t.code.cancel,
      cancel: () => {
        setCodeChange(null);
      },
    },
    labeled: !!box.labeledAt,
    toggleLabel: () => session.setLabel(box.labeledAt ? null : now()),
    closed: !!box.closed,
    toggleClosed: () => {
      session.commitBox(setClosed(box, !box.closed, now()));
    },
  };
}
