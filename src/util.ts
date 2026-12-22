import { useEffect, useState } from "react";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const cl = (classList: string, ...sw: any[]) =>
  classList + " " + sw.filter(Boolean).join(" ");

export const useApi = function <T>(
  endpoint: string,
  defaultValue: T,
): [T, () => void] {
  const [v, setVersion] = useState(0);
  const [data, setData] = useState<T>(defaultValue);
  useEffect(() => {
    fetch(endpoint).then((res) => res.json().then(setData));
  }, [endpoint, v]);

  return [data, () => setVersion((c) => c + 1)];
};

export function usePersistentState<T>(name: string, defaultValue: T) {
  const [value, setValue] = useState<T>(() => {
    const stored = localStorage.getItem(name);

    if (stored === null) return defaultValue;

    try {
      return JSON.parse(stored).val as T;
    } catch {
      return defaultValue;
    }
  });

  useEffect(() => {
    localStorage.setItem(name, JSON.stringify({ val: value }));
  }, [name, value]);

  return [value, setValue] as const;
}

export function useSetting<T>(key: string, defaultValue: T) {
  const [value, setValue] = useState<T>(() => {
    const stored = localStorage.getItem(name);

    if (stored === null) return defaultValue;

    try {
      return JSON.parse(stored).val as T;
    } catch {
      return defaultValue;
    }
  });

  useEffect(() => {
    localStorage.setItem(name, JSON.stringify({ val: value }));
  }, [name, value]);

  return [value, setValue] as const;
}
