import type { ComponentName } from './reference';
import { Button, ButtonLink } from '../buttons';

export function ButtonsPreview({ name }: { name: ComponentName<'buttons'> }) {
  switch (name) {
    case 'Button':
      return (
        <div className="catalog-variants">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="subtle">Subtle</Button>
          <Button disabled>Disabled</Button>
        </div>
      );
    case 'ButtonLink':
      return <ButtonLink to="#buttons-Button">Button</ButtonLink>;
  }
}
