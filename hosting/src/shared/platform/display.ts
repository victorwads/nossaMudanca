/** Detecção do ambiente de exibição (PWA instalado, iOS) sem depender de produto. */

export interface PlatformInfo {
  userAgent: string;
  maxTouchPoints: number;
}

/** iPhone/iPad/iPod, incluindo iPadOS que se apresenta como Mac com toque. */
export function isIos({ userAgent, maxTouchPoints }: PlatformInfo): boolean {
  if (/iPad|iPhone|iPod/.test(userAgent)) return true;
  return userAgent.includes('Macintosh') && maxTouchPoints > 1;
}

export function currentPlatform(): PlatformInfo {
  return { userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints };
}

/** Verdadeiro quando o app roda instalado (tela inicial), e não numa aba do navegador. */
export function isStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return (
    iosStandalone ||
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches
  );
}
