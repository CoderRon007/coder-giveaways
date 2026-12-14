import { route, HttpError } from "./_lib/http.js";
import { store } from "./_lib/store.js";
import { phase, fmtTime, ticketLabel, maskName } from "./_lib/service.js";
import { entryForOwner } from "./_lib/engine.js";

async function load(token) {
  const e = token && (await store.getEntryByToken(String(token).slice(0, 64)));
  if (!e) throw new HttpError(404, "Ticket not found");
  const g = await store.getGiveawayById(e.giveaway_id);
  if (!g) throw new HttpError(404, "Ticket not found");
  return { e, g };
}

export default route({
  GET: async ({ query }) => {
    const { e, g } = await load(query.token);
    const draws = (await store.listDraws(g.id)).filter((d) => !d.voided);
    return {
      giveaway: { code: g.code, kind: g.kind, title: g.title, prize: g.prize, phase: phase(g), draw_at: g.draw_at, draw_time: fmtTime(g.draw_at, g.timezone), timezone: g.timezone },
      entry: entryForOwner(g, e, draws),
      winners: g.drawn_at ? draws.map((d) => ({ name: maskName(d.name), ticket: ticketLabel(g, d.ticket_number) })) : [],
    };
  },
  // Stop reminders (email + SMS) for this ticket.
  POST: async ({ body }) => {
    const { e } = await load(body.token);
    if (body.action !== "unsubscribe") throw new HttpError(400, "Unknown action");
    await store.updateEntry(e.id, { email_opt_in: false, sms_opt_in: false });
    return { ok: true };
  },
});
