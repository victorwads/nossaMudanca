import { assistantDiscoveryToolName, assistantDiscoveryToolTitle } from '@nossa-mudanca/app-tools';
import type { ChatMessage, ChatToolCall, ChatToolDeclaration } from './chatProvider';
import type { ChatTool } from './chatTurn';

const domains = ['move', 'boxes', 'home', 'truck', 'chat'] as const;
type Domain = (typeof domains)[number];
export const ENABLE_DOMAINS = assistantDiscoveryToolName;
const domainOf = (name: string) => (name === 'ui_show' ? 'chat' : name.split('_')[0]);
const isDomain = (value: unknown): value is Domain => domains.some((name) => name === value);
const description =
  'Enable tool domains: move (dates, addresses, members), boxes (inventory, item review, photos, audio), home (floor plan and furniture), truck (transport and cargo), chat (show references). In the next round, all tools in those domains are ready to call directly.';
const discovery: ChatToolDeclaration = {
  name: ENABLE_DOMAINS,
  description,
  parameters: {
    type: 'object',
    properties: {
      domains: { type: 'array', items: { type: 'string', enum: [...domains] }, minItems: 1 },
    },
    required: ['domains'],
  },
};
/** Documentation-only view of the discovery tool; the chat declares the same object to the model. */
export const discoveryReference = {
  name: ENABLE_DOMAINS,
  title: assistantDiscoveryToolTitle,
  description: discovery.description,
  inputSchema: discovery.parameters,
  example: { domains: ['boxes', 'home'] },
};
const invalidDomain = 'Choose at least one valid domain: move, boxes, home, truck, or chat.';
const nextStep =
  'Call the listed tools directly on the next round. No further discovery is needed for them.';

/** Restore domain activation from the transcript; new domains append their tools in request order. */
export function createChatToolCatalog(
  tools: readonly ChatTool[],
  messages: readonly ChatMessage[],
) {
  const active = new Map<string, ChatTool>();
  const enable = (requested: readonly Domain[]) => {
    for (const domain of requested) {
      for (const tool of tools) {
        const { name } = tool.declaration;
        if (domainOf(name) === domain) active.set(name, tool);
      }
    }
  };
  enable(['chat']);
  for (const message of messages) {
    if (message.role !== 'tool') continue;
    for (const { name, response } of message.results) {
      if (name === ENABLE_DOMAINS && Array.isArray(response.enabledDomains)) {
        enable(response.enabledDomains.filter(isDomain));
      }
    }
  }
  return {
    declarations: () => [
      discovery,
      ...Array.from(active.values(), ({ declaration }) => declaration),
    ],
    discover(call: ChatToolCall): Record<string, unknown> | null {
      if (call.name !== ENABLE_DOMAINS) return null;
      const requested = call.args.domains;
      if (!Array.isArray(requested) || !requested.length || !requested.every(isDomain)) {
        return { error: invalidDomain };
      }
      const enabledDomains = [...new Set(requested)];
      enable(enabledDomains);
      const catalog = Array.from(active.values()).flatMap(({ declaration: tool }) => {
        if (!enabledDomains.some((domain) => domain === domainOf(tool.name))) return [];
        return [{ name: tool.name, description: tool.description.replace(/\s+/g, ' ').trim() }];
      });
      return { enabledDomains, catalog, nextStep };
    },
  };
}
