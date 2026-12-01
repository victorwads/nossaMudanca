import type { ComponentName } from './reference';
import {
  Badge,
  BadgeLink,
  Banner,
  ElapsedTime,
  EmptyState,
  FailureDetails,
  Loading,
  ProgressBar,
  ProgressRings,
} from '../feedback';
import { Button } from '../buttons';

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

const BOX_NAMES = [
  'Kitchen',
  'Books',
  '',
  'Winter clothes and a very long name that must be cut',
  '',
  'Bathroom',
  'Tools',
  'Toys',
  'Garage',
  '',
  'Office',
  'Pantry',
];
const PHOTO_COLORS = [
  '#3a78c9',
  '#c95a3a',
  '#3aa36b',
  '#a43ac9',
  '#c9a43a',
  '#3ac9c0',
  '#7a7a8c',
  '#c93a6b',
];

function boxRows(count: number) {
  return BOX_NAMES.slice(0, count).map((name, index) => ({
    id: String(index),
    to: '#boxes',
    title: `CX-${String(index + 8).padStart(3, '0')}`,
    subtitle: name || undefined,
  }));
}

/** Flat colour tile as an inline image, so the demo needs no network or storage. */
function swatch(color: string) {
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="${color}"/></svg>`,
  )}`;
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
          <Banner action={<Button size="small">Undo</Button>}>Box closed.</Banner>
        </>
      );
    case 'ElapsedTime':
      return <ElapsedTime since="2025-01-01T00:00:00Z" />;
    case 'EmptyState':
      return <EmptyState title="No items yet" description="Add an item to get started." />;
    case 'FailureDetails':
      return (
        <FailureDetails
          summary="2 boxes could not be reviewed"
          hints={['The next attempt happens automatically in 2 minutes.']}
          detailsTitle="Failure details"
          items={[
            {
              id: 'a',
              title: 'Box CX-004',
              reason: '401 Invalid key · OpenAI',
              to: '#feedback-FailureDetails',
            },
            { id: 'b', title: 'Box CX-009', reason: '429 Usage limit reached · Google AI' },
          ]}
          onRetry={() => undefined}
          onClear={() => undefined}
          retryLabel="Retry now"
          clearLabel="Clear errors"
          link={{ to: '#feedback-FailureDetails', label: 'Open review conversation' }}
        />
      );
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
                rows: boxRows(8),
                moreLabel: 'and 4 more',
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
                rows: PHOTO_COLORS.map((color, index) => ({
                  id: String(index),
                  to: '#photos',
                  title: 'Photo',
                  caption: `CX-${String(index + 1).padStart(3, '0')}`,
                  subtitle: index % 3 === 2 ? 'Item' : 'Box',
                  thumbnailUrl: swatch(color),
                })),
                moreLabel: 'and 5 more',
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
                rows: boxRows(3).map((row, index) => ({
                  ...row,
                  subtitle: `Audio ${index + 1}${row.subtitle ? ` · ${row.subtitle}` : ''}`,
                  audio: {
                    loadBlob: silentWav,
                    playLabel: 'Play',
                    pauseLabel: 'Pause',
                    errorLabel: 'Could not play',
                  },
                })),
                loading: false,
                loadingLabel: 'Loading',
                emptyLabel: 'Nothing pending',
                settingsTo: '#audio',
                settingsLabel: 'Open audio settings',
              },
            },
            {
              id: 'reviews',
              icon: 'clipboard-check',
              label: 'Reviews',
              count: '1 of 2',
              value: 1,
              max: 2,
              popover: {
                layout: 'list',
                rows: [],
                loading: true,
                loadingLabel: 'Loading the list…',
                emptyLabel: 'Nothing pending right now.',
                settingsTo: '#reviews',
                settingsLabel: 'Open review settings',
              },
            },
          ]}
        />
      );
    case 'ProgressBar':
      return <ProgressBar label="Packing progress" value={3} max={5} valueText="3 of 5 items" />;
  }
}
