import crypto from "node:crypto";
import { store } from "./store.js";
import { HttpError } from "./http.js";
import { providers, normalizePhone, isEmail, APP_NAME } from "./notify.js";

export const newId = () => crypto.randomUUID().replace(/-/g, "");
export const newToken = () => crypto.randomBytes(16).toString("base64url");
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]).join("");
export const nowIso = () => new Date().toISOString();
const str = (v, max) => String(v ?? "").trim().slice(0, max);
const bool = (v) => v === true || v === "true" || v === 1 || v === "1";

export function phase(g, now = Date.now()) {
  if (g.archived) return "archived";
  if (g.kind === "raffle" && g.drawn_at) return "drawn";
  if (g.opens_at && now < Date.parse(g.opens_at)) return "upcoming";
  if (g.closes_at && now >= Date.parse(g.closes_at)) return "closed";
  return "open";
}

export function fmtTime(iso, tz = "America/New_York") {
  if (!iso) return "TBA";
  try {
    return new Date(iso).toLocaleString("en-US", { timeZone: tz, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" });
  } catch {
    return new Date(iso).toUTCString();
  }
}

export const ticketLabel = (g, n) => (n == null ? "" : String(n).padStart(String(g.number_max).length, "0"));
export function maskName(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] || "Someone";
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}
const firstName = (n) => String(n || "").trim().split(/\s+/)[0] || "there";

const validTz = (tz) => { try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; } };
function date(v, label) {
  if (v === null || v === "") return null;
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new HttpError(400, `${label} is not a valid date`);
  return new Date(t).toISOString();
}

// Validate giveaway settings. partial=true for updates (only provided keys).
export function giveawayFields(b, { partial = false, kind } = {}) {
  const out = {};
  const has = (k) => !partial || b[k] !== undefined;
  if (has("title")) { out.title = str(b.title, 120); if (!out.title) throw new HttpError(400, "Give it a title"); }
  for (const [k, max] of [["description", 2000], ["prize", 200]]) if (has(k)) out[k] = str(b[k], max);
  if (has("timezone")) { out.timezone = str(b.timezone, 64) || "America/New_York"; if (!validTz(out.timezone)) throw new HttpError(400, "Unknown time zone"); }
  for (const [k, label] of [["opens_at", "Opens"], ["closes_at", "Entries close"], ["draw_at", "Winner announced"]]) if (b[k] !== undefined) out[k] = date(b[k], label);
  for (const k of ["auto_draw", "allow_custom_number", "self_entry", "remove_winners", "confirm_email", "confirm_sms", "announce_winners", "archived"]) if (b[k] !== undefined) out[k] = bool(b[k]);
  for (const [k, lo, hi] of [["winners_count", 1, 50], ["number_min", 0, 999999], ["number_max", 1, 999999]]) {
    if (b[k] === undefined || b[k] === "") continue;
    const n = Number(b[k]);
    if (!Number.isInteger(n) || n < lo || n > hi) throw new HttpError(400, `${k.replace("_", " ")} must be a whole number from ${lo} to ${hi}`);
    out[k] = n;
  }
  if (out.number_min != null && out.number_max != null && out.number_max - out.number_min < 9) throw new HttpError(400, "Ticket number range needs at least 10 numbers");
  if ((kind || b.kind) === "raffle" && !partial && !out.draw_at) throw new HttpError(400, "Pick when the winner will be announced");
  if (out.closes_at && out.draw_at && Date.parse(out.closes_at) > Date.parse(out.draw_at)) throw new HttpError(400, "Entries must close before the winner is announced");
  if (out.opens_at && out.closes_at && Date.parse(out.opens_at) >= Date.parse(out.closes_at)) throw new HttpError(400, "Entries must open before they close");
  return out;
}

