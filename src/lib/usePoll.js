import { useCallback, useEffect, useRef, useState } from "react";

// Fetch now, then every `interval` ms while the tab is visible.
export function usePoll(fetcher, deps = [], interval = 2500) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const fetchRef = useRef(fetcher);
  fetchRef.current = fetcher;
  const seq = useRef(0);

  const refresh = useCallback(async () => {
    const my = ++seq.current;
    try {
      const d = await fetchRef.current();
      if (my === seq.current) {
        setData(d);
        setError(null);
      }
    } catch (e) {
      if (my === seq.current) setError(e);
    }
  }, []);

  useEffect(() => {
    setData(null);
    setError(null);
    refresh();
    let timer = setInterval(() => !document.hidden && refresh(), interval);
    const onVis = () => !document.hidden && refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  // Accept a fresh payload from a mutation and cancel any in-flight poll result.
  const replace = useCallback((d) => {
    seq.current++;
    setData(d);
    setError(null);
  }, []);

  return { data, error, refresh, replace };
}
