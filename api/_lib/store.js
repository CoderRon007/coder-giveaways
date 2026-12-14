// Storage: Postgres when a DATABASE_URL / POSTGRES_URL is set (Vercel + Neon), otherwise a local
// JSON file store (.data/dev.json) for development.
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

function findDbUrl() {
  const env = process.env;
  if (env.DATABASE_URL || env.POSTGRES_URL) return env.DATABASE_URL || env.POSTGRES_URL;
  const key = Object.keys(env).sort().find((k) => /(^|_)(DATABASE_URL|POSTGRES_URL)$/.test(k) && env[k]);
  return key ? env[key] : "";
}
const url = findDbUrl();
export const hasDb = () => Boolean(url);

const SCHEMA = `
CREATE TABLE IF NOT EXISTS gv_giveaways (
  id text PRIMARY KEY,
  code text UNIQUE NOT NULL,
  kind text NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  prize text NOT NULL DEFAULT '',
  timezone text NOT NULL DEFAULT 'America/New_York',
  opens_at timestamptz,
  closes_at timestamptz,
  draw_at timestamptz,
  drawn_at timestamptz,
  auto_draw boolean NOT NULL DEFAULT true,
  winners_count integer NOT NULL DEFAULT 1,
  number_min integer NOT NULL DEFAULT 1,
  number_max integer NOT NULL DEFAULT 9999,
  allow_custom_number boolean NOT NULL DEFAULT true,
  self_entry boolean NOT NULL DEFAULT false,
  remove_winners boolean NOT NULL DEFAULT true,
  confirm_email boolean NOT NULL DEFAULT true,
  confirm_sms boolean NOT NULL DEFAULT true,
  announce_winners boolean NOT NULL DEFAULT true,
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS gv_entries (
  id text PRIMARY KEY,
  giveaway_id text NOT NULL REFERENCES gv_giveaways(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text NOT NULL DEFAULT '',
  discord text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  ticket_number integer,
  email_opt_in boolean NOT NULL DEFAULT false,
  sms_opt_in boolean NOT NULL DEFAULT false,
  source text NOT NULL DEFAULT 'self',
  device_id text,
  token text UNIQUE NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS gv_entries_gid_idx ON gv_entries (giveaway_id);
CREATE UNIQUE INDEX IF NOT EXISTS gv_entries_ticket_uq ON gv_entries (giveaway_id, ticket_number) WHERE ticket_number IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS gv_entries_email_uq ON gv_entries (giveaway_id, lower(email)) WHERE email <> '';
CREATE TABLE IF NOT EXISTS gv_draws (
  id text PRIMARY KEY,
  giveaway_id text NOT NULL REFERENCES gv_giveaways(id) ON DELETE CASCADE,
  entry_id text,
  name text NOT NULL,
  ticket_number integer,
  pool text NOT NULL DEFAULT '[]',
  voided boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS gv_draws_gid_idx ON gv_draws (giveaway_id);
CREATE TABLE IF NOT EXISTS gv_reminders (
  id text PRIMARY KEY,
  giveaway_id text NOT NULL REFERENCES gv_giveaways(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'custom',
  audience text NOT NULL DEFAULT 'all',
  send_at timestamptz NOT NULL,
  channels text NOT NULL DEFAULT 'email,sms',
  subject text NOT NULL DEFAULT '',
  body text NOT NULL,
  status text NOT NULL DEFAULT 'scheduled',
  sent_count integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  sent_at timestamptz,
  error text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS gv_reminders_due_idx ON gv_reminders (status, send_at);
CREATE TABLE IF NOT EXISTS gv_messages (
  id text PRIMARY KEY,
  giveaway_id text REFERENCES gv_giveaways(id) ON DELETE CASCADE,
  reminder_id text,
  entry_id text,
  kind text NOT NULL,
  channel text NOT NULL,
  recipient text NOT NULL,
  subject text NOT NULL DEFAULT '',
  body text NOT NULL,
  status text NOT NULL,
  error text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS gv_messages_gid_idx ON gv_messages (giveaway_id, created_at DESC);
`;

