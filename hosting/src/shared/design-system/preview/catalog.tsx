import { useEffect, useState } from 'react';
import { Button } from '../buttons';
import { Card, Screen, Section, Stack } from '../containers';
import { ButtonsPreview } from './buttons';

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
      </Stack>
    </Screen>
  );
}
