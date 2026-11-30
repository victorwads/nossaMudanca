import type { Entry } from './reference';
import { ButtonsPreview } from './buttons';
import { FormsPreview } from './forms';
import { FeedbackPreview } from './feedback';
import { TypographyPreview } from './typography';
import { ContainersPreview } from './containers';
import { ListsPreview } from './lists';
import { NavigationPreview } from './navigation';
import { OverlaysPreview } from './overlays';
import { DocsPreview } from './docs';
import { MediaPreview } from './media';
import { AudioPreview } from './audio';
import { CameraPreview } from './camera';
import { ChatPreview } from './chat';
import { PrintPreview } from './print';
import { Plan2DPreview } from './plan2d';
import { Scene3DPreview } from './scene3d';
import { Viewer3DPreview } from './viewer3d';
export function Example({ entry }: { entry: Entry }) {
  switch (entry.group) {
    case 'buttons':
      return <ButtonsPreview name={entry.name} />;
    case 'forms':
      return <FormsPreview name={entry.name} />;
    case 'feedback':
      return <FeedbackPreview name={entry.name} />;
    case 'typography':
      return <TypographyPreview name={entry.name} />;
    case 'containers':
      return <ContainersPreview name={entry.name} />;
    case 'lists':
      return <ListsPreview name={entry.name} />;
    case 'navigation':
      return <NavigationPreview name={entry.name} />;
    case 'overlays':
      return <OverlaysPreview />;
    case 'docs':
      return <DocsPreview name={entry.name} />;
    case 'media':
      return <MediaPreview name={entry.name} />;
    case 'audio':
      return <AudioPreview name={entry.name} />;
    case 'camera':
      return <CameraPreview />;
    case 'chat':
      return <ChatPreview name={entry.name} />;
    case 'print':
      return <PrintPreview name={entry.name} />;
    case 'plan2d':
      return <Plan2DPreview />;
    case 'scene3d':
      return <Scene3DPreview />;
    case 'viewer3d':
      return <Viewer3DPreview />;
  }
}
