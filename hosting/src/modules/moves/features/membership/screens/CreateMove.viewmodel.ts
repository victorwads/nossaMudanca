import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useSession } from '@/modules/shell';
import { useTranslation } from '@/shared/i18n';
import { useMoves } from '../context/moveContext';
import {
  emptyLocation,
  normalizeDetails,
  type MemberInvite,
  type MoveDetails,
} from '../models/move';

/** Criar mudança com nome, membros e (opcionalmente) origem e destino, tudo de uma vez. */
export function useCreateMoveViewModel({ firstMove }: { firstMove: boolean }) {
  const { scoped: t } = useTranslation((translation) => translation.moves.membership);
  const { create, local } = useMoves();
  const session = useSession();
  const navigate = useNavigate();
  const [details, setDetails] = useState<MoveDetails>({
    name: t.create.defaultName,
    origin: emptyLocation(),
    destination: emptyLocation(),
  });
  const [invites, setInvites] = useState<MemberInvite[]>([]);
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const me = session.status === 'signedIn' ? session.user : null;

  async function submit() {
    const normalized = normalizeDetails(details);
    if (!normalized.name) {
      setNameError(t.create.nameRequired);
      return;
    }
    setSaving(true);
    setNameError(null);
    setError(null);
    try {
      await create({ ...normalized, members: invites });
      void navigate('/');
    } catch {
      setError(t.create.error);
      setSaving(false);
    }
  }

  return {
    t: t.create,
    title: firstMove ? t.create.title : t.create.newTitle,
    intro: firstMove ? t.create.emptyIntro : t.create.newIntro,
    local,
    details,
    setDetails,
    nameError,
    error,
    saving,
    submit: () => void submit(),
    existingUids: [...(me ? [me.uid] : []), ...invites.map((invite) => invite.uid)],
    addInvite: (invite: MemberInvite) => {
      setInvites((current) => [...current, invite]);
      return Promise.resolve();
    },
    members: [
      ...(me
        ? [
            {
              uid: me.uid,
              name: me.displayName ?? me.email ?? me.uid,
              photoURL: me.photoURL ?? undefined,
              badge: t.settings.you,
            },
          ]
        : []),
      ...invites.map((invite) => ({
        uid: invite.uid,
        name: invite.name ?? t.settings.unknownMember,
        remove: {
          label: t.create.removeMember(invite.name ?? invite.uid),
          onRemove: () => {
            setInvites((current) => current.filter((item) => item.uid !== invite.uid));
          },
        },
      })),
    ],
  };
}
