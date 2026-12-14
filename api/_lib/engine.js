// Draws, wheel spins, outgoing messages and the scheduler tick.
import crypto from "node:crypto";
import { store } from "./store.js";
import { HttpError, baseUrl } from "./http.js";
import { deliver, fill } from "./notify.js";
import { newId, nowIso, vars, ticketLabel, maskName, phase, fmtTime, providerStatus, PRESETS } from "./service.js";

// ---------- messages ----------
const CONFIRM = {
  subject: "You're in: {title} (ticket #{ticket})",
  email: "Hi {first_name},\n\nYour ticket for {title} is confirmed.\n\nTicket #{ticket}\nWinner announced: {draw_time}\n\nWe'll send a reminder before the draw. Good luck!",
  sms: "{title}: you're in! Ticket #{ticket}. Winner announced {draw_time}. {ticket_link} Reply STOP to opt out.",
};
export const WINNER_TEMPLATES = {
  winner: { subject: "You won {prize}!", body: "Congrats {first_name}! Ticket #{ticket} won {prize} in {title}. Watch your inbox: the Coder community team will reach out with next steps." },
  announce: { subject: "{title}: the winner is in", body: "The {title} winner is {winner_name} (ticket #{winner_ticket}). Thanks for entering, {first_name}! More Coder community giveaways are coming." },
};

async function sendOne(g, e, { channel, kind, subject, body, base, draws, reminderId = null, to = null }) {
  const v = vars(g, e, base, draws);
  const recipient = to || (channel === "sms" ? e.phone : e.email);
  const text = fill(body, v);
  const subj = fill(subject || "{title}", v);
  const res = await deliver(channel, {
    to: recipient, subject: subj, body: text,
    cta: kind === "confirmation" || kind === "winner" ? "View my ticket" : "Open the giveaway",
    ctaUrl: kind === "confirmation" || kind === "winner" ? v.ticket_link : v.link,
    unsubscribeUrl: e?.token ? `${base}/u/${e.token}` : null,
  });
  await store.insertMessage({ id: newId(), giveaway_id: g.id, reminder_id: reminderId, entry_id: e?.id || null, kind, channel, recipient, subject: channel === "email" ? subj : "", body: text, status: res.status, error: res.error || "" });
  return res;
}

export async function sendConfirmation(g, e, base) {
  const out = [];
  if (g.confirm_email && e.email) out.push(await sendOne(g, e, { channel: "email", kind: "confirmation", subject: CONFIRM.subject, body: CONFIRM.email, base }));
  if (g.confirm_sms && e.phone && e.sms_opt_in) out.push(await sendOne(g, e, { channel: "sms", kind: "confirmation", body: CONFIRM.sms, base }));
  return out;
}

export async function sendTest(g, { channel, to, subject, body }, base) {
  const sample = { id: null, name: "Sample Person", email: to, phone: to, ticket_number: g.number_min + 41, token: "" };
  return sendOne(g, sample, { channel, kind: "test", subject: subject || CONFIRM.subject, body: body || (channel === "sms" ? CONFIRM.sms : CONFIRM.email), base, draws: await store.listDraws(g.id), to });
}

async function processReminder(r, base) {
  if (!(await store.claimReminder(r.id))) return;
  try {
    const g = await store.getGiveawayById(r.giveaway_id);
    if (!g || g.archived) return store.updateReminder(r.id, { status: "canceled", error: "Giveaway archived" });
    const [entries, draws] = await Promise.all([store.listEntries(g.id), store.listDraws(g.id)]);
    const winnerIds = new Set(draws.filter((d) => !d.voided).map((d) => d.entry_id));
    const audience = entries.filter((e) => (r.audience.startsWith("entry:") ? e.id === r.audience.slice(6) : r.audience === "winners" ? winnerIds.has(e.id) : r.audience === "non_winners" ? !winnerIds.has(e.id) : true));
    const channels = r.channels.split(",");
    let sent = 0, failed = 0;
    for (const e of audience) {
      const transactional = r.audience === "winners" || r.audience.startsWith("entry:");
      if (channels.includes("email") && e.email && (e.email_opt_in || transactional)) {
        const res = await sendOne(g, e, { channel: "email", kind: r.kind === "winner" || r.kind === "announce" ? r.kind : "reminder", subject: r.subject, body: r.body, base, draws, reminderId: r.id });
        res.status === "failed" ? failed++ : sent++;
      }
      if (channels.includes("sms") && e.phone && e.sms_opt_in) {
        const res = await sendOne(g, e, { channel: "sms", kind: r.kind === "winner" || r.kind === "announce" ? r.kind : "reminder", body: r.body, base, draws, reminderId: r.id });
        res.status === "failed" ? failed++ : sent++;
      }
    }
    await store.updateReminder(r.id, { status: failed && !sent ? "failed" : "sent", sent_count: sent, failed_count: failed, sent_at: nowIso() });
  } catch (e) {
    console.error(e);
    await store.updateReminder(r.id, { status: "failed", error: String(e.message || e).slice(0, 300) });
  }
}

