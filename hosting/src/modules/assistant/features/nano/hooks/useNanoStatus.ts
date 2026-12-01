import { useEffect, useState } from 'react';
import { nanoStatus, type NanoMode, type NanoStatus } from '../services/nanoModel';

export function useNanoStatus(mode: NanoMode, enabled = true, poll = true) {
  const [status, setStatus] = useState<NanoStatus | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const refresh = () => {
      void nanoStatus(mode).then((next) => {
        if (active) setStatus(next);
      });
    };
    refresh();
    const interval = poll ? window.setInterval(refresh, 3000) : undefined;
    window.addEventListener('focus', refresh);
    window.addEventListener('nossaMudanca.nano.downloaded', refresh);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('nossaMudanca.nano.downloaded', refresh);
    };
  }, [enabled, mode, poll]);
  return enabled ? status : null;
}
