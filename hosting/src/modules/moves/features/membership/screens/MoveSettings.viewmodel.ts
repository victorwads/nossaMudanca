import { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { useMoves } from '../context/moveContext';
import { validateMemberUid } from '../models/move';

export function useMoveSettingsViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.moves.membership);
  const moves = useMoves();
  const [memberUid, setMemberUid] = useState('');
  const [memberError, setMemberError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [creatingAnother, setCreatingAnother] = useState(false);
  const current = moves.current;
  const nameOf = (name: string) => name || t.create.defaultName;

  async function addMember() {
    if (!current) return;
    const error = validateMemberUid(current, memberUid);
    if (error) {
      setMemberError(t.settings.memberErrors[error]);
      return;
    }
    setMemberError(null);
    try {
      await moves.addMember(memberUid.trim());
      setMemberUid('');
      setFeedback(t.settings.memberAdded);
    } catch {
      setMemberError(t.settings.memberAddError);
    }
  }

  async function copyUid() {
    if (!moves.userId) return;
    try {
      await navigator.clipboard.writeText(moves.userId);
      setFeedback(t.settings.copied);
    } catch {
      setFeedback(t.settings.copyFailed);
    }
  }

  return {
    t: t.settings,
    title: current ? nameOf(current.name) : '',
    local: moves.local,
    userId: moves.userId,
    feedback,
    members: (current?.members ?? []).map((uid) => ({
      uid,
      label: uid === moves.userId ? t.settings.you : null,
    })),
    moves: moves.moves.map((move) => ({
      id: move.id,
      name: nameOf(move.name),
      selected: move.id === current?.id,
      select: () => {
        moves.select(move.id);
      },
    })),
    memberUid,
    setMemberUid,
    memberError,
    addMember: () => void addMember(),
    copyUid: () => void copyUid(),
    creatingAnother,
    startCreating: () => {
      setCreatingAnother(true);
    },
    finishCreating: () => {
      setCreatingAnother(false);
    },
  };
}
