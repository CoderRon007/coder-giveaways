// End-to-end API test. BASE=http://localhost:3003 ADMIN_PASSWORD=giveaways node scripts/api-test.js
const BASE = process.env.BASE || "http://localhost:3000";
const PW = process.env.ADMIN_PASSWORD || "giveaways";
let token = ""; let fails = 0;
const dev = "testdevice" + Math.random().toString(36).slice(2, 10);
async function call(path, { method = "GET", body, admin = false } = {}) {
  const headers = { "Content-Type": "application/json", "X-Device-Id": dev };
  if (admin) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}
function ok(cond, msg, extra) { console.log(`${cond ? "PASS" : "FAIL"} ${msg}`); if (!cond) { fails++; if (extra) console.log("   ", JSON.stringify(extra).slice(0, 400)); } }
const adm = (code, action, extra = {}) => call("/api/admin", { method: "POST", admin: true, body: { code, action, ...extra } });

ok((await call("/api/login", { method: "POST", body: { password: "nope" } })).status === 401, "wrong password rejected");
token = (await call("/api/login", { method: "POST", body: { password: PW } })).data.token;
ok(Boolean(token), "admin login");

// Raffle
const draw = new Date(Date.now() + 3 * 86400e3).toISOString();
let r = await call("/api/giveaways", { method: "POST", admin: true, body: { kind: "raffle", title: "Test Raffle", prize: "Hoodie", draw_at: draw, number_min: 1, number_max: 999, timezone: "America/New_York" } });
ok(r.status === 200 && r.data.giveaway.code, "create raffle", r.data);
const code = r.data.giveaway.code;
r = await call(`/api/admin?code=${code}`, { admin: true });
ok(r.data.reminders.length === 2, "default reminders scheduled (1 day + 1 hour)", r.data.reminders);
r = await call("/api/enter", { method: "POST", body: { code, name: "Ada Lovelace", email: "ada@example.com", phone: "(555) 123-4567", sms_opt_in: true } });
ok(r.status === 200 && /^\d{3}$/.test(r.data.entry.ticket), "auto ticket generated", r.data);
ok(r.data.confirmations.email && r.data.confirmations.sms, "confirmation email + sms", r.data);
const adaToken = r.data.entry.token;
r = await call(`/api/enter?code=${code}&number=42`);
ok(r.data.available === true && r.data.ticket === "042", "number 42 available", r.data);
r = await call("/api/enter", { method: "POST", body: { code, name: "Linus T", email: "linus@example.com", ticket_number: 42 } });
ok(r.status === 200 && r.data.entry.ticket === "042", "custom number 42", r.data);
r = await call("/api/enter", { method: "POST", body: { code, name: "Grace H", email: "grace@example.com", ticket_number: 42 } });
ok(r.status === 409, "duplicate number rejected", r.data);
r = await call("/api/enter", { method: "POST", body: { code, name: "Ada Again", email: "ADA@example.com" } });
ok(r.status === 409, "duplicate email rejected", r.data);
r = await call("/api/enter", { method: "POST", body: { code, name: "No Email" } });
ok(r.status === 400, "email required for raffle", r.data);
r = await call("/api/enter", { method: "POST", body: { code, name: "Bad Num", email: "b@example.com", ticket_number: 5000 } });
ok(r.status === 400, "out-of-range number rejected", r.data);
r = await call(`/api/giveaway?code=${code}`);
ok(r.data.entry_count === 2 && r.data.mine.length === 2 && r.data.giveaway.phase === "open", "public view + my tickets", r.data);
r = await call(`/api/ticket?token=${adaToken}`);
ok(r.status === 200 && r.data.entry.name === "Ada Lovelace", "ticket page data", r.data);

