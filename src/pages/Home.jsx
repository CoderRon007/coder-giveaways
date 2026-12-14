import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Page, PhaseChip, KindChip, Spinner, ErrorBox, Cursor } from "../components/Layout.jsx";
import { Arrow } from "../components/Icons.jsx";
import { api } from "../lib/api.js";
import { usePoll } from "../lib/usePoll.js";
import { fmtDateTz } from "../lib/format.js";

export function GiveawayCard({ g }) {
  return (
    <Link to={`/g/${g.code}`} className={`event-card ${g.phase === "open" ? "live" : ""}`}>
      <div className="event-card-top">
        <div className="room-meta"><KindChip kind={g.kind} /><PhaseChip phase={g.phase} /></div>
        <span className="mono code-tag">{g.code}</span>
      </div>
      <h3>{g.title}</h3>
      {g.prize && <p className="muted small">Prize: {g.prize}</p>}
      <p className="muted small">
        {g.kind === "raffle" ? `Winner announced ${fmtDateTz(g.draw_at)}` : `${g.entry_count} name${g.entry_count === 1 ? "" : "s"} on the wheel`}
      </p>
      <span className="event-card-cta mono">{g.kind === "raffle" && g.phase === "open" ? "Get a ticket" : "Open"} <Arrow size={13} /></span>
    </Link>
  );
}

export default function Home() {
  const nav = useNavigate();
  const [code, setCode] = useState("");
  const { data, error } = usePoll(() => api("/api/giveaways"), [], 15000);
  const list = data?.giveaways || [];
  const open = list.filter((g) => g.phase === "open" || g.phase === "upcoming");
  const past = list.filter((g) => !open.includes(g));
  return (
    <Page>
      <section className="hero">
        <p className="eyebrow mono">Coder community</p>
        <h1>Giveaways<Cursor /></h1>
        <p className="lede">Raffles, prize wheels, and swag drops from the Coder community. Grab a ticket and we'll remind you before the draw.</p>
        <form className="join-card" onSubmit={(e) => { e.preventDefault(); if (code.trim()) nav(`/g/${code.trim().toUpperCase()}`); }}>
          <span className="label mono">Have a code?</span>
          <div className="code-form">
            <input className="code-input mono" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))} placeholder="ABC123" aria-label="Giveaway code" autoCapitalize="characters" />
            <button className="btn primary" disabled={code.trim().length < 4}>Go <Arrow size={15} /></button>
          </div>
        </form>
      </section>
      {!data && !error && <Spinner />}
      <ErrorBox error={error} />
      {data && (
        <section className="section">
          <div className="group">
            <h2 className="section-title mono">Open now</h2>
            {open.length ? <div className="event-grid">{open.map((g) => <GiveawayCard key={g.code} g={g} />)}</div> : <div className="empty">No open giveaways right now. Check back soon.</div>}
          </div>
          {past.length > 0 && (
            <div className="group">
              <h2 className="section-title mono">Recently drawn</h2>
              <div className="event-grid">{past.map((g) => <GiveawayCard key={g.code} g={g} />)}</div>
            </div>
          )}
        </section>
      )}
    </Page>
  );
}
