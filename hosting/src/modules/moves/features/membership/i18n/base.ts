import type { Translation } from '@wads.dev/i18n-ts';

export default interface MembershipTranslation extends Translation {
  gate: { loading: string; error: string; retry: string };
  create: {
    title: string;
    description: string;
    name: string;
    defaultName: string;
    submit: string;
    creating: string;
    nameRequired: string;
    error: string;
    emptyIntro: string;
    newTitle: string;
    newIntro: string;
    membersTitle: string;
    removeMember: (name: string) => string;
    joinTitle: string;
    joinHelp: string;
  };
  details: {
    originTitle: string;
    destinationTitle: string;
    address: string;
    originPlaceholder: string;
    destinationPlaceholder: string;
    scheduledAt: string;
  };
  switcher: { label: string; current: (name: string) => string };
  shortcut: { title: (name: string) => string; description: string; action: string };
  invite: {
    showQr: string;
    hideQr: string;
    qrTitle: string;
    help: string;
    idLabel: string;
    copy: string;
    copied: string;
    copyFailed: string;
  };
  settings: {
    subtitle: string;
    movesTitle: string;
    currentBadge: string;
    select: string;
    createAnother: string;
    membersTitle: string;
    you: string;
    unknownMember: string;
    addByPaste: string;
    addByScan: string;
    cancel: string;
    memberUid: string;
    memberUidPlaceholder: string;
    memberName: string;
    memberNamePlaceholder: string;
    addMember: string;
    memberAdded: (name: string) => string;
    memberAddError: string;
    memberErrors: { empty: string; invalid: string; duplicate: string };
    scanLabel: string;
    scanHelp: string;
    scanCamera: string;
    scanCameraName: (position: number) => string;
    scanInvalid: string;
    scanErrors: { unsupported: string; denied: string };
    myInviteTitle: string;
    detailsTitle: string;
    saveDetails: string;
    detailsSaved: string;
    detailsError: string;
    localNotice: string;
  };
}
