import { useWebMcpBridgeViewModel } from './WebMcpBridge.viewmodel';

/** Registra as ferramentas do app no WebMCP do navegador (não renderiza nada). */
export function WebMcpBridge() {
  useWebMcpBridgeViewModel();
  return null;
}
