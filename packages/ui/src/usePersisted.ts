/**
 * usePersisted: useState backed by localStorage under the `gk:` prefix.
 * Safe when storage is missing, blocked or holds a value of the wrong type.
 */
import { useCallback, useState } from "react";

export const PREFIX = "gk:";

type Store = Pick<Storage, "getItem" | "setItem">;

/** Read a setting; a missing, broken or wrong-typed value gives `initial`. */
export function readSetting<T extends string | number | boolean>(key: string, initial: T, store?: Store): T {
  try {
    const raw = (store ?? window.localStorage).getItem(PREFIX + key);
    if (raw === null) return initial;
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === typeof initial ? (parsed as T) : initial;
  } catch {
    return initial;
  }
}

/** Write a setting; returns false when storage refused (the value then lasts for this visit only). */
export function writeSetting(key: string, value: string | number | boolean, store?: Store): boolean {
  try {
    (store ?? window.localStorage).setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function usePersisted<T extends string | number | boolean>(
  key: string,
  initial: T,
): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => readSetting(key, initial));
  const set = useCallback(
    (v: T) => {
      setValue(v);
      writeSetting(key, v);
    },
    [key],
  );
  return [value, set];
}
