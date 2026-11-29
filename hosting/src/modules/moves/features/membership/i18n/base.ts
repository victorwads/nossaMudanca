import type { Translation } from '@wads.dev/i18n-ts';

export default interface MembershipTranslation extends Translation {
  gate: {
    loading: string;
    error: string;
    retry: string;
  };
  create: {
    title: string;
    description: string;
    name: string;
    defaultName: string;
    submit: string;
    creating: string;
    nameRequired: string;
    error: string;
  };
  switcher: {
    label: string;
    current: (name: string) => string;
  };
  settings: {
    subtitle: string;
    movesTitle: string;
    currentBadge: string;
    select: string;
    createAnother: string;
    membersTitle: string;
    you: string;
    addMemberHelp: string;
    memberUid: string;
    memberUidPlaceholder: string;
    addMember: string;
    memberAdded: string;
    memberAddError: string;
    memberErrors: { empty: string; invalid: string; duplicate: string };
    myUidTitle: string;
    myUidHelp: string;
    copy: string;
    copied: string;
    copyFailed: string;
    localNotice: string;
  };
}
