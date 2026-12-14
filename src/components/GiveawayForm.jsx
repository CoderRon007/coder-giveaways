import { useState } from "react";
import { ErrorBox, Toggle } from "./Layout.jsx";
import { toLocalInput, fromLocalInput, browserTz } from "../lib/format.js";

const TZS = ["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Phoenix", "America/Anchorage", "Pacific/Honolulu", "America/Toronto", "America/Sao_Paulo", "Europe/London", "Europe/Dublin", "Europe/Paris", "Europe/Berlin", "Europe/Amsterdam", "Africa/Lagos", "Asia/Kolkata", "Asia/Singapore", "Asia/Tokyo", "Australia/Sydney", "UTC"];

export default function GiveawayForm({ initial, kind, onSubmit, onCancel, submitLabel = "Create" }) {
  const g = initial || {};
  const k = g.kind || kind;
  const tz = g.timezone || browserTz();
  const [f, setF] = useState({
    title: g.title || "", prize: g.prize || "", description: g.description || "", timezone: tz,
    opens_at: toLocalInput(g.opens_at), closes_at: toLocalInput(g.closes_at), draw_at: toLocalInput(g.draw_at),
    winners_count: g.winners_count ?? 1, number_min: g.number_min ?? 1, number_max: g.number_max ?? 9999,
    allow_custom_number: g.allow_custom_number ?? true, auto_draw: g.auto_draw ?? true,
    confirm_email: g.confirm_email ?? true, confirm_sms: g.confirm_sms ?? true, announce_winners: g.announce_winners ?? true,
    self_entry: g.self_entry ?? false, remove_winners: g.remove_winners ?? true, default_reminders: true,
  });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setF({ ...f, [key]: e.target.value });
  const tog = (key) => (v) => setF({ ...f, [key]: v });
  const tzList = TZS.includes(tz) ? TZS : [tz, ...TZS];
  const localTz = browserTz();

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const out = { ...f, kind: k, opens_at: fromLocalInput(f.opens_at), closes_at: fromLocalInput(f.closes_at), draw_at: fromLocalInput(f.draw_at) };
      if (initial) delete out.default_reminders;
      await onSubmit(out);
    } catch (x) { setErr(x); setBusy(false); }
  };

  return (
    <form className="form" onSubmit={submit}>
      <label><span>Title</span><input value={f.title} onChange={set("title")} required maxLength={120} placeholder={k === "wheel" ? "KubeCon booth swag spin" : "Holiday Coder Hoodie Raffle"} /></label>
      <div className="form-row">
        <label><span>Prize <em>(optional)</em></span><input value={f.prize} onChange={set("prize")} maxLength={200} placeholder="Limited Coder hoodie" /></label>
        <label><span>Time zone for messages</span><select value={f.timezone} onChange={set("timezone")}>{tzList.map((z) => <option key={z} value={z}>{z.replace("_", " ")}</option>)}</select></label>
      </div>
      <label><span>Description <em>(optional)</em></span><textarea value={f.description} onChange={set("description")} maxLength={2000} rows={3} placeholder="Who can enter, rules, how winners are contacted" /></label>

      {k === "raffle" && (
        <>
          <p className="fine">Pick times in your local time ({localTz.replace("_", " ")}). Raffles can run for days or weeks.</p>
          <div className="form-row three">
            <label><span>Entries open <em>(blank = now)</em></span><input type="datetime-local" value={f.opens_at} onChange={set("opens_at")} /></label>
            <label><span>Entries close <em>(blank = draw time)</em></span><input type="datetime-local" value={f.closes_at} onChange={set("closes_at")} /></label>
            <label><span>Winner announced</span><input type="datetime-local" value={f.draw_at} onChange={set("draw_at")} required /></label>
          </div>
          <div className="form-row three">
            <label><span>Winners</span><input type="number" min={1} max={50} value={f.winners_count} onChange={set("winners_count")} /></label>
            <label><span>Lowest ticket #</span><input type="number" min={0} value={f.number_min} onChange={set("number_min")} /></label>
            <label><span>Highest ticket #</span><input type="number" min={1} value={f.number_max} onChange={set("number_max")} /></label>
          </div>
          <div className="toggles">
            <Toggle on={f.allow_custom_number} onChange={tog("allow_custom_number")} label="People can choose their own number" hint="Otherwise every ticket gets a random number" />
            <Toggle on={f.auto_draw} onChange={tog("auto_draw")} label="Draw the winner automatically at the announced time" hint="Or draw it yourself live from the host page" />
            <Toggle on={f.confirm_email} onChange={tog("confirm_email")} label="Email a confirmation when a ticket is created" />
            <Toggle on={f.confirm_sms} onChange={tog("confirm_sms")} label="Text a confirmation (if they opted in to texts)" />
            <Toggle on={f.announce_winners} onChange={tog("announce_winners")} label="Alert everyone when the winner is drawn" hint="Winners always get a 'you won' message" />
            {!initial && <Toggle on={f.default_reminders} onChange={tog("default_reminders")} label="Schedule reminders 1 day and 1 hour before the draw" hint="You can edit or add more after creating" />}
          </div>
        </>
      )}

      {k === "wheel" && (
        <div className="toggles">
          <Toggle on={f.remove_winners} onChange={tog("remove_winners")} label="Take winners off the wheel after they win" />
          <Toggle on={f.self_entry} onChange={tog("self_entry")} label="Let people add themselves from the portal" hint="Otherwise only you add names" />
        </div>
      )}

      <ErrorBox error={err} />
      <div className="form-actions">
        {onCancel && <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>}
        <button className="btn primary" disabled={busy}>{busy ? "Saving…" : submitLabel}</button>
      </div>
    </form>
  );
}
