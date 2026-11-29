import { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { useMoves } from '../context/moveContext';
import { displayName, normalizeDetails, type MemberInvite, type MoveDetails } from '../models/move';
import { membershipPaths } from '../paths';

export function useMoveSettingsViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.moves.membership);
  const moves = useMoves();
  const current = moves.current;
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null);
  /** Rascunho dos dados, válido apenas para a mudança em que foi editado. */
  const [edit, setEdit] = useState<{ moveId: string; details: MoveDetails } | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const nameOf = (name: string) => name || t.create.defaultName;

  const details: MoveDetails | null = current
    ? edit?.moveId === current.id
      ? edit.details
      : { name: current.name, origin: current.origin, destination: current.destination }
    : null;

  async function saveDetails() {
    if (!details) return;
    const normalized = normalizeDetails(details);
    if (!normalized.name) {
      setNameError(t.create.nameRequired);
      return;
    }
    setNameError(null);
    try {
      await moves.updateDetails(normalized);
      setEdit(null);
      setFeedback({ text: t.settings.detailsSaved, error: false });
    } catch {
      setFeedback({ text: t.settings.detailsError, error: true });
    }
  }

  async function addMember(invite: MemberInvite) {
    await moves.addMember(invite.uid, invite.name);
    setFeedback({ text: t.settings.memberAdded(invite.name ?? invite.uid), error: false });
  }

  return {
    t: t.settings,
    title: current ? nameOf(current.name) : '',
    local: moves.local,
    feedback,
    details,
    setDetails: (value: MoveDetails) => {
      if (current) setEdit({ moveId: current.id, details: value });
    },
    nameError,
    saveDetails: () => void saveDetails(),
    newMoveTo: membershipPaths.newMove,
    existingUids: current?.members ?? [],
    addMember,
    members: (current?.members ?? []).map((uid) => {
      const profile = current?.memberProfiles[uid];
      return {
        uid,
        name: displayName(profile?.name, t.settings.unknownMember),
        photoURL: profile?.photoURL,
        badge: uid === moves.userId ? t.settings.you : null,
      };
    }),
    moves: moves.moves.map((move) => ({
      id: move.id,
      name: nameOf(move.name),
      selected: move.id === current?.id,
      select: () => {
        moves.select(move.id);
      },
    })),
  };
}