export async function createGiveaway(body) {
  const kind = body.kind === "wheel" ? "wheel" : "raffle";
  const fields = giveawayFields(body, { kind });
  if (kind === "raffle" && !fields.closes_at) fields.closes_at = fields.draw_at;
  for (let i = 0; i < 6; i++) {
    try {
      const g = await store.insertGiveaway({ id: newId(), code: newCode(), kind, ...fields });
      if (kind === "raffle" && body.default_reminders !== false) await addDefaultReminders(g);
      return g;
    } catch (e) {
      if (e.code !== "23505") throw e;
    }
  }
  throw new HttpError(500, "Couldn't generate a unique code");
}

export async function getGiveawayOr404(code) {
  const g = await store.getGiveaway(str(code, 12).toUpperCase());
  if (!g) throw new HttpError(404, "Giveaway not found");
  return g;
}

// ---------- reminders ----------
export const PRESETS = {
  day_before: { label: "1 day before the draw", anchor: "draw_at", offsetMin: -1440, subject: "Tomorrow: {title} winner announced", body: "Hi {first_name}, the {title} winner is announced {draw_time}. Your ticket is #{ticket}. Good luck!" },
  hour_before: { label: "1 hour before the draw", anchor: "draw_at", offsetMin: -60, subject: "1 hour to go: {title}", body: "Hi {first_name}, we draw the {title} winner in 1 hour ({draw_time}). Ticket #{ticket}. {link}" },
  closing_soon: { label: "2 hours before entries close", anchor: "closes_at", offsetMin: -120, subject: "Last call: {title} entries close soon", body: "Entries for {title} close {close_time}. Know someone who'd want in? Share {link}" },
  live_now: { label: "When the draw starts", anchor: "draw_at", offsetMin: 0, subject: "We're drawing {title} now", body: "The {title} draw is happening now. Ticket #{ticket}. Watch the result: {link}" },
};

export async function addPreset(g, key) {
  const p = PRESETS[key];
  if (!p) throw new HttpError(400, "Unknown reminder preset");
  const anchor = g[p.anchor] || g.draw_at;
  if (!anchor) throw new HttpError(400, "Set the draw time first");
  const sendAt = new Date(Date.parse(anchor) + p.offsetMin * 60000).toISOString();
  return store.insertReminder({ id: newId(), giveaway_id: g.id, kind: key, audience: "all", send_at: sendAt, channels: "email,sms", subject: p.subject, body: p.body, status: Date.parse(sendAt) < Date.now() - 60000 ? "skipped" : "scheduled" });
}

async function addDefaultReminders(g) {
  for (const key of ["day_before", "hour_before"]) {
    const p = PRESETS[key];
    if (Date.parse(g[p.anchor]) + p.offsetMin * 60000 > Date.now()) await addPreset(g, key);
  }
}

export function reminderFields(b) {
  const channels = String(b.channels || "email,sms").split(",").filter((c) => c === "email" || c === "sms");
  if (!channels.length) throw new HttpError(400, "Pick email, SMS, or both");
  const body = str(b.body, 1200);
  if (!body) throw new HttpError(400, "Write the reminder message");
  const sendAt = date(b.send_at, "Send time");
  if (!sendAt) throw new HttpError(400, "Pick when to send it");
  const audience = ["all", "winners", "non_winners"].includes(b.audience) ? b.audience : "all";
  return { channels: channels.join(","), subject: str(b.subject, 160), body, send_at: sendAt, audience };
}

// ---------- entries ----------
function contactFields(b, g, { requireEmail }) {
  const name = str(b.name, 80);
  if (!name) throw new HttpError(400, "Add a name");
  const email = str(b.email, 160).toLowerCase();
  if (requireEmail && !email) throw new HttpError(400, "Add an email so we can confirm your ticket");
  if (email && !isEmail(email)) throw new HttpError(400, "That email doesn't look right");
  const discord = str(b.discord, 40).replace(/^@/, "");
  let phone = "";
  if (str(b.phone, 30)) {
    phone = normalizePhone(b.phone);
    if (!phone) throw new HttpError(400, "Use a full mobile number, e.g. +1 555 123 4567");
  }
  return { name, email, discord, phone };
}

