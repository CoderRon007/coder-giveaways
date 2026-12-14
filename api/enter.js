import { route, deviceId, baseUrl, HttpError } from "./_lib/http.js";
import { getGiveawayOr404, createEntry, phase, ticketLabel } from "./_lib/service.js";
import { store } from "./_lib/store.js";
import { sendConfirmation, entryForOwner } from "./_lib/engine.js";

export default route({
  // Is a ticket number free? ?code=ABC123&number=42
  GET: async ({ query }) => {
    const g = await getGiveawayOr404(query.code);
    const n = Number(query.number);
    if (!Number.isInteger(n) || n < g.number_min || n > g.number_max) return { available: false, reason: `Pick a number from ${g.number_min} to ${g.number_max}` };
    const taken = (await store.listEntries(g.id)).some((e) => e.ticket_number === n);
    return { available: !taken, ticket: ticketLabel(g, n), reason: taken ? "Taken" : "" };
  },
  POST: async ({ req, body }) => {
    const g = await getGiveawayOr404(body.code);
    const p = phase(g);
    if (g.kind === "wheel" && !g.self_entry) throw new HttpError(403, "The host adds names to this wheel");
    if (p === "upcoming") throw new HttpError(400, "Entries aren't open yet");
    if (p !== "open") throw new HttpError(400, "Entries are closed");
    const e = await createEntry(g, body, { source: "self", device: deviceId(req) });
    const sent = g.kind === "raffle" ? await sendConfirmation(g, e, baseUrl(req)) : [];
    return {
      entry: entryForOwner(g, e),
      confirmations: { email: Boolean(g.confirm_email && e.email), sms: Boolean(g.confirm_sms && e.sms_opt_in && e.phone), failed: sent.some((s) => s.status === "failed") },
    };
  },
});
