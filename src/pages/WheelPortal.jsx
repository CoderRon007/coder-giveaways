import { useMemo, useState } from "react";
import Wheel from "../components/Wheel.jsx";
import Confetti from "../components/Confetti.jsx";
import { ErrorBox } from "../components/Layout.jsx";
import { Trophy, Check } from "../components/Icons.jsx";
import { api } from "../lib/api.js";
import { useFreshSpin } from "../lib/useFreshSpin.js";

function JoinWheel({ g, onJoined }) {
  const [f, setF] = useState({ name: "", email: "", discord: "" });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="card form" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setErr(null);
      try { await api("/api/enter", { method: "POST", body: { code: g.code, ...f } }); onJoined(); } catch (x) { setErr(x); } finally { setBusy(false); }
    }}>
      <h2>Add your name to the wheel</h2>
      <label><span>Name</span><input value={f.name} onChange={set("name")} required maxLength={80} /></label>
      <div className="form-row">
        <label><span>Email <em>(optional)</em></span><input type="email" value={f.email} onChange={set("email")} maxLength={160} /></label>
        <label><span>Discord username <em>(optional)</em></span><input value={f.discord} onChange={set("discord")} maxLength={40} placeholder="@username" /></label>
      </div>
      <ErrorBox error={err} />
      <button className="btn primary" disabled={busy}>{busy ? "Adding…" : "Put me on the wheel"}</button>
    </form>
  );
}

export default function WheelPortal({ data, refresh }) {
  const g = data.giveaway;
  const names = useMemo(() => data.entries.filter((e) => !(g.remove_winners && e.won)), [data.entries, g.remove_winners]);
  const spin = useFreshSpin(data.last_spin);
  const [winner, setWinner] = useState(null);
  const onMe = data.mine.length > 0;
  return (
    <>
      <Confetti fire={winner?.at} />
      <section className="wheel-stage">
        <Wheel names={names} spin={spin} hold={Boolean(winner)} hubLabel="" onDone={(w, s) => { setWinner({ name: w.name, at: s.id }); setTimeout(() => setWinner(null), 9000); }} />
        {winner && <div className="wheel-winner" role="status"><Trophy size={26} /><span className="eyebrow mono">Winner</span><h2>{winner.name}</h2></div>}
      </section>
      <p className="muted center small">{names.length} name{names.length === 1 ? "" : "s"} on the wheel. The host spins it live; this page updates on its own.</p>
      {g.self_entry && g.phase === "open" && (onMe ? <div className="empty"><Check size={16} /> You're on the wheel as {data.mine.map((m) => m.name).join(", ")}. Good luck!</div> : <JoinWheel g={g} onJoined={refresh} />)}
      {data.spins.length > 0 && (
        <section className="card">
          <h3>Winners</h3>
          <ol className="winners-list">{[...data.spins].reverse().map((s) => <li key={s.id}><Trophy size={14} /> {s.name}</li>)}</ol>
        </section>
      )}
      {names.length > 0 && (
        <section className="card">
          <h3>On the wheel</h3>
          <div className="name-chips">{names.map((n) => <span key={n.id} className="name-chip">{n.name}</span>)}</div>
        </section>
      )}
    </>
  );
}