export function pickFreeNumber(g, taken) {
  const size = g.number_max - g.number_min + 1;
  if (taken.size >= size) throw new HttpError(409, "All ticket numbers are taken");
  for (let i = 0; i < 60; i++) {
    const n = g.number_min + crypto.randomInt(size);
    if (!taken.has(n)) return n;
  }
  const free = [];
  for (let n = g.number_min; n <= g.number_max; n++) if (!taken.has(n)) free.push(n);
  return free[crypto.randomInt(free.length)];
}

export async function createEntry(g, b, { source = "self", device = null } = {}) {
  const raffle = g.kind === "raffle";
  const c = contactFields(b, g, { requireEmail: raffle && source === "self" });
  const row = { id: newId(), giveaway_id: g.id, ...c, source, device_id: device, token: newToken() };
  if (raffle) {
    row.email_opt_in = Boolean(c.email) && b.email_opt_in !== false;
    row.sms_opt_in = Boolean(c.phone) && bool(b.sms_opt_in);
  }
  const entries = await store.listEntries(g.id);
  if (raffle) {
    const taken = new Set(entries.map((e) => e.ticket_number).filter((n) => n != null));
    const wanted = b.ticket_number === undefined || b.ticket_number === null || b.ticket_number === "" ? null : Number(b.ticket_number);
    if (wanted != null) {
      if (!g.allow_custom_number && source === "self") throw new HttpError(400, "This raffle assigns numbers automatically");
      if (!Number.isInteger(wanted) || wanted < g.number_min || wanted > g.number_max) throw new HttpError(400, `Pick a number from ${g.number_min} to ${g.number_max}`);
      if (taken.has(wanted)) throw new HttpError(409, `#${ticketLabel(g, wanted)} is taken. Try another number or let us pick one.`);
      row.ticket_number = wanted;
    } else row.ticket_number = pickFreeNumber(g, taken);
  }
  if (c.email && entries.some((e) => e.email && e.email.toLowerCase() === c.email)) {
    throw new HttpError(409, raffle ? "That email already has a ticket for this raffle" : "That email is already on the wheel");
  }
  try {
    return await store.insertEntry(row);
  } catch (e) {
    if (e.code !== "23505") throw e;
    if (String(e.constraint || "").includes("ticket")) throw new HttpError(409, "That number was just taken. Try another.");
    throw new HttpError(409, "That email is already entered");
  }
}

export function parseBulk(text) {
  return String(text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 1000).map((line) => {
    const parts = line.split(/\t|,/).map((s) => s.trim());
    const out = { name: parts[0] || "" };
    for (const p of parts.slice(1)) {
      if (!p) continue;
      if (isEmail(p)) out.email = p;
      else if (!out.discord) out.discord = p;
    }
    return out;
  }).filter((r) => r.name && !/^name$/i.test(r.name));
}

// Template variables for one entrant.
export function vars(g, e, base, draws = []) {
  const winners = draws.filter((d) => !d.voided);
  return {
    app: APP_NAME, title: g.title, prize: g.prize || g.title,
    name: e?.name || "there", first_name: firstName(e?.name),
    ticket: e ? ticketLabel(g, e.ticket_number) : "",
    draw_time: fmtTime(g.draw_at, g.timezone), close_time: fmtTime(g.closes_at || g.draw_at, g.timezone),
    link: `${base}/g/${g.code}`, ticket_link: e ? `${base}/t/${e.token}` : `${base}/g/${g.code}`,
    winner_name: winners.map((d) => maskName(d.name)).join(", ") || "TBA",
    winner_ticket: winners.map((d) => ticketLabel(g, d.ticket_number)).join(", ") || "TBA",
  };
}

export function providerStatus() {
  const p = providers();
  return { email: p.email ? `${p.email.name} (${p.email.from})` : null, sms: p.sms ? p.sms.name : null };
}
