import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ErrorBox } from "../components/Layout.jsx";
import Countdown from "../components/Countdown.jsx";
import TicketCard from "../components/Ticket.jsx";
import Confetti from "../components/Confetti.jsx";
import { Check, Shuffle, Ticket, Calendar, Trophy, Mail, Phone, Arrow } from "../components/Icons.jsx";
import { api } from "../lib/api.js";
import { fmtDateTz, icsFor, downloadFile, maskEmail, portalUrl } from "../lib/format.js";

function EntryForm({ g, onCreated }) {
  const [f, setF] = useState({ name: "", email: "", phone: "", discord: "", email_opt_in: true, sms_opt_in: false });
  const [mode, setMode] = useState("auto");
  const [num, setNum] = useState("");
  const [avail, setAvail] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const width = String(g.number_max).length;

  useEffect(() => {
    if (mode !== "pick" || num === "") { setAvail(null); return; }
    setAvail({ checking: true });
    const t = setTimeout(async () => {
      try { setAvail(await api(`/api/enter?code=${g.code}&number=${Number(num)}`)); } catch { setAvail(null); }
    }, 350);
    return () => clearTimeout(t);
  }, [num, mode, g.code]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const body = { code: g.code, ...f, sms_opt_in: Boolean(f.phone) && f.sms_opt_in };
      if (mode === "pick") body.ticket_number = Number(num);
      onCreated(await api("/api/enter", { method: "POST", body }));
    } catch (x) { setErr(x); } finally { setBusy(false); }
  };

  return (
    <form className="card form entry-form" onSubmit={submit}>
      <div className="card-head"><h2>Get your ticket</h2><Ticket /></div>
      <div className="form-row">
        <label><span>Name</span><input value={f.name} onChange={set("name")} required maxLength={80} autoComplete="name" /></label>
        <label><span>Email</span><input type="email" value={f.email} onChange={set("email")} required maxLength={160} autoComplete="email" /></label>
      </div>
      <div className="form-row">
        <label><span>Mobile <em>(optional, for text reminders)</em></span><input type="tel" value={f.phone} onChange={set("phone")} placeholder="+1 555 123 4567" maxLength={30} autoComplete="tel" /></label>
        <label><span>Discord username <em>(optional)</em></span><input value={f.discord} onChange={set("discord")} maxLength={40} placeholder="@username" /></label>
      </div>
      <div className="field">
        <span className="field-label">Ticket number</span>
        <div className="seg two" role="radiogroup">
          <button type="button" className={mode === "auto" ? "on" : ""} onClick={() => setMode("auto")}><Shuffle size={14} /> Pick one for me</button>
          <button type="button" className={mode === "pick" ? "on" : ""} onClick={() => setMode("pick")} disabled={!g.allow_custom_number}># Choose my own</button>
        </div>
        {mode === "pick" && (
          <div className="pick-number">
            <input className="code-input mono" inputMode="numeric" value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, "").slice(0, width))} placeholder={"0".repeat(width)} aria-label="Your ticket number" required />
            <span className={`avail mono ${avail?.available ? "ok" : avail && !avail.checking ? "bad" : ""}`}>
              {avail?.checking ? "Checking…" : avail ? (avail.available ? `#${avail.ticket} is yours if you want it` : avail.reason) : `${g.number_min} to ${g.number_max}`}
            </span>
          </div>
        )}
      </div>
      <div className="checks">
        <label className="check"><input type="checkbox" checked={f.email_opt_in} onChange={set("email_opt_in")} /> <span>Email me reminders before the draw</span></label>
        <label className={`check ${f.phone ? "" : "disabled"}`}><input type="checkbox" checked={Boolean(f.phone) && f.sms_opt_in} onChange={set("sms_opt_in")} disabled={!f.phone} /> <span>Text me reminders{!f.phone && <em className="muted"> (add a mobile number first)</em>}</span></label>
        {f.phone && f.sms_opt_in && <p className="fine">By checking this you agree to receive up to 5 texts about this giveaway. Msg &amp; data rates may apply. Reply STOP to opt out.</p>}
      </div>
      <ErrorBox error={err} />
      <button className="btn primary xl center" disabled={busy || (mode === "pick" && avail && !avail.checking && !avail.available)}>
        {busy ? "Creating your ticket…" : "Get my ticket"}
      </button>
      <p className="fine">One ticket per email. We only use your details for this giveaway.</p>
    </form>
  );
}

