import { useState } from 'react';
import type { CameraScanError } from '@design/camera';
import { useTranslation } from '@/shared/i18n';
import { parseMemberInvite, validateMemberUid, type MemberInvite } from '../models/move';

type Mode = 'idle' | 'paste' | 'scan';

export interface AddMemberPanelOptions {
  existing: readonly string[];
  onAdd: (invite: MemberInvite) => Promise<void>;
}

export function useAddMemberViewModel({ existing, onAdd }: AddMemberPanelOptions) {
  const { scoped: t } = useTranslation((translation) => translation.moves.membership.settings);
  const [mode, setMode] = useState<Mode>('idle');
  const [uid, setUid] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(invite: MemberInvite) {
    const problem = validateMemberUid({ members: [...existing] }, invite.uid);
    if (problem) {
      setError(t.memberErrors[problem]);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onAdd({
        uid: invite.uid.trim(),
        name: invite.name?.trim() ? invite.name.trim() : null,
      });
      setUid('');
      setName('');
      setMode('idle');
    } catch {
      setError(t.memberAddError);
    } finally {
      setBusy(false);
    }
  }

  const open = (next: Mode) => () => {
    setError(null);
    setMode(next);
  };

  return {
    t,
    mode,
    uid,
    setUid,
    name,
    setName,
    error,
    busy,
    openPaste: open('paste'),
    openScan: open('scan'),
    cancel: open('idle'),
    submitPaste: () => void add({ uid, name }),
    onDetected: (text: string) => {
      const invite = parseMemberInvite(text);
      if (!invite) {
        setError(t.scanInvalid);
        setMode('idle');
        return;
      }
      void add(invite);
    },
    onScanError: (kind: CameraScanError) => {
      setError(t.scanErrors[kind]);
      setMode('idle');
    },
  };
}