// ---------- raffle draws ----------
function sample(arr, n) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}

async function queueWinnerMessages(g, { announce = true } = {}) {
  const t = nowIso();
  await store.insertReminder({ id: newId(), giveaway_id: g.id, kind: "winner", audience: "winners", send_at: t, channels: "email,sms", ...WINNER_TEMPLATES.winner });
  if (announce && g.announce_winners) await store.insertReminder({ id: newId(), giveaway_id: g.id, kind: "announce", audience: "non_winners", send_at: t, channels: "email,sms", ...WINNER_TEMPLATES.announce });
}

export async function drawRaffle(g, base, { auto = false } = {}) {
  if (g.kind !== "raffle") throw new HttpError(400, "Not a raffle");
  const entries = await store.listEntries(g.id);
  if (!entries.length) {
    if (auto) { await store.updateGiveaway(g.id, { auto_draw: false }); return null; }
    throw new HttpError(400, "No tickets yet");
  }
  if (!(await store.claimDraw(g.id))) throw new HttpError(409, "This raffle was already drawn");
  const winners = sample(entries, Math.min(g.winners_count, entries.length));
  for (const w of winners) await store.insertDraw({ id: newId(), giveaway_id: g.id, entry_id: w.id, name: w.name, ticket_number: w.ticket_number });
  if (!g.closes_at || Date.parse(g.closes_at) > Date.now()) await store.updateGiveaway(g.id, { closes_at: nowIso() });
  await queueWinnerMessages(g);
  if (!auto) await runDue(base); // auto draws run inside runDue, which sends these right after
  return winners;
}

// Void one winner (no-show) and draw a replacement from the remaining tickets.
export async function redraw(g, drawId, base) {
  const [entries, draws] = await Promise.all([store.listEntries(g.id), store.listDraws(g.id)]);
  const d = draws.find((x) => x.id === drawId && !x.voided);
  if (!d) throw new HttpError(404, "Winner not found");
  const used = new Set(draws.map((x) => x.entry_id));
  const pool = entries.filter((e) => !used.has(e.id));
  if (!pool.length) throw new HttpError(400, "No other tickets left to draw");
  await store.updateDraw(d.id, { voided: true });
  const w = pool[crypto.randomInt(pool.length)];
  const nd = await store.insertDraw({ id: newId(), giveaway_id: g.id, entry_id: w.id, name: w.name, ticket_number: w.ticket_number });
  await store.insertReminder({ id: newId(), giveaway_id: g.id, kind: "winner", audience: `entry:${w.id}`, send_at: nowIso(), channels: "email,sms", ...WINNER_TEMPLATES.winner });
  await runDue(base);
  return nd;
}

export async function resetDraw(g) {
  await store.clearDraws(g.id);
  await store.updateGiveaway(g.id, { drawn_at: null, auto_draw: false });
}

// ---------- wheel ----------
export async function spin(g) {
  if (g.kind !== "wheel") throw new HttpError(400, "Not a wheel");
  const [entries, draws] = await Promise.all([store.listEntries(g.id), store.listDraws(g.id)]);
  const won = new Set(draws.filter((d) => !d.voided).map((d) => d.entry_id));
  const pool = g.remove_winners ? entries.filter((e) => !won.has(e.id)) : entries;
  if (pool.length < 1) throw new HttpError(400, g.remove_winners && entries.length ? "Everyone on the wheel has already won" : "Add some names first");
  const w = pool[crypto.randomInt(pool.length)];
  return store.insertDraw({ id: newId(), giveaway_id: g.id, entry_id: w.id, name: w.name, ticket_number: null, pool: JSON.stringify(pool.map((e) => [e.id, e.name])) });
}

