import type { ComponentName } from './reference';
import {
  Code,
  Icon,
  CodeTitle,
  FragileGlassIcon,
  StatusMark,
  StatusNote,
  Text,
  Title,
} from '../typography';

export function TypographyPreview({ name }: { name: ComponentName<'typography'> }) {
  switch (name) {
    case 'Icon':
      return <Icon name="package" />;
    case 'Code':
      return <Code>CX-001</Code>;
    case 'CodeTitle':
      return (
        <CodeTitle code="CX-002" name="Kitchen" marks={[{ tone: 'fragile', label: 'Fragile' }]} />
      );
    case 'FragileGlassIcon':
      return <FragileGlassIcon />;
    case 'StatusMark':
      return (
        <>
          <StatusMark tone="success" label="Complete" />
          <StatusMark tone="pending" label="Pending" />
          <StatusMark tone="empty" label="Empty" />
          <StatusMark tone="car" label="Car" />
          <StatusMark tone="internal" label="Inside another box" />
        </>
      );
    case 'StatusNote':
      return <StatusNote tone="fragile" label="Fragile" text="Fragile" />;
    case 'Text':
      return (
        <>
          <Text>Body text</Text>
          <Text variant="muted">Muted text</Text>
          <Text variant="small">Small text</Text>
          <Text variant="strong">Strong text</Text>
        </>
      );
    case 'Title':
      return (
        <>
          <Title level={1}>Heading one</Title>
          <Title>Heading two</Title>
          <Title level={3}>Heading three</Title>
        </>
      );
  }
}
