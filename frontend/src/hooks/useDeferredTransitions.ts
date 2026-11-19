import { useEffect, useState } from 'react';

/**
 * Enables CSS transitions only after the panel's first paint.
 * A transition that is already active on mount animates the panel's initial
 * position, sweeping it across the page and exposing the content behind it.
 */
export function useDeferredTransitions() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setEnabled(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, []);

  return enabled;
}
