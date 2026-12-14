import { useParams, Link } from "react-router-dom";
import { Page, Spinner, ErrorBox, PhaseChip } from "../components/Layout.jsx";
import TicketCard from "../components/Ticket.jsx";
import Confetti from "../components/Confetti.jsx";
import { Calendar, Arrow, Trophy } from "../components/Icons.jsx";
import { api } from "../lib/api.js";
import { usePoll } from "../lib/usePoll.js";
import { fmtDateTz, icsFor, downloadFile, portalUrl, maskEmail } from "../lib/format.js";

export default function TicketPage() {
  const { token } = useParams();
  const { data, error } = usePoll(() => api(`/api/ticket?token=${encodeURIComponent(token)}`), [token], 10000);
  const g = data?.giveaway, e = data?.entry;
  return (
    <Page>
      {!data && !error && <Spinner />}
      <ErrorBox error={error} />
      {g && (
        <>
          <Confetti fire={e.won ? 1 : 0} />
          <section className="room-head">
            <div className="room-meta"><PhaseChip phase={g.phase} /></div>
            <h1 className="room-title">{e.won ? "You won!" : "Your ticket"}</h1>
            <p className="muted">{g.title}{g.prize ? ` · ${g.prize}` : ""}</p>
          </section>
          <TicketCard number={e.ticket} title={g.title} name={e.name} drawTime={fmtDateTz(g.draw_at)} won={e.won} />
          {g.phase === "drawn" && !e.won && (
            <section className="card"><h3><Trophy size={16} /> Winner{data.winners.length > 1 ? "s" : ""}</h3>{data.winners.map((w) => <p key={w.ticket}>{w.name} <span className="mono muted">#{w.ticket}</span></p>)}<p className="muted small">Not this time. Thanks for entering!</p></section>
          )}
          <section className="card">
            <dl className="times">
              <dt>Name</dt><dd>{e.name}</dd>
              {e.email && <><dt>Email</dt><dd>{maskEmail(e.email)}</dd></>}
              {e.phone_last4 && <><dt>Mobile</dt><dd>•••{e.phone_last4}</dd></>}
              <dt>Reminders</dt><dd>{[e.email_opt_in && "Email", e.sms_opt_in && "Text"].filter(Boolean).join(" + ") || "Off"}</dd>
              <dt>Winner announced</dt><dd>{fmtDateTz(g.draw_at)}</dd>
            </dl>
            <div className="head-actions">
              <Link className="btn primary sm" to={`/g/${g.code}`}>Open giveaway <Arrow size={14} /></Link>
              {g.phase !== "drawn" && <button className="btn ghost sm" onClick={() => downloadFile(`${g.code}-draw.ics`, icsFor({ title: `${g.title}: winner announced`, start: g.draw_at, url: portalUrl(g.code), details: `Your ticket: #${e.ticket}` }), "text/calendar")}><Calendar size={14} /> Add to calendar</button>}
              {(e.email_opt_in || e.sms_opt_in) && <Link className="btn ghost sm" to={`/u/${token}`}>Stop reminders</Link>}
            </div>
          </section>
        </>
      )}
    </Page>
  );
}
