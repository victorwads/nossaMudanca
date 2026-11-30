/**
 * Camada de IA (Genkit). NÃO é importada por src/index.ts ainda: nenhuma Function exportada
 * usa IA nem referencia os secrets. Ver README.md desta pasta (decisão pendente).
 */
export * from './flows/describe-photo.js';
export * from './genkit.js';
export * from './providers.js';
export * from './runtime.js';
export * from './secrets.js';
export * from './usage.js';
