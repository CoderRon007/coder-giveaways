import { Link } from "react-router-dom";
import { useTheme } from "../lib/theme.jsx";
import { Sun, Moon, Monitor, Wheel, Ticket } from "./Icons.jsx";
import { APP_NAME, APP_SHORT } from "../config.js";
import { PHASE_LABEL } from "../lib/format.js";

export function Logo({ className = "" }) {
  return (
    <span className={`logo ${className}`}>
      <img src="/brand/logo-black.svg" alt="Coder" className="logo-on-light" />
      <img src="/brand/logo-white.svg" alt="Coder" className="logo-on-dark" />
    </span>
  );
}

export function ThemeToggle() {
  const order = ["system", "light", "dark"];
  const { pref, setPref } = useTheme();
  const opts = [["light", Sun, "Light"], ["system", Monitor, "System"], ["dark", Moon, "Dark"]];
  const current = opts.find((o) => o[0] === pref) || opts[1];
  const CurrentIcon = current[1];
  return (
    <>
      <div className="theme-toggle full" role="radiogroup" aria-label="Color theme">
        {opts.map(([v, Icon, label]) => (
          <button key={v} role="radio" aria-checked={pref === v} title={label} aria-label={label} className={pref === v ? "on" : ""} onClick={() => setPref(v)}>
            <Icon size={15} />
          </button>
        ))}
      </div>
      <button className="icon-btn theme-cycle" onClick={() => setPref(order[(order.indexOf(pref) + 1) % 3])} title={`Theme: ${current[2]}`} aria-label={`Theme: ${current[2]}. Tap to change`}>
        <CurrentIcon size={16} />
      </button>
    </>
  );
}

export function Header({ right }) {
  return (
    <header className={right ? "topbar has-right" : "topbar"}>
      <Link to="/" className="brand" aria-label={`${APP_NAME} home`}>
        <Logo />
        <span className="brand-divider" />
        <span className="brand-name mono">{APP_SHORT}</span>
      </Link>
      <div className="topbar-right">
        {right}
        <ThemeToggle />
      </div>
    </header>
  );
}

export function Page({ children, right, wide = false }) {
  return (
    <div className="app">
      <div className="glow" aria-hidden="true" />
      <Header right={right} />
      <main className={wide ? "container wide" : "container"}>{children}</main>
      <footer className="footer mono">
        <span>
          {APP_NAME} · Powered by{" "}
          <a href="https://coder.com" target="_blank" rel="noreferrer">Coder</a>
        </span>
        <Link to="/admin">Host</Link>
      </footer>
    </div>
  );
}

export const Cursor = () => <span className="cursor" aria-hidden="true" />;

export function PhaseChip({ phase }) {
  const cls = { open: "live", upcoming: "upcoming", drawn: "won", closed: "closed", archived: "closed" }[phase] || "closed";
  return (
    <span className={`chip chip-${cls}`}>
      {phase === "open" && <span className="dot" />}
      {PHASE_LABEL[phase] || phase}
    </span>
  );
}

export function KindChip({ kind }) {
  return (
    <span className="chip chip-kind">
      {kind === "wheel" ? <Wheel size={12} /> : <Ticket size={12} />}
      {kind === "wheel" ? "Wheel" : "Raffle"}
    </span>
  );
}

export function Spinner({ label = "Loading" }) {
  return <div className="loading mono">{label}<Cursor /></div>;
}

export function ErrorBox({ error, children }) {
  if (!error && !children) return null;
  return <div className="error">{children || error.message}</div>;
}

export function Toggle({ on, onChange, label, hint, disabled }) {
  return (
    <button type="button" className={`toggle ${on ? "on" : ""}`} onClick={() => onChange(!on)} disabled={disabled} aria-pressed={on}>
      <span className="toggle-track"><span className="toggle-thumb" /></span>
      <span className="toggle-text">
        <span>{label}</span>
        {hint && <span className="muted">{hint}</span>}
      </span>
    </button>
  );
}
