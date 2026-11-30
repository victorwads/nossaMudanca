import { useState } from 'react';
import { List, ListItem } from '../lists';

export function ListsPreview() {
  const [selected, setSelected] = useState(true);
  return (
    <List label="Example items">
      <ListItem title="Books" subtitle="Living room" leading="📚" trailing="3" />
      <ListItem title="Kitchen" subtitle="Open details" to="/design-system" chevron />
      <ListItem
        title="Selected item"
        current={selected}
        onSelect={() => setSelected((value) => !value)}
      />
    </List>
  );
}
