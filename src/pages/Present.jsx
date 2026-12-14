import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Logo, ThemeToggle, Spinner, ErrorBox } from "../components/Layout.jsx";
import Wheel from "../components/Wheel.jsx";
import Confetti from "../components/Confetti.jsx";
import Countdown from "../components/Countdown.jsx";
import QR from "../components/QR.jsx";
import { Expand, Trophy, X } from "../components/Icons.jsx";
import { useFreshSpin } from "../lib/useFreshSpin.js";
import { portalUrl } from "../lib/format.js";
import { adminToken } from "../lib/api.js";
import { Login } from "./Admin.jsx";
import { useAdminData } from "./Manage.jsx";
import { APP_SHORT } from "../config.js";

const mask = (n) => { const p = String(n || "").trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0]; };

function NumberRoll({ target, onDone }) {
  const [shown, setShown] = useState(target.replace(/\d/g, "0"));
  useEffect(() => {
    const t0 = performance.now(); const per = 650; const n = target.length;
    const iv = setInterval(() => {
      const locked = Math.floor((performance.now() - t0 - 900) / per);
      setShown(target.split("").map((c, i) => (i < locked ? c : String(Math.floor(Math.random() * 10)))).join(""));
      if (locked >= n) { clearInterval(iv); setShown(target); onDone(); }
    }, 55);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return <div className="roll mono">{shown.split("").map((c, i) => <span key={i}>{c}</span>)}</div>;
}

function RaffleStage({ data, act, refresh }) {
  const g = data.giveaway;
  const skew = Date.parse(data.server_time) - Date.now();
  const winners = data.draws.filter((d) => !d.voided);
  const prev = useRef(g.drawn_at);
  const [rolling, setRolling] = useState(false);
  const [revealed, setRevealed] = useState(0);
  const [fire, setFire] = useState(0);
  const [err, setErr] = useState(null);
  useEffect(() => {
    if (g.drawn_at && !prev.current) { setRolling(true); setRevealed(0); }
    prev.current = g.drawn_at;
  }, [g.drawn_at]);
  const url = portalUrl(g.code);
  if (g.phase === "drawn" && winners.length) {
    const showAll = !rolling || revealed >= winners.length;
    return (
      <div className="stage-center">
        <Confetti fire={fire} />
        <p className="eyebrow mono">{g.title}{g.prize ? ` · ${g.prize}` : ""}</p>
        <h2 className="stage-label">{winners.length > 1 ? "Winning tickets" : "Winning ticket"}</h2>
        <div className="stage-winners">
          {winners.map((w, i) => (
            <div key={w.id} className="stage-winner">
              {rolling && i === revealed ? <NumberRoll target={w.ticket} onDone={() => { setRevealed(i + 1); setFire(Date.now()); if (i + 1 >= winners.length) setTimeout(() => setRolling(false), 400); }} />
                : (showAll || i < revealed) ? <div className="roll mono done">{w.ticket.split("").map((c, k) => <span key={k}>{c}</span>)}</div> : <div className="roll mono pending">{w.ticket.replace(/\d/g, "?").split("").map((c, k) => <span key={k}>{c}</span>)}</div>}
              {(showAll || i < revealed) && <div className="stage-winner-name">{mask(w.name)}</div>}
            </div>
          ))}
        </div>
      </div>
    );
  }
  const due = Date.parse(g.draw_at) <= Date.now() + skew;
  return (
    <div className="stage-split">
      <div className="stage-now">
        <p className="eyebrow mono">Raffle{g.prize ? ` · ${g.prize}` : ""}</p>
        <h1 className="stage-hero-name">{g.title}</h1>
        {!due ? <Countdown to={g.draw_at} skew={skew} label="Winner announced in" onZero={refresh} big /> : <p className="drawing mono">Drawing…</p>}
        <p className="stage-count mono">{data.entries.length} ticket{data.entries.length === 1 ? "" : "s"} in the draw</p>
        <ErrorBox error={err} />
        <div className="stage-controls-row">
          <button className="btn primary" disabled={!data.entries.length} onClick={async () => { if (!confirm("Draw the winner now?")) return; try { await act("draw"); } catch (x) { setErr(x); } }}><Trophy size={16} /> Draw winner</button>
        </div>
      </div>
      {g.phase === "open" && (
        <div className="stage-join big">
          <QR value={url} size={260} />
          <span className="eyebrow mono">Get your ticket</span>
          <span className="stage-join-url mono">{url.replace(/^https?:\/\//, "")}</span>
        </div>
      )}
    </div>
  );
}

function WheelStage({ data, act }) {
  const g = data.giveaway;
  const won = useMemo(() => new Set(data.draws.filter((d) => !d.voided).map((d) => d.entry_id)), [data.draws]);
  const names = useMemo(() => data.entries.filter((e) => !(g.remove_winners && won.has(e.id))).map((e) => ({ id: e.id, name: e.name })), [data.entries, won, g.remove_winners]);
  const spin = useFreshSpin(data.last_spin);
  const [winner, setWinner] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const doSpin = async () => { if (busy || !names.length) return; setWinner(null); setErr(null); setBusy(true); try { await act("spin"); } catch (x) { setErr(x); setBusy(false); } };
  useEffect(() => {
    const k = (e) => { if (e.code === "Space" && e.target === document.body) { e.preventDefault(); winner ? setWinner(null) : doSpin(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });
  const url = portalUrl(g.code);
  return (
    <div className="stage-split wheel-split">
      <Confetti fire={winner?.key} />
      <div className="stage-wheel">
        <Wheel names={names} spin={spin} sound hold={Boolean(winner)} onHubClick={doSpin} hubDisabled={busy || !names.length} onDone={(x, s) => { setBusy(false); setWinner({ name: x.name, key: s.id }); }} />
      </div>
      <div className="stage-side">
        <p className="eyebrow mono">Spin the wheel{g.prize ? ` · ${g.prize}` : ""}</p>
        <h1 className="stage-title">{g.title}</h1>
        {winner ? (
          <div className="stage-spin-winner"><Trophy size={40} /><span className="eyebrow mono">Winner</span><h2>{winner.name}</h2><button className="btn ghost sm" onClick={() => setWinner(null)}><X size={14} /> Next spin</button></div>
        ) : (
          <button className="btn primary xl center" onClick={doSpin} disabled={busy || !names.length}>{busy ? "Spinning…" : "Spin"}</button>
        )}
        <ErrorBox error={err} />
        <p className="muted mono small">{names.length} on the wheel · press Space to spin</p>
        {g.self_entry && g.phase === "open" && <div className="stage-join"><QR value={url} size={140} /><div><span className="eyebrow mono">Add your name</span><div className="stage-join-url mono">{url.replace(/^https?:\/\//, "")}</div></div></div>}
      </div>
    </div>
  );
}

function Inner({ code, onSignOut }) {
  const admin = useAdminData(code, 2500);
  const { data, error } = admin;
  if (error?.status === 401) { adminToken.clear(); onSignOut(); }
  if (!data) return error ? <ErrorBox error={error} /> : <Spinner />;
  return data.giveaway.kind === "wheel" ? <WheelStage data={data} act={admin.act} /> : <RaffleStage data={data} act={admin.act} refresh={admin.refresh} />;
}

export default function Present() {
  const { code } = useParams();
  const [authed, setAuthed] = useState(Boolean(adminToken.get()));
  return (
    <div className="stage">
      <div className="glow strong" aria-hidden="true" />
      <div className="stage-top">
        <Link to={`/admin/g/${code}`} className="brand"><Logo /><span className="brand-divider" /><span className="brand-name mono">{APP_SHORT}</span></Link>
        <div className="stage-controls">
          <button className="icon-btn" title="Full screen" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}><Expand size={16} /></button>
          <ThemeToggle />
        </div>
      </div>
      <div className="stage-body">{authed ? <Inner code={code.toUpperCase()} onSignOut={() => setAuthed(false)} /> : <Login onDone={() => setAuthed(true)} />}</div>
    </div>
  );
}
