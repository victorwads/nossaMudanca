import { useCallback, useRef, useState } from 'react';

/** Volatile UI permission scoped to the full user/move/conversation key. Never sync it. */
export function useDestructiveApproval(key: string | null) {
  const grants = useRef(new Set<string>());
  const [approvedKeys, setApprovedKeys] = useState<ReadonlySet<string>>(new Set());
  const isApproved = useCallback(() => key !== null && grants.current.has(key), [key]);
  const setApproved = useCallback(
    (enabled: boolean) => {
      if (!key) return;
      if (enabled) grants.current.add(key);
      else grants.current.delete(key);
      setApprovedKeys(new Set(grants.current));
    },
    [key],
  );
  return { approved: key !== null && approvedKeys.has(key), isApproved, setApproved };
}
