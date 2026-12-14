import { useMemo, useState } from "react";
import Modal from "../components/Modal.jsx";
import Countdown from "../components/Countdown.jsx";
import { ErrorBox } from "../components/Layout.jsx";
import { Trash, Trophy, Plus, Undo, Download, Shuffle, Send, Bell, Mail, Phone, Edit, Pause, Play } from "../components/Icons.jsx";
import { downloadFile, toCsv, fmtDate, fmtDateTz, relTime, toLocalInput, fromLocalInput } from "../lib/format.js";

function AddTicketModal({ act, g, onClose }) {
  const [f, setF] = useState({ name: "", email: "", phone: "", discord: "", ticket_number: "", email_opt_in: true, sms_opt_in: false });
  const [err, setErr] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  return (
    <Modal title="Add a ticket" onClose={onClose}>
      <form className="form" onSubmit={async (e) => { e.preventDefault(); setErr(null); try { await act("add_entry", f); onClose(); } catch (x) { setErr(x); } }}>
        <label><span>Name</span><input value={f.name} onChange={set("name")} required /></label>
        <div className="form-row">
          <label><span>Email</span><input type="email" value={f.email} onChange={set("email")} /></label>
          <label><span>Mobile</span><input type="tel" value={f.phone} onChange={set("phone")} /></label>
        </div>
        <div className="form-row">
          <label><span>Discord</span><input value={f.discord} onChange={set("discord")} /></label>
          <label><span>Ticket # <em>(blank = random)</em></span><input type="number" min={g.number_min} max={g.number_max} value={f.ticket_number} onChange={set("ticket_number")} /></label>
        </div>
        <label className="check"><input type="checkbox" checked={f.email_opt_in} onChange={set("email_opt_in")} /> Email reminders</label>
        <label className="check"><input type="checkbox" checked={f.sms_opt_in} onChange={set("sms_opt_in")} /> Text reminders (only if they agreed to texts)</label>
        <ErrorBox error={err} />
        <div className="form-actions"><button type="button" className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary">Add ticket</button></div>
      </form>
    </Modal>
  );
}

const TOKENS = ["first_name", "name", "ticket", "title", "prize", "draw_time", "close_time", "link", "ticket_link", "winner_name", "winner_ticket"];

function ReminderForm({ initial, g, onSubmit, onCancel }) {
  const r = initial || {};
  const defaultAt = g.draw_at ? new Date(Math.max(Date.now() + 3600e3, Date.parse(g.draw_at) - 3 * 3600e3)).toISOString() : new Date(Date.now() + 3600e3).toISOString();
  const [f, setF] = useState({ send_at: toLocalInput(r.send_at || defaultAt), email: (r.channels || "email,sms").includes("email"), sms: (r.channels || "email,sms").includes("sms"), audience: r.audience || "all", subject: r.subject || "Reminder: {title}", body: r.body || "Hi {first_name}, the {title} winner is announced {draw_time}. Your ticket is #{ticket}. {link}" });
  const [err, setErr] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  return (
    <form className="form reminder-form" onSubmit={async (e) => {
      e.preventDefault(); setErr(null);
      try { await onSubmit({ send_at: fromLocalInput(f.send_at), channels: [f.email && "email", f.sms && "sms"].filter(Boolean).join(","), audience: f.audience, subject: f.subject, body: f.body }); } catch (x) { setErr(x); }
    }}>
      <div className="form-row">
        <label><span>Send at <em>(your time)</em></span><input type="datetime-local" value={f.send_at} onChange={set("send_at")} required /></label>
        <label><span>Send to</span><select value={f.audience} onChange={set("audience")}><option value="all">Everyone with a ticket</option><option value="non_winners">Everyone except winners</option><option value="winners">Winners only</option></select></label>
      </div>
      <div className="checks inline">
        <label className="check"><input type="checkbox" checked={f.email} onChange={set("email")} /> <Mail size={14} /> Email</label>
        <label className="check"><input type="checkbox" checked={f.sms} onChange={set("sms")} /> <Phone size={14} /> SMS</label>
      </div>
      {f.email && <label><span>Email subject</span><input value={f.subject} onChange={set("subject")} maxLength={160} /></label>}
      <label><span>Message</span><textarea rows={4} value={f.body} onChange={set("body")} maxLength={1200} required /></label>
      <div className="token-row"><span className="muted small">Insert:</span>{TOKENS.map((t) => <button type="button" key={t} className="token" onClick={() => setF({ ...f, body: `${f.body}{${t}}` })}>{`{${t}}`}</button>)}</div>
      {f.sms && <p className="fine">{f.body.length} characters. Texts over 160 characters send as multiple segments (links and names make it longer).</p>}
      <ErrorBox error={err} />
      <div className="form-actions">{onCancel && <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>}<button className="btn primary">Save reminder</button></div>
    </form>
  );
}