export const COLS = {
  giveaways: ["code", "kind", "title", "description", "prize", "timezone", "opens_at", "closes_at", "draw_at", "drawn_at", "auto_draw", "winners_count", "number_min", "number_max", "allow_custom_number", "self_entry", "remove_winners", "confirm_email", "confirm_sms", "announce_winners", "archived"],
  entries: ["giveaway_id", "name", "email", "discord", "phone", "ticket_number", "email_opt_in", "sms_opt_in", "source", "device_id", "token"],
  draws: ["giveaway_id", "entry_id", "name", "ticket_number", "pool", "voided"],
  reminders: ["giveaway_id", "kind", "audience", "send_at", "channels", "subject", "body", "status", "sent_count", "failed_count", "sent_at", "error"],
  messages: ["giveaway_id", "reminder_id", "entry_id", "kind", "channel", "recipient", "subject", "body", "status", "error"],
};
const DATE_COLS = new Set(["opens_at", "closes_at", "draw_at", "drawn_at", "created_at", "updated_at", "send_at", "sent_at"]);
const norm = (r) => {
  if (!r) return null;
  const o = { ...r };
  for (const k of Object.keys(o)) if (DATE_COLS.has(k) && o[k] instanceof Date) o[k] = o[k].toISOString();
  return o;
};
const pick = (obj, cols) => Object.keys(obj).filter((k) => cols.includes(k) && obj[k] !== undefined);

// ---------- Postgres ----------
let pool = null;
let ready = null;
async function db() {
  if (!pool) {
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    pool = new pg.Pool({ connectionString: url, max: 3, ssl: local ? false : { rejectUnauthorized: false } });
  }
  if (!ready) ready = pool.query(SCHEMA).catch((e) => { ready = null; throw e; });
  await ready;
  return pool;
}
async function q(sql, params) {
  const p = await db();
  const { rows } = await p.query(sql, params);
  return rows.map(norm);
}
async function pgInsert(table, row) {
  const keys = ["id", ...pick(row, COLS[table])];
  const rows = await q(`INSERT INTO gv_${table} (${keys.join(",")}) VALUES (${keys.map((_, i) => "$" + (i + 1)).join(",")}) RETURNING *`, keys.map((k) => row[k]));
  return rows[0];
}
async function pgUpdate(table, id, patch) {
  const keys = pick(patch, COLS[table]);
  if (!keys.length) return;
  const extra = table === "giveaways" ? ", updated_at = now()" : "";
  await q(`UPDATE gv_${table} SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(", ")}${extra} WHERE id = $1`, [id, ...keys.map((k) => patch[k])]);
}

