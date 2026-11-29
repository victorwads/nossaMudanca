import { useMemo, useState } from 'react';
import { useSession } from '@/modules/shell';
import { useTranslation } from '@/shared/i18n';
import { qrMatrix } from '@/shared/qr';
import { encodeMemberInvite } from '../models/move';

export function useMyInviteViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.moves.membership.invite);
  const session = useSession();
  const user = session.status === 'signedIn' ? session.user : null;
  const [visible, setVisible] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const qr = useMemo(
    () =>
      user
        ? qrMatrix(
            encodeMemberInvite({ uid: user.uid, name: user.displayName ?? user.email ?? '' }),
          )
        : null,
    [user],
  );

  async function copy() {
    if (!user) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setFeedback(t.copied);
    } catch {
      setFeedback(t.copyFailed);
    }
  }

  return {
    t,
    uid: user?.uid ?? null,
    qr,
    visible,
    toggle: () => {
      setVisible((value) => !value);
    },
    feedback,
    copy: () => void copy(),
  };
}
