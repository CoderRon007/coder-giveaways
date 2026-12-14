import { useEffect, useRef, useState } from "react";

// Returns the spin to animate: only spins that appear after the first load and are < 60s old.
export function useFreshSpin(lastSpin) {
  const seen = useRef(undefined);
  const [spin, setSpin] = useState(null);
  useEffect(() => {
    const id = lastSpin?.id ?? null;
    if (seen.current === undefined) { seen.current = id; return; }
    if (id && id !== seen.current && Date.now() - Date.parse(lastSpin.at) < 60000) setSpin(lastSpin);
    seen.current = id;
  }, [lastSpin?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return spin;
}
