import { route, requireAdmin, baseUrl, HttpError } from "./_lib/http.js";
import { store } from "./_lib/store.js";
import { getGiveawayOr404, giveawayFields, createEntry, parseBulk, addPreset, reminderFields, newId, phase } from "./_lib/service.js";
import { adminView, drawRaffle, redraw, resetDraw, spin, sendTest, runDue, maybeTick } from "./_lib/engine.js";
import { isEmail, normalizePhone } from "./_lib/notify.js";

async function reminder(g, id) {
  const r = (await store.listReminders(g.id)).find((x) => x.id === id);
  if (!r) throw new HttpError(404, "Reminder not found");
  return r;
}

const actions = {
  async update(g, b) {
    const f = giveawayFields(b, { partial: true, kind: g.kind });
    const merged = { ...g, ...f };
    if (merged.closes_at && merged.draw_at && Date.parse(merged.closes_at) > Date.parse(merged.draw_at)) throw new HttpError(400, "Entries must close before the winner is announced");
    if (merged.number_max - merged.number_min < 9) throw new HttpError(400, "Ticket number range needs at least 10 numbers");
    await store.updateGiveaway(g.id, f);
  },
  async delete(g) { await store.deleteGiveaway(g.id); return { deleted: true }; },
  async close_now(g) { await store.updateGiveaway(g.id, { closes_at: new Date().toISOString() }); },
  async reopen(g) {
    if (g.drawn_at) throw new HttpError(400, "Reset the draw first");
    await store.updateGiveaway(g.id, { closes_at: g.draw_at && Date.parse(g.draw_at) > Date.now() ? g.draw_at : null, opens_at: null });
  },
  async add_entry(g, b) {
    const e = await createEntry(g, { ...b, email_opt_in: b.email_opt_in ?? true }, { source: "admin" });
    return { entry_id: e.id };
  },
  async bulk_add(g, b) {
    const rows = parseBulk(b.text);
    if (!rows.length) throw new HttpError(400, "Paste one name per line: Name, email, discord");
    let added = 0; const skipped = [];
    for (const r of rows) {
      try { await createEntry(g, r, { source: "admin" }); added++; } catch (e) { skipped.push(`${r.name}: ${e.message}`); }
    }
    return { added, skipped };
  },
  async delete_entry(g, b) {
    const e = (await store.listEntries(g.id)).find((x) => x.id === b.id);
    if (!e) throw new HttpError(404, "Entry not found");
    await store.deleteEntry(e.id);
  },
  async clear_entries(g) {
    for (const e of await store.listEntries(g.id)) await store.deleteEntry(e.id);
    await store.clearDraws(g.id);
  },
  async spin(g) { return { spin: await spin(g) }; },
  async reset_spins(g) { await store.clearDraws(g.id); },
  async draw(g, b, req) { await drawRaffle(g, baseUrl(req)); },
  async redraw(g, b, req) { await redraw(g, b.id, baseUrl(req)); },
  async reset_draw(g) { await resetDraw(g); },
  async add_reminder(g, b) {
    await store.insertReminder({ id: newId(), giveaway_id: g.id, kind: "custom", ...reminderFields(b), status: "scheduled" });
  },
  async add_preset(g, b) { await addPreset(g, b.preset); },
  async update_reminder(g, b) {
    const r = await reminder(g, b.id);
    if (r.status !== "scheduled" && r.status !== "canceled") throw new HttpError(400, "Already sent");
    await store.updateReminder(r.id, { ...reminderFields(b), status: "scheduled" });
  },
  async cancel_reminder(g, b) {
    const r = await reminder(g, b.id);
    if (r.status === "scheduled") await store.updateReminder(r.id, { status: "canceled" });
  },
  async resume_reminder(g, b) {
    const r = await reminder(g, b.id);
    if (r.status === "canceled" || r.status === "skipped") await store.updateReminder(r.id, { status: "scheduled" });
  },
  async delete_reminder(g, b) { await store.deleteReminder((await reminder(g, b.id)).id); },
  async send_now(g, b, req) {
    const r = await reminder(g, b.id);
    if (!["scheduled", "canceled", "skipped"].includes(r.status)) throw new HttpError(400, "Already sent");
    await store.updateReminder(r.id, { status: "scheduled", send_at: new Date().toISOString() });
    await runDue(baseUrl(req));
  },
  async test_message(g, b, req) {
    const channel = b.channel === "sms" ? "sms" : "email";
    const to = channel === "sms" ? normalizePhone(b.to) : String(b.to || "").trim();
    if (channel === "email" && !isEmail(to)) throw new HttpError(400, "Enter an email to send the test to");
    if (channel === "sms" && !to) throw new HttpError(400, "Enter a mobile number to text the test to");
    const res = await sendTest(g, { channel, to, subject: b.subject, body: b.body }, baseUrl(req));
    if (res.status === "failed") throw new HttpError(502, res.error || "Send failed");
    return { status: res.status };
  },
};

export default route({
  GET: async ({ req, query }) => {
    requireAdmin(req);
    await maybeTick(req);
    return adminView(await getGiveawayOr404(query.code));
  },
  POST: async ({ req, body }) => {
    requireAdmin(req);
    const g = await getGiveawayOr404(body.code);
    const fn = actions[body.action];
    if (!fn) throw new HttpError(400, "Unknown action");
    const result = await fn(g, body, req);
    if (result?.deleted) return result;
    return { ...(result || {}), ...(await adminView(await store.getGiveawayById(g.id))) };
  },
});
