import { useState } from 'react';
import { Stack } from '../containers';
import { AppNavigation, PhaseTiles, TabBar, TopBar } from '../navigation';

export function NavigationPreview() {
  const [tab, setTab] = useState('all');
  return (
    <Stack>
      <TopBar brand="Moving home" homeTo="/design-system" trailing="Account" />
      <AppNavigation
        label="Main navigation"
        items={[
          { id: 'home', to: '/design-system', label: 'Home', icon: '⌂', end: true },
          { id: 'boxes', to: '/design-system/boxes', label: 'Boxes', icon: '□' },
        ]}
      />
      <TabBar
        label="Filter boxes"
        items={[
          { id: 'all', label: 'All', selected: tab === 'all', onSelect: () => setTab('all') },
          {
            id: 'packed',
            label: 'Packed',
            selected: tab === 'packed',
            onSelect: () => setTab('packed'),
          },
        ]}
      />
      <TabBar
        label="Pages"
        orientation="vertical-desktop"
        items={[
          { id: 'overview', label: 'Overview', to: '/design-system' },
          { id: 'details', label: 'Details', to: '/design-system/details' },
        ]}
      />
      <PhaseTiles
        unavailableLabel="Coming soon"
        items={[
          {
            id: 'plan',
            step: 1,
            title: 'Plan',
            description: 'Prepare your move',
            to: '/design-system',
            available: true,
          },
          {
            id: 'move',
            step: 2,
            title: 'Move',
            description: 'Move day',
            to: '/design-system',
            available: false,
          },
        ]}
      />
    </Stack>
  );
}
