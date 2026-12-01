import type { ComponentName } from './reference';
import {
  Badge,
  BadgeLink,
  Banner,
  ElapsedTime,
  EmptyState,
  Loading,
  ProgressBar,
  ProgressRings,
} from '../feedback';

export function FeedbackPreview({ name }: { name: ComponentName<'feedback'> }) {
  switch (name) {
    case 'Badge':
      return (
        <>
          <Badge>New</Badge>
          <Badge tone="neutral">Draft</Badge>
        </>
      );
    case 'BadgeLink':
      return <BadgeLink to="#buttons-Button">Open</BadgeLink>;
    case 'Banner':
      return (
        <>
          <Banner>Information</Banner>
          <Banner tone="warning">Check this item</Banner>
          <Banner tone="error">Something went wrong</Banner>
        </>
      );
    case 'ElapsedTime':
      return <ElapsedTime since="2025-01-01T00:00:00Z" />;
    case 'EmptyState':
      return <EmptyState title="No items yet" description="Add an item to get started." />;
    case 'Loading':
      return <Loading label="Loading" />;
    case 'ProgressRings':
      return (
        <ProgressRings
          items={[
            {
              to: '#search',
              icon: 'search',
              label: 'Search index',
              count: '7 of 12',
              value: 7,
              max: 12,
            },
            { to: '#photos', icon: 'image', label: 'Photos', count: '3 of 8', value: 3, max: 8 },
            {
              to: '#audio',
              icon: 'audio-lines',
              label: 'Audio',
              count: '0 of 4',
              value: 0,
              max: 4,
            },
          ]}
        />
      );
    case 'ProgressBar':
      return <ProgressBar label="Packing progress" value={3} max={5} valueText="3 of 5 items" />;
  }
}
