import { useEffect, useState } from 'react';
import { Button } from '../buttons';
import { Card, Screen, Section, Stack } from '../containers';
import { ButtonsPreview } from './buttons';
import { ChatPreview } from './chat';
import { DocsPreview } from './docs';
import { AudioPreview } from './audio';
import { CameraPreview } from './camera';
import { OverlaysPreview } from './overlays';
import { FormsPreview } from './forms';
import { ContainersPreview } from './containers';
import { ListsPreview } from './lists';
import { NavigationPreview } from './navigation';
import { FeedbackPreview } from './feedback';
import { MediaPreview } from './media';
import { PrintPreview } from './print';
import { TypographyPreview } from './typography';
import { Plan2DPreview } from './plan2d';
import { Scene3DPreview } from './scene3d';
import { Viewer3DPreview } from './viewer3d';

export function DesignSystemPreview() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const html = document.documentElement;
    const previous = html.getAttribute('data-theme');
    html.setAttribute('data-theme', dark ? 'dark' : 'light');
    return () => {
      if (previous === null) html.removeAttribute('data-theme');
      else html.setAttribute('data-theme', previous);
    };
  }, [dark]);
  return (
    <Screen
      title="Design System"
      actions={<Button onClick={() => setDark(!dark)}>{dark ? 'Light' : 'Dark'}</Button>}
    >
      <Stack>
        <Section title="Buttons">
          <Card>
            <ButtonsPreview />
          </Card>
        </Section>
        <Section title="Audio">
          <AudioPreview />
        </Section>
        <Section title="Camera">
          <CameraPreview />
        </Section>
        <Section title="Chat">
          <ChatPreview />
        </Section>
        <Section title="Containers">
          <ContainersPreview />
        </Section>
        <Section title="Docs">
          <DocsPreview />
        </Section>
        <Section title="Forms">
          <FormsPreview />
        </Section>
        <Section title="Lists">
          <ListsPreview />
        </Section>
        <Section title="Navigation">
          <NavigationPreview />
        </Section>
        <Section title="Overlays">
          <OverlaysPreview />
        </Section>
        <Section title="Feedback">
          <FeedbackPreview />
        </Section>
        <Section title="Media">
          <MediaPreview />
        </Section>
        <Section title="Print">
          <PrintPreview />
        </Section>
        <Section title="Typography">
          <TypographyPreview />
        </Section>
        <Section title="Plan 2D">
          <Plan2DPreview />
        </Section>
        <Section title="Scene 3D">
          <Scene3DPreview />
        </Section>
        <Section title="Viewer 3D">
          <Viewer3DPreview />
        </Section>
      </Stack>
    </Screen>
  );
}