r = await adm(code, "add_reminder", { send_at: new Date(Date.now() + 3600e3).toISOString(), channels: "email,sms", subject: "Hey {first_name}", body: "Ticket #{ticket} for {title}, draw {draw_time}" });
const custom = r.data.reminders.find((x) => x.kind === "custom");
ok(Boolean(custom), "custom reminder scheduled", r.data);
r = await adm(code, "send_now", { id: custom.id });
const sent = r.data.reminders.find((x) => x.id === custom.id);
ok(sent.status === "sent" && sent.sent_count === 3, "send now: 2 emails + 1 sms", sent);
const msg = r.data.messages.find((m) => m.reminder_id === custom.id && m.channel === "email" && m.recipient === "ada@example.com");
ok(msg && msg.subject === "Hey Ada" && /Ticket #\d{3} for Test Raffle, draw .*E[SD]T/.test(msg.body), "template filled", msg);
r = await adm(code, "add_preset", { preset: "live_now" });
ok(r.data.reminders.some((x) => x.kind === "live_now"), "preset added");
r = await adm(code, "test_message", { channel: "sms", to: "555 222 3333" });
ok(r.status === 200 && r.data.status === "logged", "test sms logged (no provider)", r.data);

await call(`/api/ticket`, { method: "POST", body: { token: adaToken, action: "unsubscribe" } });
r = await call(`/api/ticket?token=${adaToken}`);
ok(!r.data.entry.email_opt_in && !r.data.entry.sms_opt_in, "unsubscribe turns off reminders", r.data.entry);

r = await adm(code, "draw");
ok(r.status === 200 && r.data.giveaway.phase === "drawn" && r.data.draws.length === 1, "draw winner", r.data);
ok(r.data.messages.some((m) => m.kind === "winner"), "winner message sent", r.data.messages.map((m) => m.kind));
r = await adm(code, "draw");
ok(r.status === 409, "double draw blocked", r.data);
const first = r.status === 409 ? (await call(`/api/admin?code=${code}`, { admin: true })).data.draws[0] : null;
r = await adm(code, "redraw", { id: first.id });
ok(r.status === 200 && r.data.draws.filter((d) => !d.voided).length === 1 && r.data.draws.find((d) => !d.voided).entry_id !== first.entry_id, "redraw picks someone else", r.data.draws);
r = await call(`/api/giveaway?code=${code}`);
ok(r.data.winners.length === 1 && /#?\d{3}/.test(r.data.winners[0].ticket), "public winner shown", r.data.winners);
r = await call("/api/enter", { method: "POST", body: { code, name: "Late", email: "late@example.com" } });
ok(r.status === 400, "no entries after draw", r.data);

// Auto-draw
r = await call("/api/giveaways", { method: "POST", admin: true, body: { kind: "raffle", title: "Auto", draw_at: new Date(Date.now() + 1500).toISOString(), default_reminders: false } });
const auto = r.data.giveaway.code;
await call("/api/enter", { method: "POST", body: { code: auto, name: "Solo", email: "solo@example.com" } });
await new Promise((res) => setTimeout(res, 2500));
await call("/api/cron");
r = await call(`/api/giveaway?code=${auto}`);
ok(r.data.giveaway.phase === "drawn" && r.data.winners[0]?.name === "Solo", "auto-draw at announced time", r.data);

// Wheel
r = await call("/api/giveaways", { method: "POST", admin: true, body: { kind: "wheel", title: "Booth Spin", self_entry: true } });
const wheel = r.data.giveaway.code;
r = await adm(wheel, "bulk_add", { text: "Name, Email, Discord\nAda, ada@x.com, ada_dev\nLinus\tlinus@x.com\tlinus\nGrace,,gracehopper\nAda, ada@x.com" });
ok(r.data.added === 3 && r.data.skipped.length === 1, "bulk add (header skipped, dup skipped)", r.data);
r = await call("/api/enter", { method: "POST", body: { code: wheel, name: "Self Joiner", discord: "selfie" } });
ok(r.status === 200, "self entry on wheel", r.data);
const seen = new Set();
for (let i = 0; i < 4; i++) { r = await adm(wheel, "spin"); ok(r.status === 200 && !seen.has(r.data.spin.entry_id), `spin ${i + 1} picks a new winner`, r.data); seen.add(r.data.spin?.entry_id); }
r = await adm(wheel, "spin");
ok(r.status === 400, "no one left after all won", r.data);
r = await call(`/api/giveaway?code=${wheel}`);
ok(r.data.spins.length === 4 && r.data.last_spin.pool.length === 1 && !("email" in r.data.entries[0]), "public wheel view hides emails", r.data);
await adm(wheel, "reset_spins");
await adm(wheel, "delete");
r = await call(`/api/giveaway?code=${wheel}`);
ok(r.status === 404, "delete giveaway");

console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED");
process.exit(fails ? 1 : 0);
