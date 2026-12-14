import { useEffect, useState } from "react";

function parts(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

// Live countdown. skew = serverTime - clientTime, so every device counts to the same moment.
export default function Countdown({ to, label, skew = 0, onZero, big = false }) {
  const [now, setNow] = useState(() => Date.now() + skew);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() + skew), 1000);
    return () => clearInterval(t);
  }, [skew]);
  const left = Date.parse(to) - now;
  useEffect(() => {
    if (left <= 0 && onZero) onZero();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left <= 0]);
  const p = parts(left);
  const cells = p.d > 0 ? [[p.d, "days"], [p.h, "hrs"], [p.m, "min"], [p.s, "sec"]] : [[p.h, "hrs"], [p.m, "min"], [p.s, "sec"]];
  return (
    <div className={`countdown ${big ? "big" : ""}`}>
      {label && <span className="eyebrow mono">{label}</span>}
      <div className="countdown-cells">
        {cells.map(([v, l]) => (
          <div key={l} className="countdown-cell">
            <span className="countdown-num mono">{String(v).padStart(2, "0")}</span>
            <span className="countdown-label mono">{l}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
