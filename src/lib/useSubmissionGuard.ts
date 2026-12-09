import { useCallback, useRef, useState } from "react";

/** Lock synchronously, before React can render a disabled submit button. */
export default function useSubmissionGuard(holdAfterSuccess = false) {
  const locked = useRef(false);
  const [pending, setPending] = useState(false);
  const reset = useCallback(() => {
    locked.current = false;
    setPending(false);
  }, []);
  const isLocked = useCallback(() => locked.current, []);
  const run = useCallback(
    async (submit: () => Promise<boolean>) => {
      if (locked.current) return false;
      locked.current = true;
      setPending(true);
      let succeeded = false;
      try {
        succeeded = await submit();
        return succeeded;
      } finally {
        if (!succeeded || !holdAfterSuccess) locked.current = false;
        setPending(false);
      }
    },
    [holdAfterSuccess],
  );
  return { run, reset, isLocked, pending };
}
