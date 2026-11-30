import {
  Code,
  CodeTitle,
  FragileGlassIcon,
  StatusMark,
  StatusNote,
  Text,
  Title,
} from '../typography';
import { Row, Stack } from '../containers';

export function TypographyPreview() {
  return (
    <Stack>
      <Title level={1}>Heading one</Title>
      <Title>Heading two</Title>
      <Title level={3}>Heading three</Title>
      <Text>Body text</Text>
      <Text variant="muted">Muted text</Text>
      <Text variant="small">Small text</Text>
      <Text variant="strong">Strong text</Text>
      <Row>
        <Code>CX-001</Code>
        <CodeTitle code="CX-002" name="Kitchen" marks={[{ tone: 'fragile', label: 'Fragile' }]} />
        <FragileGlassIcon />
        <StatusMark tone="success" label="Complete" />
        <StatusMark tone="pending" label="Pending" />
        <StatusMark tone="empty" label="Empty" />
        <StatusMark tone="car" label="Car" />
        <StatusMark tone="internal" label="Inside another box" />
        <StatusNote tone="fragile" label="Fragile" text="Fragile" />
      </Row>
    </Stack>
  );
}