function Confirmation({ g, result, onAnother }) {
  const e = result.entry, c = result.confirmations;
  return (
    <section className="card confirm-card" aria-live="polite">
      <div className="confirm-head"><span className="confirm-check"><Check size={22} /></span><div><h2>Ticket created</h2><p className="muted">You're in the draw, {e.name.split(" ")[0]}.</p></div></div>
      <TicketCard number={e.ticket} title={g.title} name={e.name} drawTime={fmtDateTz(g.draw_at)} />
      <ul className="confirm-list">
        {c.email && <li><Mail size={15} /> Confirmation emailed to {maskEmail(e.email)}</li>}
        {c.sms && <li><Phone size={15} /> Confirmation texted to •••{e.phone_last4}</li>}
        {(e.email_opt_in || e.sms_opt_in) && <li><Check size={15} /> Reminders on: {[e.email_opt_in && "email", e.sms_opt_in && "text"].filter(Boolean).join(" + ")}</li>}
        {c.failed && <li className="warn">We couldn't send a confirmation right now, but your ticket is saved. Screenshot this page to be safe.</li>}
      </ul>
      <div className="head-actions">
        <Link className="btn primary sm" to={`/t/${e.token}`}><Ticket size={14} /> View my ticket</Link>
        <button className="btn ghost sm" onClick={() => downloadFile(`${g.code}-draw.ics`, icsFor({ title: `${g.title}: winner announced`, start: g.draw_at, url: portalUrl(g.code), details: `Your ticket: #${e.ticket}` }), "text/calendar")}><Calendar size={14} /> Add draw to calendar</button>
        <button className="btn ghost sm" onClick={onAnother}>Enter someone else</button>
      </div>
    </section>
  );
}

export default function RafflePortal({ data, refresh }) {
  const g = data.giveaway;
  const skew = Date.parse(data.server_time) - Date.now();
  const [created, setCreated] = useState(null);
  const [fire, setFire] = useState(0);
  const prevPhase = useRef(g.phase);
  const iWon = data.mine.some((m) => m.won);
  useEffect(() => {
    if (g.phase === "drawn" && prevPhase.current !== "drawn") setFire(Date.now());
    prevPhase.current = g.phase;
  }, [g.phase]);
  useEffect(() => { if (iWon) setFire(Date.now()); }, [iWon]);

  return (
    <>
      <Confetti fire={fire} />
      {created && <Confirmation g={g} result={created} onAnother={() => { setCreated(null); window.scrollTo({ top: 0, behavior: "smooth" }); }} />}

      {g.phase === "drawn" ? (
        <section className="winner">
          <Trophy size={34} />
          <p className="eyebrow mono">{data.winners.length > 1 ? "Winners" : "Winner"}</p>
          {data.winners.map((w) => <h2 key={w.id}>{w.name} <span className="mono muted winner-ticket">#{w.ticket}</span></h2>)}
          {iWon && <p className="you-won">That's you! Check your email for next steps.</p>}
        </section>
      ) : (
        <section className="card status-card">
          {g.phase === "upcoming" && <Countdown to={g.opens_at} skew={skew} label="Entries open in" onZero={refresh} />}
          {(g.phase === "open" || g.phase === "closed") && Date.parse(g.draw_at) > Date.now() + skew && <Countdown to={g.draw_at} skew={skew} label="Winner announced in" onZero={refresh} big />}
          {g.phase !== "upcoming" && Date.parse(g.draw_at) <= Date.now() + skew && <p className="drawing mono">Drawing the winner…</p>}
          <dl className="times">
            {g.opens_at && g.phase === "upcoming" && <><dt>Entries open</dt><dd>{fmtDateTz(g.opens_at)}</dd></>}
            <dt>Entries close</dt><dd>{fmtDateTz(g.closes_at || g.draw_at)}</dd>
            <dt>Winner announced</dt><dd>{fmtDateTz(g.draw_at)}</dd>
            <dt>Tickets so far</dt><dd className="mono">{data.entry_count}</dd>
          </dl>
        </section>
      )}

      {!created && data.mine.length > 0 && (
        <section className="group">
          <h2 className="section-title mono">Your tickets on this device</h2>
          {data.mine.map((m) => (
            <Link key={m.token} to={`/t/${m.token}`} className="ticket-link"><TicketCard small number={m.ticket} title={g.title} name={m.name} won={m.won} /></Link>
          ))}
        </section>
      )}

      {g.phase === "open" && !created && <EntryForm g={g} onCreated={(r) => { setCreated(r); refresh(); window.scrollTo({ top: 0, behavior: "smooth" }); }} />}
      {g.phase === "closed" && <div className="empty">Entries are closed. {data.mine.length ? "Good luck!" : ""}</div>}
      {g.phase === "drawn" && <Link to="/" className="btn ghost">See more giveaways <Arrow size={14} /></Link>}
    </>
  );
}
