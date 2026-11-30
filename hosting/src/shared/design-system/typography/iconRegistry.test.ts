import { appToolMetadata } from '@nossa-mudanca/app-tools';
import { expect, it } from 'vitest';
import { iconRegistry } from './iconRegistry';

it('has a registered icon and both progress labels for every tool', () => {
  for (const { name, icon, progressLabel } of appToolMetadata) {
    expect(iconRegistry[icon], name).toBeDefined();
    expect(progressLabel.pt.trim(), name).not.toBe('');
    expect(progressLabel.en.trim(), name).not.toBe('');
  }
});
