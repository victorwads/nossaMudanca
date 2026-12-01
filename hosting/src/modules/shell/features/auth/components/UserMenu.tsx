import type { ReactNode } from 'react';
import { Button } from '@design/buttons';
import { Row, Stack } from '@design/containers';
import { Badge } from '@design/feedback';
import { Avatar, AvatarButton } from '@design/media';
import { Sheet } from '@design/overlays';
import { Text } from '@design/typography';
import { useUserMenuViewModel } from './UserMenu.viewmodel';

/** Avatar no cabeçalho; abre a folha da conta (nome, conteúdo extra e sair). */
export function UserMenu({ children }: { children?: ReactNode }) {
  const vm = useUserMenuViewModel();
  if (vm.local) return <Badge tone="neutral">{vm.t.localMode}</Badge>;
  if (!vm.user) return null;
  return (
    <>
      <AvatarButton
        name={vm.user.name}
        photoURL={vm.user.photoURL}
        label={vm.t.openAccount}
        onClick={vm.show}
      />
      <Sheet open={vm.open} onClose={vm.hide} title={vm.t.account} closeLabel={vm.t.close}>
        <Row gap={3} wrap={false}>
          <Avatar name={vm.user.name} photoURL={vm.user.photoURL} size="large" />
          <Stack gap={1}>
            <Text variant="strong">{vm.user.name}</Text>
            {vm.user.email && <Text variant="small">{vm.user.email}</Text>}
          </Stack>
        </Row>
        {children}
        <Button variant="secondary" block onClick={vm.openSettings}>
          {vm.t.settings}
        </Button>
        {vm.confirming ? (
          <Stack gap={2}>
            <Text variant="strong" live>
              {vm.t.signOutConfirm}
            </Text>
            <Row gap={2} wrap={false}>
              <Button variant="secondary" block autoFocus onClick={vm.cancelSignOut}>
                {vm.t.cancel}
              </Button>
              <Button variant="danger" block onClick={vm.signOut}>
                {vm.t.signOut}
              </Button>
            </Row>
          </Stack>
        ) : (
          <Button variant="danger" block onClick={vm.askSignOut}>
            {vm.t.signOut}
          </Button>
        )}
      </Sheet>
    </>
  );
}
