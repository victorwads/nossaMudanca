interface WakeLockSentinelLike {
  release(): Promise<void>;
}
interface WakeLockLike {
  request(type: 'screen'): Promise<WakeLockSentinelLike>;
}

/**
 * Mantém a tela acesa (Screen Wake Lock API) enquanto imprime. Sem suporte ou com recusa,
 * segue sem bloqueio. Devolve a função que libera.
 */
export async function keepScreenAwake(
  nav: { wakeLock?: WakeLockLike } | undefined = typeof navigator === 'undefined'
    ? undefined
    : navigator,
): Promise<() => void> {
  try {
    const sentinel = await nav?.wakeLock?.request('screen');
    return () => void sentinel?.release().catch(() => undefined);
  } catch {
    return () => undefined;
  }
}
