import { appToolMetadata, assistantUiTools } from '@nossa-mudanca/app-tools';
import { expect, it } from 'vitest';
import { iconRegistry } from './iconRegistry';

it('has a registered icon and both progress labels for every tool', () => {
  const ui = Object.entries(assistantUiTools).map(([name, tool]) => ({ name, ...tool }));
  for (const { name, icon, progressLabel } of [...appToolMetadata, ...ui]) {
    expect(iconRegistry[icon], name).toBeDefined();
    expect(progressLabel.pt.trim(), name).not.toBe('');
    expect(progressLabel.en.trim(), name).not.toBe('');
  }
});
