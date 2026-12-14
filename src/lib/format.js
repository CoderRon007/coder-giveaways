export const browserTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York";

export function fmtDate(iso, opts = {}) {
  if (!iso) return "TBA";
  return new Date(iso).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", ...opts });
}
export const fmtDateTz = (iso) => fmtDate(iso, { timeZoneName: "short" });

export function toLocalInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);

export const portalUrl = (code) => `${window.location.origin}/g/${code}`;
export const PHASE_LABEL = { upcoming: "Opens soon", open: "Open", closed: "Entries closed", drawn: "Winner drawn", archived: "Archived" };
export const KIND_LABEL = { wheel: "Spin the wheel", raffle: "Raffle" };

export function relTime(iso, now = Date.now()) {
  const s = Math.round((Date.parse(iso) - now) / 1000);
  const a = Math.abs(s);
  const unit = a < 3600 ? [Math.round(a / 60), "min"] : a < 86400 ? [Math.round(a / 3600), "hr"] : [Math.round(a / 86400), "day"];
  const txt = `${unit[0]} ${unit[1]}${unit[0] === 1 ? "" : "s"}`;
  return a < 60 ? "now" : s > 0 ? `in ${txt}` : `${txt} ago`;
}

export function downloadFile(name, text, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function toCsv(rows, cols) {
  const q = (v) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [cols.map((c) => q(c[0])).join(","), ...rows.map((r) => cols.map((c) => q(typeof c[1] === "function" ? c[1](r) : r[c[1]])).join(","))].join("\n");
}

// Calendar file for the draw time.
export function icsFor({ title, start, url, details = "" }) {
  const d = (iso) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const end = new Date(Date.parse(start) + 30 * 60000).toISOString();
  const esc = (s) => String(s).replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Coder//Giveaways//EN", "BEGIN:VEVENT", `UID:${d(start)}-${Math.random().toString(36).slice(2)}@coder-giveaways`, `DTSTAMP:${d(new Date().toISOString())}`, `DTSTART:${d(start)}`, `DTEND:${d(end)}`, `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(details + (url ? `\n${url}` : ""))}`, url ? `URL:${url}` : "", "END:VEVENT", "END:VCALENDAR"].filter(Boolean).join("\r\n");
}

export const maskEmail = (e) => (e ? e.replace(/^(.)(.*)(@.*)$/, (m, a, b, c) => a + "•".repeat(Math.min(b.length, 6)) + c) : "");
