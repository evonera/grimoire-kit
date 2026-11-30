/**
 * usePersisted: useState backed by localStorage under the `gk:` prefix.
 * Safe when storage is missing, blocked or holds a value of the wrong type.
 */
import { useCallback, useState } from "react";

const PREFIX = "gk:";

export function usePersisted<T extends string | number | boolean>(
  key: string,
  initial: T,
): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(PREFIX + key);
      if (raw === null) return initial;
      const parsed: unknown = JSON.parse(raw);
      return typeof parsed === typeof initial ? (parsed as T) : initial;
    } catch {
      return initial;
    }
  });
  const set = useCallback(
    (v: T) => {
      setValue(v);
      try {
        window.localStorage.setItem(PREFIX + key, JSON.stringify(v));
      } catch {
        /* storage unavailable: the setting lasts for this visit only */
      }
    },
    [key],
  );
  return [value, set];
}