function TestSend({ act }) {
  const [f, setF] = useState({ channel: "email", to: "" });
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState(null);
  return (
    <form className="form test-send" onSubmit={async (e) => { e.preventDefault(); setErr(null); setMsg(null); try { const d = await act("test_message", f); setMsg(d.status === "logged" ? "Logged to the Outbox (provider not connected yet)." : "Sent. Check your phone or inbox."); } catch (x) { setErr(x); } }}>
      <div className="form-row">
        <label><span>Channel</span><select value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value })}><option value="email">Email</option><option value="sms">SMS</option></select></label>
        <label><span>Send to</span><input value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} placeholder={f.channel === "sms" ? "+1 555 123 4567" : "you@coder.com"} required /></label>
      </div>
      {msg && <div className="note">{msg}</div>}
      <ErrorBox error={err} />
      <button className="btn ghost sm"><Send size={14} /> Send test confirmation</button>
    </form>
  );
}

const R_LABEL = { scheduled: "Scheduled", sending: "Sending", sent: "Sent", failed: "Failed", canceled: "Paused", skipped: "Time passed" };
const KIND_LABEL = { custom: "Custom", winner: "You won (to winners)", announce: "Winner alert", day_before: "1 day before", hour_before: "1 hour before", closing_soon: "Entries closing", live_now: "Draw starting" };

