import type { ComponentName } from './reference';
import { useState } from 'react';
import { DataTable, List, ListItem } from '../lists';

export function ListsPreview({ name }: { name: ComponentName<'lists'> }) {
  const [selected, setSelected] = useState(true);

  switch (name) {
    case 'DataTable':
      return (
        <DataTable
          label="Monthly usage"
          headerLabel="Provider"
          estimatedLabel="Estimated value"
          columns={[
            { id: 'requests', label: 'Requests' },
            { id: 'input', label: 'Input' },
            { id: 'output', label: 'Output' },
          ]}
          rows={[
            {
              id: 'a',
              title: 'OpenAI',
              subtitle: 'model-a',
              cells: [{ text: '12' }, { text: '1,200' }, { text: '340' }],
            },
            {
              id: 'b',
              title: 'On device',
              subtitle: 'model-b',
              cells: [{ text: '3' }, { text: '90', estimated: true }, { text: '—' }],
            },
          ]}
          footer={{
            title: 'Total',
            cells: [{ text: '15' }, { text: '1,290', estimated: true }, { text: '340' }],
          }}
        />
      );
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
