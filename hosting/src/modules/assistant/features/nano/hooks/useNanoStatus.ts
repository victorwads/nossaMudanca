import { useEffect, useState } from 'react';
import { nanoStatus, type NanoMode, type NanoStatus } from '../services/nanoModel';

export function useNanoStatus(mode: NanoMode) {
  const [status, setStatus] = useState<NanoStatus | null>(null);
  useEffect(() => {
    let active = true;
    const refresh = () => {
      void nanoStatus(mode).then((next) => {
        if (active) setStatus(next);
      });
    };
    refresh();
    const interval = window.setInterval(refresh, 3000);
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
    };
  }, [mode]);
  return status;
}
