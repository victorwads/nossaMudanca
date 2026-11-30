import type { ComponentName } from './reference';
import { useState } from 'react';
import { List, ListItem } from '../lists';

export function ListsPreview({ name }: { name: ComponentName<'lists'> }) {
  const [selected, setSelected] = useState(true);

  switch (name) {
    case 'List':
      return (
        <List label="Example items">
          <ListItem title="Books" subtitle="Living room" leading="📚" trailing="3" />
          <ListItem title="Kitchen" subtitle="Open details" to="#buttons-Button" chevron />
          <ListItem
            title="Selected item"
            current={selected}
            onSelect={() => setSelected((value) => !value)}
          />
        </List>
      );
    case 'ListItem':
      return (
        <>
          <ListItem title="Books" subtitle="Living room" leading="📚" trailing="3" />
          <ListItem title="Kitchen" subtitle="Open details" to="#buttons-Button" chevron />
          <ListItem
            title="Selected item"
            current={selected}
            onSelect={() => setSelected((value) => !value)}
          />
        </>
      );
  }
}
