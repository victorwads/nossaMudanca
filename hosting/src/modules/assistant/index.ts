/** API pública do módulo do assistente (IA: preferências, busca no aparelho, WebMCP). */
export { WebMcpBridge } from './features/webmcp';
export { AiSettingsProvider } from './features/settings/context/AiSettingsProvider';
export { AiSettingsPanel } from './features/settings/components/AiSettingsPanel';
export { EmbeddingsProvider } from './features/embeddings/context/EmbeddingsProvider';
export { AiStorageCard } from './features/embeddings/components/AiStorageCard';
export {
  useSemanticSearch,
  type SemanticSearch,
} from './features/embeddings/hooks/useSemanticSearch';
export type { SemanticHit } from './features/embeddings/models/similarity';
