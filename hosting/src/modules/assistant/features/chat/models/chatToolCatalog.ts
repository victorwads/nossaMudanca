import { selectChatTools } from './chatContext';
import type { ChatMessage, ChatToolCall, ChatToolDeclaration } from './chatProvider';
import type { ChatTool } from './chatTurn';

const domains = ['move', 'boxes', 'home', 'truck', 'chat'] as const;
export const ENABLE_DOMAINS = 'tools_enable_domains';
export const DESCRIBE_TOOLS = 'tools_describe';
const domainOf = (name: string) => (name === 'ui_show' ? 'chat' : name.split('_')[0]);
const domainDescription =
  'Activate needed tool domains: move (dates, addresses, members), boxes (inventory, item review, photos, audio), home (floor plan and furniture), truck (transport and cargo), chat (show verified references). Returns a short catalog.';
const schemaDescription =
  'Load full schemas for named tools in active domains before invoking those tools.';
const discovery: ChatToolDeclaration[] = [
  {
    name: ENABLE_DOMAINS,
    description: domainDescription,
    parameters: {
      type: 'object',
      properties: { domains: { type: 'array', items: { type: 'string', enum: [...domains] } } },
      required: ['domains'],
    },
  },
  {
    name: DESCRIBE_TOOLS,
    description: schemaDescription,
    parameters: {
      type: 'object',
      properties: { names: { type: 'array', items: { type: 'string' } } },
      required: ['names'],
    },
  },
];
const invalidDomain = 'No valid tool domain requested.';
const invalidTool = 'Activate the tool domains first, then request valid tool names.';
const fastTools = new Set(['boxes_search']);
function strings(value: unknown, max: number): string[] {
  return Array.isArray(value)
    ? (value as unknown[]).slice(0, max).filter((item): item is string => typeof item === 'string')
    : [];
}

/** This state is rebuilt in chronological order from the existing private transcript. */
export function createChatToolCatalog(
  tools: readonly ChatTool[],
  messages: readonly ChatMessage[],
) {
  const byName = new Map(tools.map((tool) => [tool.declaration.name, tool]));
  const enabled = new Set<string>();
  enabled.add('chat');
  const schemas = new Set<string>(byName.has('ui_show') ? ['ui_show'] : []);
  const enable = (names: readonly string[]) => {
    const catalog: { name: string; description: string }[] = [];
    for (const name of names) {
      if (!domains.some((valid) => valid === name)) continue;
      enabled.add(name);
      for (const tool of tools)
        if (domainOf(tool.declaration.name) === name) {
          const { name: toolName, description } = tool.declaration;
          catalog.push({
            name: toolName,
            description,
          });
          if (fastTools.has(toolName)) schemas.add(toolName);
        }
    }
    return catalog;
  };
  const describe = (names: readonly string[]) =>
    names
      .filter((name) => byName.has(name) && enabled.has(domainOf(name) ?? ''))
      .map((name) => {
        schemas.add(name);
        return name;
      });
  for (const message of messages) {
    if (message.role === 'user') {
      const likely = selectChatTools(tools, message.text);
      if (likely !== tools && likely.some(({ declaration }) => declaration.name === 'boxes_search'))
        enable(['boxes']);
      if (
        /\b(revise|revisar|revisao|revisão|review|audit)\b/i.test(message.text) &&
        /\b(caixas?|boxes?|itens?|items?)\b/i.test(message.text)
      ) {
        enable(['boxes']);
        describe([
          'boxes_list_pending_review',
          'boxes_add_item',
          'boxes_update_item',
          'boxes_mark_box_ai_validated',
        ]);
      }
    } else if (message.role === 'tool') {
      for (const { name, response } of message.results) {
        if (name === ENABLE_DOMAINS) enable(strings(response.enabledDomains, 5));
        if (name === DESCRIBE_TOOLS) describe(strings(response.enabledTools, 12));
      }
    }
  }
  return {
    declarations: () => [
      ...discovery,
      ...[...schemas].flatMap((name) => {
        const tool = byName.get(name);
        return tool ? [tool.declaration] : [];
      }),
    ],
    get: (name: string) => (schemas.has(name) ? byName.get(name) : undefined),
    discover(call: ChatToolCall): Record<string, unknown> | null {
      if (call.name === ENABLE_DOMAINS) {
        const requested = strings(call.args.domains, 5);
        const catalog = enable(requested);
        const enabledDomains = requested.filter((name) => enabled.has(name));
        return enabledDomains.length ? { enabledDomains, catalog } : { error: invalidDomain };
      }
      if (call.name === DESCRIBE_TOOLS) {
        const enabledTools = describe(strings(call.args.names, 12));
        return enabledTools.length ? { enabledTools } : { error: invalidTool };
      }
      return null;
    },
  };
}
