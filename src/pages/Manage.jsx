import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Page, PhaseChip, KindChip, Spinner, ErrorBox } from "../components/Layout.jsx";
import GiveawayForm from "../components/GiveawayForm.jsx";
import Modal from "../components/Modal.jsx";
import QR from "../components/QR.jsx";
import { Screen, Edit, Copy, Link as LinkIcon, Check } from "../components/Icons.jsx";
import { api, adminToken } from "../lib/api.js";
import { usePoll } from "../lib/usePoll.js";
import { portalUrl } from "../lib/format.js";
import { Login, useAdminGate } from "./Admin.jsx";
import ManageWheel from "./ManageWheel.jsx";
import ManageRaffle from "./ManageRaffle.jsx";

export function useAdminData(code, interval = 4000) {
  const poll = usePoll(() => api(`/api/admin?code=${code}`, { admin: true }), [code], interval);
  const act = async (action, extra = {}) => {
    const d = await api("/api/admin", { method: "POST", body: { code, action, ...extra }, admin: true });
    if (!d.deleted) poll.replace(d);
    return d;
  };
  return { ...poll, act };
}

function ShareCard({ g }) {
  const url = portalUrl(g.code);
  const [copied, setCopied] = useState(false);
  return (
    <section className="card join-mini">
      <QR value={url} size={96} />
      <div className="stack tight">
        <span className="eyebrow mono">Portal link</span>
        <a className="mono break" href={url} target="_blank" rel="noreferrer">{url.replace(/^https?:\/\//, "")}</a>
        <div className="head-actions">
          <button className="btn ghost sm" onClick={async () => { await navigator.clipboard?.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy link"}</button>
          <a className="btn ghost sm" href={url} target="_blank" rel="noreferrer"><LinkIcon size={14} /> Open</a>
        </div>
      </div>
    </section>
  );
}

function Inner({ code, onSignOut }) {
  const admin = useAdminData(code);
  const { data, error } = admin;
  const [editing, setEditing] = useState(false);
  if (error?.status === 401) { adminToken.clear(); onSignOut(); }
  if (!data) return error ? <ErrorBox error={error} /> : <Spinner />;
  const g = data.giveaway;
  return (
    <>
      <section className="page-head">
        <div>
          <div className="room-meta"><Link to="/admin" className="muted small">← All giveaways</Link></div>
          <div className="room-meta" style={{ marginTop: 10 }}><KindChip kind={g.kind} /><PhaseChip phase={g.phase} /><span className="mono code-tag">{g.code}</span></div>
          <h1>{g.title}</h1>
          {g.prize && <p className="muted">Prize: {g.prize}</p>}
        </div>
        <div className="head-actions">
          <button className="btn ghost sm" onClick={() => setEditing(true)}><Edit size={14} /> Edit</button>
          <Link className="btn primary sm" to={`/admin/g/${g.code}/present`} target="_blank"><Screen size={14} /> Present</Link>
        </div>
      </section>
      {error && <ErrorBox error={error} />}
      {g.kind === "wheel" ? <ManageWheel admin={admin} share={<ShareCard g={g} />} /> : <ManageRaffle admin={admin} share={<ShareCard g={g} />} />}
      {editing && (
        <Modal title="Edit giveaway" onClose={() => setEditing(false)}>
          <GiveawayForm initial={g} submitLabel="Save" onCancel={() => setEditing(false)} onSubmit={async (f) => { await admin.act("update", f); setEditing(false); }} />
        </Modal>
      )}
    </>
  );
}

export default function Manage() {
  const { code } = useParams();
  const { authed, setAuthed, right } = useAdminGate();
  return <Page wide right={right}>{authed ? <Inner code={code.toUpperCase()} onSignOut={() => setAuthed(false)} /> : <Login onDone={() => setAuthed(true)} />}</Page>;
}
