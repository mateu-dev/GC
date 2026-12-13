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
