import type MembershipTranslation from './base';

const pt: MembershipTranslation = {
  gate: {
    loading: 'Carregando mudanças…',
    error: 'Não foi possível carregar as mudanças.',
    retry: 'Tentar novamente',
  },
  create: {
    title: 'Criar mudança',
    description: 'Dê um nome para a mudança. Depois você pode convidar outras pessoas.',
    name: 'Nome da mudança',
    defaultName: 'Nossa mudança',
    submit: 'Criar mudança',
    creating: 'Criando…',
    nameRequired: 'Informe um nome.',
    error: 'Não foi possível criar a mudança.',
  },
  switcher: {
    label: 'Trocar de mudança e ver membros',
    current: (name) => `🏠 ${name} ▾`,
  },
  settings: {
    subtitle: 'Mudanças, membros e convite.',
    movesTitle: 'Suas mudanças',
    currentBadge: 'Atual',
    select: 'Usar esta',
    createAnother: '+ Criar outra mudança',
    membersTitle: 'Membros',
    you: 'você',
    addMemberHelp:
      'Peça para a outra pessoa entrar no app, copiar o UID dela nesta tela e enviar para você.',
    memberUid: 'UID do novo membro',
    memberUidPlaceholder: 'Cole o UID aqui',
    addMember: 'Adicionar membro',
    memberAdded: 'Membro adicionado.',
    memberAddError: 'Não foi possível adicionar o membro.',
    memberErrors: {
      empty: 'Cole o UID da pessoa.',
      invalid: 'UID inválido.',
      duplicate: 'Essa pessoa já é membro.',
    },
    myUidTitle: 'Seu UID',
    myUidHelp: 'Envie este código para quem vai adicionar você a uma mudança.',
    copy: 'Copiar',
    copied: 'UID copiado.',
    copyFailed: 'Não foi possível copiar. Selecione e copie manualmente.',
    localNotice: 'Modo local: uma única mudança neste navegador, sem membros.',
  },
};

export default pt;
