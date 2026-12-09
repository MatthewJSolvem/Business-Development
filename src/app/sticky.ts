import { useCallback, useState, type Dispatch, type SetStateAction } from 'react';

const PREFIX = 'bd.filter.';

function read<T>(key: string, initial: T): T {
  try {
    const raw = sessionStorage.getItem(PREFIX + key);
    return raw === null ? initial : (JSON.parse(raw) as T);
  } catch {
    return initial;
  }
}

/**
 * Like useState, but remembered for the browser tab's session: a filter stays as it was when you move between
 * screens (or the page reloads after signing in), and is gone once the tab or browser is closed.
 * Screens that use the same key share the value, as the company group filter does.
 */
export function useSticky<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => read(key, initial));
  const set = useCallback<Dispatch<SetStateAction<T>>>((next) => {
    setValue((cur) => {
      const v = typeof next === 'function' ? (next as (c: T) => T)(cur) : next;
      try { sessionStorage.setItem(PREFIX + key, JSON.stringify(v)); } catch { /* storage full or blocked: keep it in memory only */ }
      return v;
    });
  }, [key]);
  return [value, set];
}

/** Clears every remembered filter, for tests and for signing out. */
export function clearStickyFilters(): void {
  for (const k of Object.keys(sessionStorage)) if (k.startsWith(PREFIX)) sessionStorage.removeItem(k);
}
