import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Page, ErrorBox } from "../components/Layout.jsx";
import { Check } from "../components/Icons.jsx";
import { api } from "../lib/api.js";

export default function Unsubscribe() {
  const { token } = useParams();
  const [done, setDone] = useState(false);
  const [err, setErr] = useState(null);
  return (
    <Page>
      <section className="hero small">
        <p className="eyebrow mono">Reminders</p>
        <h1>{done ? "Reminders off" : "Stop reminders?"}</h1>
        {done ? (
          <p className="lede"><Check size={18} /> You won't get more reminders for this giveaway. Your ticket is still in the draw.</p>
        ) : (
          <>
            <p className="lede">We'll stop email and text reminders for this giveaway. Your ticket stays in the draw.</p>
            <ErrorBox error={err} />
            <button className="btn primary" onClick={async () => { try { await api("/api/ticket", { method: "POST", body: { token, action: "unsubscribe" } }); setDone(true); } catch (x) { setErr(x); } }}>Stop reminders</button>
          </>
        )}
        <Link to={`/t/${token}`} className="muted small">Back to my ticket</Link>
      </section>
    </Page>
  );
}
