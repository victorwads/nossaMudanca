import type { ComponentName } from './reference';
import { useState } from 'react';

import { AppNavigation, PhaseTiles, TabBar, TopBar } from '../navigation';

export function NavigationPreview({ name }: { name: ComponentName<'navigation'> }) {
  const [tab, setTab] = useState('all');

  switch (name) {
    case 'AppNavigation':
      return (
        <AppNavigation
          label="Main navigation"
          items={[
            { id: 'home', to: '#buttons-Button', label: 'Home', icon: '⌂', end: true },
            { id: 'boxes', to: '#lists-List', label: 'Boxes', icon: '□' },
          ]}
        />
      );
    case 'PhaseTiles':
      return (
        <PhaseTiles
          unavailableLabel="Coming soon"
          items={[
            {
              id: 'plan',
              step: 1,
              title: 'Plan',
              description: 'Prepare your move',
              to: '#buttons-Button',
              available: true,
            },
            {
              id: 'move',
              step: 2,
              title: 'Move',
              description: 'Move day',
              to: '#buttons-Button',
              available: false,
            },
          ]}
        />
      );
    case 'TabBar':
      return (
        <>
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
              { id: 'overview', label: 'Overview', to: '#buttons-Button' },
              { id: 'details', label: 'Details', to: '#docs-DocSection' },
            ]}
          />
        </>
      );
    case 'TopBar':
      return <TopBar brand="Moving home" homeTo="#buttons-Button" trailing="Account" />;
  }
}