function Reminders({ data, act }) {
  const g = data.giveaway;
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [err, setErr] = useState(null);
  const run = async (action, extra) => { setErr(null); try { await act(action, extra); } catch (x) { setErr(x); } };
  const p = data.providers;
  return (
    <div className="stack">
      <div className={`provider ${p.email && p.sms ? "ok" : "warn"}`}>
        <span><Mail size={14} /> Email: {p.email || "not connected (messages are logged to the Outbox only)"}</span>
        <span><Phone size={14} /> SMS: {p.sms || "not connected (messages are logged to the Outbox only)"}</span>
      </div>
      <div className="card-head">
        <div className="head-actions">
          {Object.entries(data.presets).map(([k, label]) => <button key={k} className="btn ghost sm" onClick={() => run("add_preset", { preset: k })}><Plus size={13} /> {label}</button>)}
        </div>
        {!adding && <button className="btn primary sm" onClick={() => setAdding(true)}><Bell size={14} /> New reminder</button>}
      </div>
      {adding && <section className="card"><h3>New reminder</h3><ReminderForm g={g} onCancel={() => setAdding(false)} onSubmit={async (f) => { await act("add_reminder", f); setAdding(false); }} /></section>}
      <ErrorBox error={err} />
      {!data.reminders.length && <div className="empty small">No reminders yet. Add one above.</div>}
      <ul className="reminder-list">
        {data.reminders.map((r) => (
          <li key={r.id} className={`card reminder r-${r.status}`}>
            {editing === r.id ? (
              <ReminderForm initial={r} g={g} onCancel={() => setEditing(null)} onSubmit={async (f) => { await act("update_reminder", { id: r.id, ...f }); setEditing(null); }} />
            ) : (
              <>
                <div className="reminder-top">
                  <div className="room-meta">
                    <span className={`chip chip-r-${r.status}`}>{R_LABEL[r.status] || r.status}</span>
                    <span className="chip">{KIND_LABEL[r.kind] || r.kind}</span>
                    {r.channels.split(",").map((c) => <span key={c} className="chip">{c === "sms" ? "SMS" : "Email"}</span>)}
                  </div>
                  <span className="mono small">{fmtDateTz(r.status === "sent" ? r.sent_at : r.send_at)} <span className="muted">({relTime(r.status === "sent" ? r.sent_at : r.send_at)})</span></span>
                </div>
                {r.subject && r.channels.includes("email") && <strong className="small">{r.subject}</strong>}
                <p className="reminder-body muted">{r.body}</p>
                {(r.status === "sent" || r.status === "failed") && <p className="small mono">{r.sent_count} sent{r.failed_count ? ` · ${r.failed_count} failed` : ""}{r.error ? ` · ${r.error}` : ""}</p>}
                {["scheduled", "canceled", "skipped"].includes(r.status) && (
                  <div className="head-actions">
                    <button className="btn ghost sm" onClick={() => confirm("Send this reminder to everyone now?") && run("send_now", { id: r.id })}><Send size={13} /> Send now</button>
                    <button className="btn ghost sm" onClick={() => setEditing(r.id)}><Edit size={13} /> Edit</button>
                    {r.status === "scheduled" ? <button className="btn ghost sm" onClick={() => run("cancel_reminder", { id: r.id })}><Pause size={13} /> Pause</button> : <button className="btn ghost sm" onClick={() => run("resume_reminder", { id: r.id })}><Play size={13} /> Resume</button>}
                    <button className="btn ghost sm danger" onClick={() => run("delete_reminder", { id: r.id })}><Trash size={13} /> Delete</button>
                  </div>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
      <section className="card"><h3>Send yourself a test</h3><TestSend act={act} /></section>
    </div>
  );
}

function Outbox({ data }) {
  if (!data.messages.length) return <div className="empty small">Nothing sent yet. Confirmations, reminders and winner alerts show up here.</div>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th>When</th><th>Type</th><th>Channel</th><th>To</th><th>Status</th><th>Message</th></tr></thead>
        <tbody>{data.messages.map((m) => (
          <tr key={m.id}><td className="nowrap">{fmtDate(m.created_at)}</td><td>{m.kind}</td><td>{m.channel === "sms" ? "SMS" : "Email"}</td><td className="mono small">{m.recipient}</td><td><span className={`chip chip-m-${m.status}`}>{m.status}</span>{m.error && <div className="small muted">{m.error}</div>}</td><td className="msg-cell">{m.subject && <strong>{m.subject}<br /></strong>}<span className="muted">{m.body}</span></td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function Tickets({ data, act }) {
  const g = data.giveaway;
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const winners = new Set(data.draws.filter((d) => !d.voided).map((d) => d.entry_id));
  const rows = data.entries.filter((e) => !q || [e.name, e.email, e.discord, e.phone, e.ticket].join(" ").toLowerCase().includes(q.toLowerCase()));
  const csv = () => downloadFile(`${g.code}-tickets.csv`, toCsv(data.entries, [["Ticket", "ticket"], ["Name", "name"], ["Email", "email"], ["Mobile", "phone"], ["Discord", "discord"], ["Email reminders", (e) => (e.email_opt_in ? "yes" : "no")], ["SMS reminders", (e) => (e.sms_opt_in ? "yes" : "no")], ["Won", (e) => (winners.has(e.id) ? "yes" : "")], ["Source", "source"], ["Created", "created_at"]]), "text/csv");
  return (
    <div className="stack">
      <div className="card-head">
        <input className="search" placeholder="Search name, email, ticket…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="head-actions"><button className="btn ghost sm" onClick={csv}><Download size={14} /> CSV</button><button className="btn primary sm" onClick={() => setAdding(true)}><Plus size={14} /> Add ticket</button></div>
      </div>
      {!data.entries.length ? <div className="empty small">No tickets yet. Share the portal link.</div> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>#</th><th>Name</th><th>Email</th><th>Mobile</th><th>Discord</th><th>Reminders</th><th>Created</th><th /></tr></thead>
            <tbody>{rows.map((e) => (
              <tr key={e.id} className={winners.has(e.id) ? "won" : ""}>
                <td className="mono">{e.ticket}{winners.has(e.id) && <Trophy size={13} />}</td><td>{e.name}</td><td className="small">{e.email}</td><td className="small mono">{e.phone}</td><td className="small">{e.discord && `@${e.discord}`}</td>
                <td className="small">{[e.email_opt_in && "Email", e.sms_opt_in && "SMS"].filter(Boolean).join(" + ") || "Off"}</td><td className="small nowrap">{fmtDate(e.created_at)}</td>
                <td><button className="icon-btn danger" title="Delete ticket" onClick={() => confirm(`Delete ticket #${e.ticket} (${e.name})?`) && act("delete_entry", { id: e.id })}><Trash size={14} /></button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {adding && <AddTicketModal act={act} g={g} onClose={() => setAdding(false)} />}
    </div>
  );
}

export default function ManageRaffle({ admin, share }) {
  const { data, act, refresh } = admin;
  const g = data.giveaway;
  const [tab, setTab] = useState("tickets");
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const skew = Date.parse(data.server_time) - Date.now();
  const run = async (action, extra, ask) => { if (ask && !confirm(ask)) return; setErr(null); setBusy(true); try { await act(action, extra); } catch (x) { setErr(x); } finally { setBusy(false); } };
  const stats = useMemo(() => ({ tickets: data.entries.length, email: data.entries.filter((e) => e.email && e.email_opt_in).length, sms: data.entries.filter((e) => e.phone && e.sms_opt_in).length }), [data.entries]);
  const byId = Object.fromEntries(data.entries.map((e) => [e.id, e]));
  const winners = data.draws.filter((d) => !d.voided);
  const scheduled = data.reminders.filter((r) => r.status === "scheduled").length;
  return (
    <div className="stack">
      <div className="host-grid">
        <div className="stack">
          <div className="kpis">
            <div className="kpi"><span className="kpi-num mono">{stats.tickets}</span><span className="kpi-label">Tickets</span></div>
            <div className="kpi"><span className="kpi-num mono">{stats.email}</span><span className="kpi-label">Email reminders</span></div>
            <div className="kpi"><span className="kpi-num mono">{stats.sms}</span><span className="kpi-label">SMS reminders</span></div>
            <div className="kpi"><span className="kpi-num mono">{scheduled}</span><span className="kpi-label">Reminders queued</span></div>
          </div>
          {g.phase === "drawn" ? (
            <section className="card run-card">
              <div className="card-head"><h3><Trophy size={16} /> Winner{winners.length > 1 ? "s" : ""}</h3><button className="btn ghost sm" disabled={busy} onClick={() => run("reset_draw", {}, "Undo the draw? Winners are cleared and auto-draw is turned off. Messages already sent can't be unsent.")}><Undo size={14} /> Undo draw</button></div>
              <ul className="winners-list big">
                {winners.map((d) => { const e = byId[d.entry_id]; return (
                  <li key={d.id}>
                    <span className="mono ticket-pill">#{d.ticket}</span>
                    <div className="entry-main"><strong>{d.name}</strong><span className="muted small">{[e?.email, e?.phone, e?.discord && `@${e.discord}`].filter(Boolean).join(" · ")}</span></div>
                    <button className="btn ghost sm" disabled={busy} onClick={() => run("redraw", { id: d.id }, `Draw a replacement for ${d.name}? Use this if a winner doesn't respond.`)}><Shuffle size={13} /> Redraw</button>
                  </li>
                ); })}
              </ul>
              <p className="muted small">Drawn {fmtDateTz(g.drawn_at)}</p>
            </section>
          ) : (
            <section className="card run-card">
              {Date.parse(g.draw_at) > Date.now() + skew ? <Countdown to={g.draw_at} skew={skew} label={g.auto_draw ? "Auto-draw in" : "Winner announced in"} onZero={refresh} /> : <p className="drawing mono">{g.auto_draw ? "Drawing now…" : "Draw time reached: draw the winner when you're ready."}</p>}
              <dl className="times">
                <dt>Entries open</dt><dd>{g.opens_at ? fmtDateTz(g.opens_at) : "Now"}</dd>
                <dt>Entries close</dt><dd>{fmtDateTz(g.closes_at || g.draw_at)}</dd>
                <dt>Winner announced</dt><dd>{fmtDateTz(g.draw_at)} {g.auto_draw ? "(automatic)" : "(you draw it)"}</dd>
                <dt>Ticket numbers</dt><dd className="mono">{g.number_min} to {g.number_max}{g.allow_custom_number ? " · people can choose" : " · random"}</dd>
              </dl>
              <div className="run-actions">
                <button className="btn primary" disabled={busy || !data.entries.length} onClick={() => run("draw", {}, `Draw ${g.winners_count > 1 ? `${g.winners_count} winners` : "the winner"} now? Winners get a 'you won' message${g.announce_winners ? " and everyone else gets the winner alert" : ""}.`)}><Trophy size={15} /> Draw winner now</button>
                {g.phase === "open" && <button className="btn ghost" disabled={busy} onClick={() => run("close_now", {}, "Close entries now?")}>Close entries</button>}
                {g.phase === "closed" && <button className="btn ghost" disabled={busy} onClick={() => run("reopen")}>Reopen entries</button>}
              </div>
            </section>
          )}
          <ErrorBox error={err} />
        </div>
        <div className="stack">{share}</div>
      </div>
      <div className="tabs admin-tabs">
        {[["tickets", `Tickets (${stats.tickets})`], ["reminders", `Reminders (${data.reminders.length})`], ["outbox", `Outbox (${data.messages.length})`]].map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === "tickets" && <Tickets data={data} act={act} />}
      {tab === "reminders" && <Reminders data={data} act={act} />}
      {tab === "outbox" && <Outbox data={data} />}
    </div>
  );
}
