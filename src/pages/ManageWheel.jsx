import { useMemo, useState } from "react";
import Wheel from "../components/Wheel.jsx";
import Confetti from "../components/Confetti.jsx";
import Modal from "../components/Modal.jsx";
import { ErrorBox, Toggle } from "../components/Layout.jsx";
import { Trash, Trophy, Plus, Undo, Download } from "../components/Icons.jsx";
import { useFreshSpin } from "../lib/useFreshSpin.js";
import { downloadFile, toCsv, fmtDate } from "../lib/format.js";

export function AddNameForm({ act }) {
  const blank = { name: "", email: "", discord: "" };
  const [f, setF] = useState(blank);
  const [err, setErr] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="form" onSubmit={async (e) => { e.preventDefault(); setErr(null); try { await act("add_entry", f); setF(blank); e.target.querySelector("input").focus(); } catch (x) { setErr(x); } }}>
      <label><span>Name</span><input value={f.name} onChange={set("name")} required maxLength={80} /></label>
      <div className="form-row">
        <label><span>Email <em>(optional)</em></span><input type="email" value={f.email} onChange={set("email")} maxLength={160} /></label>
        <label><span>Discord <em>(optional)</em></span><input value={f.discord} onChange={set("discord")} maxLength={40} placeholder="@username" /></label>
      </div>
      <ErrorBox error={err} />
      <button className="btn primary sm"><Plus size={14} /> Add to wheel</button>
    </form>
  );
}

export function BulkModal({ act, onClose }) {
  const [text, setText] = useState("");
  const [res, setRes] = useState(null);
  const [err, setErr] = useState(null);
  return (
    <Modal title="Paste a list" onClose={onClose}>
      <p className="muted small">One person per line: <span className="mono">Name, email, discord</span>. Email and Discord are optional. Works with a column pasted from Sheets too.</p>
      <div className="form"><textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Ada Lovelace, ada@example.com, ada_dev\nLinus T, , linus"} /></div>
      {res && <div className="note">Added {res.added}.{res.skipped.length ? ` Skipped ${res.skipped.length}: ${res.skipped.slice(0, 5).join("; ")}` : ""}</div>}
      <ErrorBox error={err} />
      <div className="form-actions">
        <button className="btn ghost" onClick={onClose}>Done</button>
        <button className="btn primary" onClick={async () => { setErr(null); try { const d = await act("bulk_add", { text }); setRes(d); setText(""); } catch (x) { setErr(x); } }} disabled={!text.trim()}>Add names</button>
      </div>
    </Modal>
  );
}

export default function ManageWheel({ admin, share }) {
  const { data, act } = admin;
  const g = data.giveaway;
  const winners = useMemo(() => new Set(data.draws.filter((d) => !d.voided).map((d) => d.entry_id)), [data.draws]);
  const names = useMemo(() => data.entries.filter((e) => !(g.remove_winners && winners.has(e.id))).map((e) => ({ id: e.id, name: e.name })), [data.entries, winners, g.remove_winners]);
  const spin = useFreshSpin(data.last_spin);
  const [winner, setWinner] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [bulk, setBulk] = useState(false);
  const [sound, setSound] = useState(true);
  const doSpin = async () => { setErr(null); setWinner(null); setBusy(true); try { await act("spin"); } catch (x) { setErr(x); setBusy(false); } };
  const byId = Object.fromEntries(data.entries.map((e) => [e.id, e]));
  const w = winner && byId[winner.id];
  return (
    <div className="host-grid">
      <div className="stack">
        <Confetti fire={winner?.key} />
        <section className="card wheel-card">
          <div className="wheel-stage">
            <Wheel names={names} spin={spin} sound={sound} hold={Boolean(winner)} onHubClick={doSpin} hubDisabled={busy || !names.length}
              onDone={(x, s) => { setBusy(false); setWinner({ id: x.id, name: x.name, key: s.id }); }} />
            {winner && (
              <div className="wheel-winner" role="status">
                <Trophy size={26} />
                <span className="eyebrow mono">Winner</span>
                <h2>{winner.name}</h2>
                {w && (w.email || w.discord) && <p className="muted small">{[w.email, w.discord && `@${w.discord}`].filter(Boolean).join(" · ")}</p>}
                <button className="btn ghost sm" onClick={() => setWinner(null)}>{g.remove_winners ? "Take off wheel & continue" : "Continue"}</button>
              </div>
            )}
          </div>
          <ErrorBox error={err} />
          <div className="run-actions center">
            <button className="btn primary" onClick={doSpin} disabled={busy || !names.length}>{busy ? "Spinning…" : "Spin the wheel"}</button>
            <label className="check small"><input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} /> Sound</label>
          </div>
        </section>
        {data.draws.length > 0 && (
          <section className="card">
            <div className="card-head"><h3>Winners ({winners.size})</h3><button className="btn ghost sm" onClick={() => confirm("Clear all winners and put everyone back on the wheel?") && act("reset_spins")}><Undo size={14} /> Reset</button></div>
            <ol className="winners-list">{[...data.draws].reverse().map((d) => { const e = byId[d.entry_id]; return <li key={d.id}><Trophy size={14} /> <strong>{d.name}</strong> <span className="muted small">{[e?.email, e?.discord && `@${e.discord}`].filter(Boolean).join(" · ")} · {fmtDate(d.created_at)}</span></li>; })}</ol>
          </section>
        )}
      </div>
      <div className="stack">
        {share}
        <section className="card">
          <div className="card-head"><h3>Add a name</h3><button className="btn ghost sm" onClick={() => setBulk(true)}>Paste a list</button></div>
          <AddNameForm act={act} />
        </section>
        <section className="card">
          <div className="card-head">
            <h3>On the wheel ({names.length}{data.entries.length !== names.length ? ` of ${data.entries.length}` : ""})</h3>
            <button className="icon-btn" title="Download CSV" onClick={() => downloadFile(`${g.code}-wheel.csv`, toCsv(data.entries, [["Name", "name"], ["Email", "email"], ["Discord", "discord"], ["Won", (e) => (winners.has(e.id) ? "yes" : "")], ["Added", "created_at"]]), "text/csv")}><Download size={15} /></button>
          </div>
          {!data.entries.length && <div className="empty small">No names yet.</div>}
          <ul className="entry-list">
            {data.entries.map((e) => (
              <li key={e.id} className={winners.has(e.id) ? "won" : ""}>
                <div className="entry-main"><strong>{e.name}</strong>{winners.has(e.id) && <span className="chip chip-won">Won</span>}<span className="muted small">{[e.email, e.discord && `@${e.discord}`].filter(Boolean).join(" · ")}</span></div>
                <button className="icon-btn danger" title="Remove" onClick={() => act("delete_entry", { id: e.id })}><Trash size={14} /></button>
              </li>
            ))}
          </ul>
          {data.entries.length > 0 && <button className="btn ghost sm danger" onClick={() => confirm("Remove every name from this wheel?") && act("clear_entries")}>Clear wheel</button>}
        </section>
        <section className="card">
          <h3>Settings</h3>
          <div className="toggles">
            <Toggle on={g.remove_winners} onChange={(v) => act("update", { remove_winners: v })} label="Take winners off the wheel" />
            <Toggle on={g.self_entry} onChange={(v) => act("update", { self_entry: v })} label="Let people add themselves from the portal" />
          </div>
        </section>
      </div>
      {bulk && <BulkModal act={act} onClose={() => setBulk(false)} />}
    </div>
  );
}
