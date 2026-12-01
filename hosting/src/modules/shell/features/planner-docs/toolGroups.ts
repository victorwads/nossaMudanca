import {
  appToolModules,
  assistantDiscoveryToolName,
  assistantUiTools,
} from '@nossa-mudanca/app-tools';

type Domain = (typeof appToolModules)[number]['name'] | 'chat';

/** Tool names per domain, read from the registry so the guide never lists a retired tool. */
export const toolDomains: readonly { id: Domain; tools: readonly string[] }[] = [
  ...appToolModules.map(({ name, tools }) => ({
    id: name,
    tools: tools.map((tool) => `${name}_${tool.name}`),
  })),
  { id: 'chat', tools: [assistantDiscoveryToolName, ...Object.keys(assistantUiTools)] },
];
