import { Button, ButtonLink } from '../buttons';
import { Row, Stack } from '../containers';

export function ButtonsPreview() {
  return (
    <Stack>
      <Row>
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="danger">Danger</Button>
      </Row>
      <Row>
        <Button variant="ghost">Ghost</Button>
        <Button variant="subtle">Subtle</Button>
        <Button disabled>Disabled</Button>
      </Row>
      <ButtonLink to="/design-system">Link</ButtonLink>
    </Stack>
  );
}