const pgStore = {
  listGiveaways: () => q("SELECT * FROM gv_giveaways ORDER BY created_at DESC LIMIT 300"),
  getGiveaway: async (code) => (await q("SELECT * FROM gv_giveaways WHERE code = $1", [code]))[0] || null,
  getGiveawayById: async (id) => (await q("SELECT * FROM gv_giveaways WHERE id = $1", [id]))[0] || null,
  insertGiveaway: (g) => pgInsert("giveaways", g),
  updateGiveaway: (id, p) => pgUpdate("giveaways", id, p),
  deleteGiveaway: (id) => q("DELETE FROM gv_giveaways WHERE id = $1", [id]),
  // Atomically mark a raffle drawn; returns true only for the caller that won the race.
  claimDraw: async (id) => (await q("UPDATE gv_giveaways SET drawn_at = now(), updated_at = now() WHERE id = $1 AND drawn_at IS NULL RETURNING id", [id])).length > 0,
  dueAutoDraws: (nowIso) => q("SELECT * FROM gv_giveaways WHERE kind = 'raffle' AND auto_draw AND drawn_at IS NULL AND NOT archived AND draw_at IS NOT NULL AND draw_at <= $1", [nowIso]),

  listEntries: (gid) => q("SELECT * FROM gv_entries WHERE giveaway_id = $1 ORDER BY created_at", [gid]),
  countEntries: async (gid) => Number((await q("SELECT count(*)::int AS n FROM gv_entries WHERE giveaway_id = $1", [gid]))[0].n),
  getEntryByToken: async (t) => (await q("SELECT * FROM gv_entries WHERE token = $1", [t]))[0] || null,
  insertEntry: (e) => pgInsert("entries", e),
  updateEntry: (id, p) => pgUpdate("entries", id, p),
  deleteEntry: (id) => q("DELETE FROM gv_entries WHERE id = $1", [id]),

  listDraws: (gid) => q("SELECT * FROM gv_draws WHERE giveaway_id = $1 ORDER BY created_at", [gid]),
  insertDraw: (d) => pgInsert("draws", d),
  updateDraw: (id, p) => pgUpdate("draws", id, p),
  clearDraws: (gid) => q("DELETE FROM gv_draws WHERE giveaway_id = $1", [gid]),

  listReminders: (gid) => q("SELECT * FROM gv_reminders WHERE giveaway_id = $1 ORDER BY send_at", [gid]),
  dueReminders: (nowIso) => q("SELECT * FROM gv_reminders WHERE status = 'scheduled' AND send_at <= $1 ORDER BY send_at LIMIT 20", [nowIso]),
  insertReminder: (r) => pgInsert("reminders", r),
  updateReminder: (id, p) => pgUpdate("reminders", id, p),
  deleteReminder: (id) => q("DELETE FROM gv_reminders WHERE id = $1", [id]),
  claimReminder: async (id) => (await q("UPDATE gv_reminders SET status = 'sending' WHERE id = $1 AND status = 'scheduled' RETURNING id", [id])).length > 0,

  insertMessage: (m) => pgInsert("messages", m),
  listMessages: (gid, limit = 200) => q("SELECT * FROM gv_messages WHERE giveaway_id = $1 ORDER BY created_at DESC LIMIT $2", [gid, limit]),
};

// ---------- Local JSON store (dev only) ----------
const FILE = path.join(process.cwd(), ".data", "dev.json");
let mem = null;
const TABLES = ["giveaways", "entries", "draws", "reminders", "messages"];
function load() {
  if (mem) return mem;
  try { mem = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { mem = {}; }
  for (const t of TABLES) mem[t] ||= [];
  return mem;
}
function save() {
  try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(mem, null, 2)); } catch {}
}
const clone = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
const now = () => new Date().toISOString();
const DEFAULTS = {
  giveaways: { description: "", prize: "", timezone: "America/New_York", opens_at: null, closes_at: null, draw_at: null, drawn_at: null, auto_draw: true, winners_count: 1, number_min: 1, number_max: 9999, allow_custom_number: true, self_entry: false, remove_winners: true, confirm_email: true, confirm_sms: true, announce_winners: true, archived: false },
  entries: { email: "", discord: "", phone: "", ticket_number: null, email_opt_in: false, sms_opt_in: false, source: "self", device_id: null },
  draws: { entry_id: null, ticket_number: null, pool: "[]", voided: false },
  reminders: { kind: "custom", audience: "all", channels: "email,sms", subject: "", status: "scheduled", sent_count: 0, failed_count: 0, sent_at: null, error: "" },
  messages: { reminder_id: null, entry_id: null, subject: "", error: "" },
};
const dupe = () => Object.assign(new Error("duplicate"), { code: "23505" });
function memInsert(table, row) {
  const m = load();
  if (table === "giveaways" && m.giveaways.some((x) => x.code === row.code)) throw dupe();
  if (table === "entries") {
    const same = m.entries.filter((x) => x.giveaway_id === row.giveaway_id);
    if (row.ticket_number != null && same.some((x) => x.ticket_number === row.ticket_number)) throw Object.assign(dupe(), { constraint: "gv_entries_ticket_uq" });
    if (row.email && same.some((x) => x.email && x.email.toLowerCase() === row.email.toLowerCase())) throw Object.assign(dupe(), { constraint: "gv_entries_email_uq" });
  }
  const r = { ...DEFAULTS[table], ...row, created_at: now() };
  if (table === "giveaways") r.updated_at = now();
  m[table].push(r);
  save();
  return clone(r);
}
function memUpdate(table, id, patch) {
  const r = load()[table].find((x) => x.id === id);
  if (!r) return;
  for (const k of pick(patch, COLS[table])) r[k] = patch[k];
  if (table === "giveaways") r.updated_at = now();
  save();
}
const byGid = (table, gid) => clone(load()[table].filter((x) => x.giveaway_id === gid));
const byTime = (k) => (a, b) => String(a[k] || "").localeCompare(String(b[k] || ""));

