// [TL-UI-F-HK: Zero-Flicker LocalStorage Preference Hook]
"use client";

import { useCallback, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};

export function useLocalPref(key: string, fallback: string): [string, (next: string) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => (typeof window === "undefined" ? fallback : window.localStorage.getItem(key) ?? fallback),
    () => fallback
  );

  const setValue = useCallback(
    (next: string) => {
      if (typeof window !== "undefined") window.localStorage.setItem(key, next);
      listeners.forEach((cb) => cb());
    },
    [key]
  );

  return [value, setValue];
}
