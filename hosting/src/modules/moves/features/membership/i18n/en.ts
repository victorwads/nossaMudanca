import type MembershipTranslation from './base';

const en: MembershipTranslation = {
  gate: {
    loading: 'Loading moves…',
    error: 'Could not load your moves.',
    retry: 'Try again',
  },
  create: {
    title: 'Create a move',
    description: 'Give your move a name. You can invite other people later.',
    name: 'Move name',
    defaultName: 'Our move',
    submit: 'Create move',
    creating: 'Creating…',
    nameRequired: 'Enter a name.',
    error: 'Could not create the move.',
  },
  switcher: {
    label: 'Switch move and see members',
    current: (name) => `🏠 ${name} ▾`,
  },
  settings: {
    subtitle: 'Moves, members and invitations.',
    movesTitle: 'Your moves',
    currentBadge: 'Current',
    select: 'Use this one',
    createAnother: '+ Create another move',
    membersTitle: 'Members',
    you: 'you',
    addMemberHelp:
      'Ask the other person to sign in, copy their UID from this screen and send it to you.',
    memberUid: 'New member UID',
    memberUidPlaceholder: 'Paste the UID here',
    addMember: 'Add member',
    memberAdded: 'Member added.',
    memberAddError: 'Could not add the member.',
    memberErrors: {
      empty: 'Paste the person UID.',
      invalid: 'Invalid UID.',
      duplicate: 'This person is already a member.',
    },
    myUidTitle: 'Your UID',
    myUidHelp: 'Send this code to whoever will add you to a move.',
    copy: 'Copy',
    copied: 'UID copied.',
    copyFailed: 'Could not copy. Select and copy it manually.',
    localNotice: 'Local mode: a single move in this browser, without members.',
  },
};

export default en;
