import { appTools, assistantUiTools } from '@nossa-mudanca/app-tools';
import { expect, it } from 'vitest';
import { toolDomains } from './toolGroups';

it('lists every registered tool once, under its own domain', () => {
  const data = toolDomains.filter(({ id }) => id !== 'chat').flatMap(({ tools }) => tools);
  expect(data).toEqual(appTools.map(({ name }) => name));
  expect(toolDomains.at(-1)?.tools).toEqual([
    'tools_enable_domains',
    ...Object.keys(assistantUiTools),
  ]);
});
