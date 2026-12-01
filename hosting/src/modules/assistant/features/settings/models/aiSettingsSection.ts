export const AI_SECTIONS = ['general', 'search', 'images', 'audio', 'reviews'] as const;
export type AiSection = (typeof AI_SECTIONS)[number];

export function aiSettingsSection(value: string | null): AiSection {
  return AI_SECTIONS.find((section) => section === value) ?? 'general';
}

export function aiSettingsSectionQuery(section: AiSection, url: URLSearchParams) {
  const next = new URLSearchParams(url);
  if (section === 'general') next.delete('section');
  else next.set('section', section);
  const search = next.toString();
  return search ? `?${search}` : '';
}
