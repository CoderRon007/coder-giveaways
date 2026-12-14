import { Logo } from "./Layout.jsx";

// Visual raffle ticket.
export default function TicketCard({ number, title, name, drawTime, won = false, small = false }) {
  return (
    <div className={`ticket ${won ? "won" : ""} ${small ? "small" : ""}`}>
      <div className="ticket-main">
        <div className="ticket-top">
          <Logo />
          <span className="mono ticket-kind">{won ? "Winning ticket" : "Raffle ticket"}</span>
        </div>
        <div className="ticket-title">{title}</div>
        {name && <div className="ticket-name muted">{name}</div>}
        {drawTime && <div className="ticket-when mono">Draw · {drawTime}</div>}
      </div>
      <div className="ticket-stub">
        <span className="mono ticket-no-label">No.</span>
        <span className="mono ticket-no">{number}</span>
      </div>
    </div>
  );
}
