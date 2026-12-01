import { expect, it } from 'vitest';
import { aiSettingsSection, aiSettingsSectionQuery } from './aiSettingsSection';

it('routes to a known AI subsection or falls back to general', () => {
  expect(aiSettingsSection(null)).toBe('general');
  expect(aiSettingsSection('invalid')).toBe('general');
  expect(aiSettingsSection('images')).toBe('images');
  expect(aiSettingsSection('audio')).toBe('audio');
  expect(aiSettingsSection('search')).toBe('search');
});

it('keeps other parameters when navigating and omits the default section', () => {
  const query = new URLSearchParams('other=1&section=images');
  expect(aiSettingsSectionQuery('audio', query)).toBe('?other=1&section=audio');
  expect(aiSettingsSectionQuery('general', query)).toBe('?other=1');
  expect(aiSettingsSectionQuery('general', new URLSearchParams())).toBe('');
});
