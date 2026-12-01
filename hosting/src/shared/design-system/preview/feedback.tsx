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

/** Two seconds of silence, so the demo play button works without any network or storage. */
function silentWav() {
  const rate = 8000;
  const bytes = rate * 2;
  const view = new DataView(new ArrayBuffer(44 + bytes));
  const text = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index += 1)
      view.setUint8(offset + index, value.charCodeAt(index));
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + bytes, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, bytes, true);
  return Promise.resolve(new Blob([view], { type: 'audio/wav' }));
}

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
              id: 'search',
              icon: 'search',
              label: 'Search index',
              count: '7 of 12',
              value: 7,
              max: 12,
              popover: {
                layout: 'list',
                rows: [
                  { id: 'a', to: '#search', title: 'CX-008', subtitle: 'Kitchen' },
                  { id: 'b', to: '#search', title: 'CX-009', subtitle: 'Books' },
                ],
                moreLabel: 'and 3 more',
                loading: false,
                loadingLabel: 'Loading',
                emptyLabel: 'Nothing pending',
                settingsTo: '#search',
                settingsLabel: 'Open search settings',
              },
            },
            {
              id: 'images',
              icon: 'image',
              label: 'Photos',
              count: '3 of 8',
              value: 3,
              max: 8,
              popover: {
                layout: 'thumbnails',
                rows: [
                  { id: 'a', to: '#photos', title: 'CX-001' },
                  { id: 'b', to: '#photos', title: 'CX-002' },
                ],
                loading: false,
                loadingLabel: 'Loading',
                emptyLabel: 'Nothing pending',
                settingsTo: '#photos',
                settingsLabel: 'Open photo settings',
              },
            },
            {
              id: 'audio',
              icon: 'audio-lines',
              label: 'Audio',
              count: '0 of 4',
              value: 0,
              max: 4,
              popover: {
                layout: 'list',
                rows: [
                  {
                    id: 'a',
                    to: '#audio',
                    title: 'CX-003',
                    subtitle: 'Audio 1',
                    audio: {
                      loadBlob: silentWav,
                      playLabel: 'Play',
                      pauseLabel: 'Pause',
                      errorLabel: 'Could not play',
                    },
                  },
                ],
                loading: false,
                loadingLabel: 'Loading',
                emptyLabel: 'Nothing pending',
                settingsTo: '#audio',
                settingsLabel: 'Open audio settings',
              },
            },
          ]}
        />
      );
    case 'ProgressBar':
      return <ProgressBar label="Packing progress" value={3} max={5} valueText="3 of 5 items" />;
  }
}