const memStore = {
  listGiveaways: async () => clone(load().giveaways).sort(byTime("created_at")).reverse(),
  getGiveaway: async (code) => clone(load().giveaways.find((g) => g.code === code)) || null,
  getGiveawayById: async (id) => clone(load().giveaways.find((g) => g.id === id)) || null,
  insertGiveaway: async (g) => memInsert("giveaways", g),
  updateGiveaway: async (id, p) => memUpdate("giveaways", id, p),
  deleteGiveaway: async (id) => {
    const m = load();
    m.giveaways = m.giveaways.filter((g) => g.id !== id);
    for (const t of TABLES.slice(1)) m[t] = m[t].filter((x) => x.giveaway_id !== id);
    save();
  },
  claimDraw: async (id) => {
    const g = load().giveaways.find((x) => x.id === id);
    if (!g || g.drawn_at) return false;
    g.drawn_at = now(); save();
    return true;
  },
  dueAutoDraws: async (nowIso) => clone(load().giveaways.filter((g) => g.kind === "raffle" && g.auto_draw && !g.drawn_at && !g.archived && g.draw_at && g.draw_at <= nowIso)),

  listEntries: async (gid) => byGid("entries", gid).sort(byTime("created_at")),
  countEntries: async (gid) => load().entries.filter((e) => e.giveaway_id === gid).length,
  getEntryByToken: async (t) => clone(load().entries.find((e) => e.token === t)) || null,
  insertEntry: async (e) => memInsert("entries", e),
  updateEntry: async (id, p) => memUpdate("entries", id, p),
  deleteEntry: async (id) => { const m = load(); m.entries = m.entries.filter((e) => e.id !== id); save(); },

  listDraws: async (gid) => byGid("draws", gid).sort(byTime("created_at")),
  insertDraw: async (d) => memInsert("draws", d),
  updateDraw: async (id, p) => memUpdate("draws", id, p),
  clearDraws: async (gid) => { const m = load(); m.draws = m.draws.filter((d) => d.giveaway_id !== gid); save(); },

  listReminders: async (gid) => byGid("reminders", gid).sort(byTime("send_at")),
  dueReminders: async (nowIso) => clone(load().reminders.filter((r) => r.status === "scheduled" && r.send_at <= nowIso)).sort(byTime("send_at")).slice(0, 20),
  insertReminder: async (r) => memInsert("reminders", r),
  updateReminder: async (id, p) => memUpdate("reminders", id, p),
  deleteReminder: async (id) => { const m = load(); m.reminders = m.reminders.filter((r) => r.id !== id); save(); },
  claimReminder: async (id) => {
    const r = load().reminders.find((x) => x.id === id);
    if (!r || r.status !== "scheduled") return false;
    r.status = "sending"; save();
    return true;
  },

  insertMessage: async (m) => memInsert("messages", m),
  listMessages: async (gid, limit = 200) => byGid("messages", gid).sort(byTime("created_at")).reverse().slice(0, limit),
};

export const store = hasDb() ? pgStore : memStore;
