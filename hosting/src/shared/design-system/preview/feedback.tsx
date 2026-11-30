import {
  Badge,
  BadgeLink,
  Banner,
  ElapsedTime,
  EmptyState,
  Loading,
  ProgressBar,
} from '../feedback';
import { Row, Stack } from '../containers';

export function FeedbackPreview() {
  return (
    <Stack>
      <Row>
        <Badge>New</Badge>
        <Badge tone="neutral">Draft</Badge>
        <BadgeLink to="/design-system">Open</BadgeLink>
      </Row>
      <Banner>Information</Banner>
      <Banner tone="warning">Check this item</Banner>
      <Banner tone="error">Something went wrong</Banner>
      <Loading label="Loading" />
      <EmptyState title="No items yet" description="Add an item to get started." />
      <ProgressBar label="Packing progress" value={3} max={5} valueText="3 of 5 items" />
      <ElapsedTime since="2025-01-01T00:00:00Z" />
    </Stack>
  );
}