// ---------- scheduler ----------
let running = null;
export async function runDue(base) {
  if (running) return running;
  running = (async () => {
    const t = nowIso();
    for (const g of await store.dueAutoDraws(t)) {
      try { await drawRaffle(g, base, { auto: true }); } catch (e) { if (e.status !== 409) console.error(e); }
    }
    for (const r of await store.dueReminders(nowIso())) await processReminder(r, base);
  })().finally(() => { running = null; });
  return running;
}

// Cheap opportunistic tick from regular API traffic (backs up the Vercel cron).
let lastTick = 0;
export async function maybeTick(req) {
  if (Date.now() - lastTick < 15000) return;
  lastTick = Date.now();
  try { await runDue(baseUrl(req)); } catch (e) { console.error(e); }
}

// ---------- views ----------
const publicGiveaway = (g) => ({
  code: g.code, kind: g.kind, title: g.title, description: g.description, prize: g.prize, timezone: g.timezone,
  opens_at: g.opens_at, closes_at: g.closes_at, draw_at: g.draw_at, drawn_at: g.drawn_at, phase: phase(g),
  number_min: g.number_min, number_max: g.number_max, allow_custom_number: g.allow_custom_number, self_entry: g.self_entry,
  winners_count: g.winners_count, remove_winners: g.remove_winners, draw_time: fmtTime(g.draw_at, g.timezone), close_time: fmtTime(g.closes_at || g.draw_at, g.timezone),
});

export async function listView(all) {
  const gs = (await store.listGiveaways()).filter((g) => all || (!g.archived && (phase(g) !== "drawn" || Date.now() - Date.parse(g.drawn_at) < 7 * 864e5)));
  return Promise.all(gs.map(async (g) => ({ ...(all ? g : {}), ...publicGiveaway(g), entry_count: await store.countEntries(g.id) })));
}

export async function publicView(g, device) {
  const [entries, draws] = await Promise.all([store.listEntries(g.id), store.listDraws(g.id)]);
  const out = { giveaway: publicGiveaway(g), entry_count: entries.length };
  const valid = draws.filter((d) => !d.voided);
  if (g.kind === "raffle") {
    out.winners = g.drawn_at ? valid.map((d) => ({ id: d.id, name: maskName(d.name), ticket: ticketLabel(g, d.ticket_number), at: d.created_at })) : [];
    out.mine = device ? entries.filter((e) => e.device_id === device).map((e) => entryForOwner(g, e, valid)) : [];
  } else {
    const won = new Set(valid.map((d) => d.entry_id));
    out.entries = entries.map((e) => ({ id: e.id, name: e.name, won: won.has(e.id) }));
    out.spins = valid.map((d) => ({ id: d.id, entry_id: d.entry_id, name: d.name, at: d.created_at }));
    const last = valid[valid.length - 1];
    if (last) out.last_spin = { id: last.id, entry_id: last.entry_id, name: last.name, at: last.created_at, pool: JSON.parse(last.pool || "[]") };
    out.mine = device ? entries.filter((e) => e.device_id === device).map((e) => ({ id: e.id, name: e.name })) : [];
  }
  out.server_time = nowIso();
  return out;
}

export function entryForOwner(g, e, validDraws = []) {
  return {
    token: e.token, name: e.name, email: e.email, phone_last4: e.phone ? e.phone.slice(-4) : "", discord: e.discord,
    ticket: ticketLabel(g, e.ticket_number), email_opt_in: e.email_opt_in, sms_opt_in: e.sms_opt_in, created_at: e.created_at,
    won: validDraws.some((d) => d.entry_id === e.id),
  };
}

export async function adminView(g) {
  const [entries, draws, reminders, messages] = await Promise.all([store.listEntries(g.id), store.listDraws(g.id), store.listReminders(g.id), store.listMessages(g.id, 300)]);
  return {
    giveaway: { ...g, phase: phase(g), draw_time: fmtTime(g.draw_at, g.timezone) },
    entries: entries.map((e) => ({ ...e, ticket: ticketLabel(g, e.ticket_number), device_id: undefined, token: undefined })),
    draws: draws.map((d) => ({ ...d, pool: undefined, ticket: ticketLabel(g, d.ticket_number) })),
    last_spin: (() => { const v = draws.filter((d) => !d.voided); const l = v[v.length - 1]; return l ? { id: l.id, entry_id: l.entry_id, name: l.name, at: l.created_at, pool: JSON.parse(l.pool || "[]") } : null; })(),
    reminders, messages, providers: providerStatus(),
    presets: Object.fromEntries(Object.entries(PRESETS).map(([k, p]) => [k, p.label])),
    server_time: nowIso(),
  };
}
