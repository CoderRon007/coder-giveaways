// Seed demo giveaways. BASE=http://localhost:3003 node scripts/seed.js
const BASE = process.env.BASE || "http://localhost:3000";
const PW = process.env.ADMIN_PASSWORD || "giveaways";
const j = async (path, body, token) => (await fetch(BASE + path, { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", "X-Device-Id": "seeddevice" + Math.random().toString(36).slice(2, 8), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined })).json();
const { token } = await j("/api/login", { password: PW });
const at = (h) => new Date(Date.now() + h * 3600e3).toISOString();
const r = (await j("/api/giveaways", { kind: "raffle", title: "Holiday Coder Hoodie Raffle", prize: "Limited-edition Coder hoodie", description: "Open to the Coder community. One ticket per person. Winner is announced live on Discord.", draw_at: at(74), closes_at: at(72), winners_count: 1, number_min: 1, number_max: 9999, timezone: "America/New_York" }, token)).giveaway;
const people = [["Ada Lovelace", "ada", "+15551230001"], ["Linus Torvalds", "linus"], ["Grace Hopper", "grace", "+15551230002"], ["Margaret Hamilton", "margaret"], ["Ken Thompson", "ken"], ["Barbara Liskov", "barbara", "+15551230003"], ["Dennis Ritchie", "dennis"], ["Radia Perlman", "radia"]];
for (const [i, [name, h, phone]] of people.entries()) await j("/api/enter", { code: r.code, name, email: `${h}@example.com`, discord: h, phone, sms_opt_in: Boolean(phone), ...(i % 3 === 0 ? { ticket_number: 1000 + i * 111 } : {}) });
await j("/api/admin", { code: r.code, action: "add_preset", preset: "live_now" }, token);
const w = (await j("/api/giveaways", { kind: "wheel", title: "KubeCon Booth Swag Spin", prize: "Coder swag pack", self_entry: true, remove_winners: true }, token)).giveaway;
await j("/api/admin", { code: w.code, action: "bulk_add", text: ["Ada Lovelace, ada@example.com, ada", "Linus Torvalds, , linus", "Grace Hopper, grace@example.com", "Margaret Hamilton", "Ken Thompson", "Barbara Liskov", "Dennis Ritchie", "Radia Perlman", "Alan Turing", "Frances Allen", "John Carmack", "Katherine Johnson"].join("\n") }, token);
const d = (await j("/api/giveaways", { kind: "raffle", title: "Community Call Raffle", prize: "$50 swag credit", draw_at: at(0.003), default_reminders: false }, token)).giveaway;
for (const [name, h] of people.slice(0, 5)) await j("/api/enter", { code: d.code, name, email: `${h}@example.com` });
console.log(JSON.stringify({ raffle: r.code, wheel: w.code, drawn: d.code }));
