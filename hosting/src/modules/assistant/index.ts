/** API pública do módulo do assistente (IA: preferências, busca no aparelho, WebMCP). */
export { AssistantRunsProvider } from './features/chat/context/AssistantRunsProvider';
export { WebMcpBridge } from './features/webmcp';
export { AiSettingsProvider } from './features/settings/context/AiSettingsProvider';
export { AiSettingsPanel } from './features/settings/components/AiSettingsPanel';
export { AiBackgroundQueuesProvider } from './features/background-queues/context/AiBackgroundQueuesProvider';
export { AiQueueIndicators } from './features/background-queues/components/AiQueueIndicators';
export { AiStorageCard } from './features/embeddings/components/AiStorageCard';
export {
  useSemanticSearch,
  type SemanticSearch,
} from './features/embeddings/hooks/useSemanticSearch';
export type { SemanticHit } from './features/embeddings/models/similarity';
