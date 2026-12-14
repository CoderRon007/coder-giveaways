import { useParams, Link } from "react-router-dom";
import { Page, PhaseChip, KindChip, Spinner, ErrorBox } from "../components/Layout.jsx";
import { api } from "../lib/api.js";
import { usePoll } from "../lib/usePoll.js";
import RafflePortal from "./RafflePortal.jsx";
import WheelPortal from "./WheelPortal.jsx";

export default function Portal() {
  const { code } = useParams();
  const c = code.toUpperCase();
  const { data, error, refresh } = usePoll(() => api(`/api/giveaway?code=${c}`), [c], 2500);
  const g = data?.giveaway;
  return (
    <Page>
      {!data && !error && <Spinner />}
      {error && (error.status === 404 ? <div className="empty">No giveaway with code {c}. <Link to="/">See all giveaways</Link></div> : <ErrorBox error={error} />)}
      {data?.archived && <div className="empty">{g.title} has ended.</div>}
      {g && !data.archived && (
        <>
          <section className="room-head">
            <div className="room-meta"><KindChip kind={g.kind} /><PhaseChip phase={g.phase} /><span className="mono code-tag">{g.code}</span></div>
            <h1 className="room-title">{g.title}</h1>
            {g.prize && <p className="prize"><span className="eyebrow mono">Prize</span> {g.prize}</p>}
            {g.description && <p className="room-desc">{g.description}</p>}
          </section>
          {g.kind === "raffle" ? <RafflePortal data={data} refresh={refresh} /> : <WheelPortal data={data} refresh={refresh} />}
        </>
      )}
    </Page>
  );
}
