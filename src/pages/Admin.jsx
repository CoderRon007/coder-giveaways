import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Page, PhaseChip, KindChip, Spinner, ErrorBox, Cursor } from "../components/Layout.jsx";
import GiveawayForm from "../components/GiveawayForm.jsx";
import { Plus, Screen, Arrow, Wheel, Ticket, Link as LinkIcon } from "../components/Icons.jsx";
import { api, adminToken } from "../lib/api.js";
import { usePoll } from "../lib/usePoll.js";
import { fmtDateTz } from "../lib/format.js";

export function Login({ onDone }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  return (
    <section className="hero small">
      <p className="eyebrow mono">Host</p>
      <h1>Host login<Cursor /></h1>
      <form className="form narrow" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setErr(null);
        try { const { token } = await api("/api/login", { method: "POST", body: { password: pw } }); adminToken.set(token); onDone(); } catch (x) { setErr(x); } finally { setBusy(false); }
      }}>
        <label><span>Admin password</span><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required autoFocus /></label>
        <ErrorBox error={err} />
        <button className="btn primary" disabled={busy}>{busy ? "Checking…" : "Sign in"}</button>
      </form>
    </section>
  );
}

export function useAdminGate() {
  const [authed, setAuthed] = useState(Boolean(adminToken.get()));
  const signOut = () => { adminToken.clear(); setAuthed(false); };
  const right = authed && <button className="btn ghost sm" onClick={signOut}>Sign out</button>;
  return { authed, setAuthed, signOut, right };
}

function Dashboard({ onSignOut }) {
  const nav = useNavigate();
  const { data, error, refresh } = usePoll(() => api("/api/giveaways?all=1", { admin: true }), [], 10000);
  const [kind, setKind] = useState(null);
  if (error?.status === 401) { adminToken.clear(); onSignOut(); }
  const list = data?.giveaways || [];
  return (
    <>
      <section className="page-head">
        <div><p className="eyebrow mono">Host dashboard</p><h1>Your giveaways</h1></div>
        {!kind && <button className="btn primary" onClick={() => setKind("pick")}><Plus size={16} /> New giveaway</button>}
      </section>
      {kind === "pick" && (
        <div className="kind-pick">
          <button className="kind-card" onClick={() => setKind("wheel")}><Wheel size={28} /><h3>Spin the wheel</h3><p className="muted small">Add names (name, email, Discord), spin live, and it picks a winner for you.</p></button>
          <button className="kind-card" onClick={() => setKind("raffle")}><Ticket size={28} /><h3>Raffle</h3><p className="muted small">Multi-day raffle with its own portal, ticket numbers, scheduled email + SMS reminders, and an announced draw time.</p></button>
          <button className="btn ghost sm" onClick={() => setKind(null)}>Cancel</button>
        </div>
      )}
      {(kind === "wheel" || kind === "raffle") && (
        <div className="card">
          <h3>New {kind === "wheel" ? "wheel" : "raffle"}</h3>
          <GiveawayForm kind={kind} onCancel={() => setKind(null)} onSubmit={async (f) => { const { giveaway } = await api("/api/giveaways", { method: "POST", body: f, admin: true }); nav(`/admin/g/${giveaway.code}`); }} />
        </div>
      )}
      {!data && !error && <Spinner />}
      {error && error.status !== 401 && <ErrorBox error={error} />}
      {data && !list.length && !kind && <div className="empty">No giveaways yet. Create your first one.</div>}
      <ul className="admin-list">
        {list.map((g) => (
          <li key={g.code} className="card admin-row">
            <div className="admin-row-main">
              <div className="room-meta"><KindChip kind={g.kind} /><PhaseChip phase={g.phase} /><span className="mono code-tag">{g.code}</span></div>
              <h3>{g.title}</h3>
              <p className="muted small">{g.entry_count} {g.kind === "raffle" ? "tickets" : "names"}{g.kind === "raffle" ? ` · draw ${fmtDateTz(g.draw_at)}` : ""}</p>
            </div>
            <div className="admin-row-actions">
              <Link className="btn primary sm" to={`/admin/g/${g.code}`}>Manage <Arrow size={14} /></Link>
              <Link className="btn ghost sm" to={`/g/${g.code}`} target="_blank"><LinkIcon size={14} /> Portal</Link>
              <Link className="btn ghost sm" to={`/admin/g/${g.code}/present`} target="_blank"><Screen size={14} /> Present</Link>
              <button className="btn ghost sm danger" onClick={async () => {
                if (!confirm(`Delete "${g.title}" and all its entries? This can't be undone.`)) return;
                await api("/api/admin", { method: "POST", body: { code: g.code, action: "delete" }, admin: true }); refresh();
              }}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function Admin() {
  const { authed, setAuthed, right } = useAdminGate();
  return <Page right={right}>{authed ? <Dashboard onSignOut={() => setAuthed(false)} /> : <Login onDone={() => setAuthed(true)} />}</Page>;
}
