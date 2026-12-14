// Email (Resend) + SMS (Twilio). Without credentials, messages are logged to the outbox only
// (status "logged") so the whole flow can be tested before keys are added.
export const APP_NAME = process.env.APP_NAME || "Coder Community Giveaways";

export function providers() {
  const env = process.env;
  return {
    email: env.RESEND_API_KEY && env.EMAIL_FROM ? { name: "Resend", from: env.EMAIL_FROM } : null,
    sms: env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && (env.TWILIO_FROM || env.TWILIO_MESSAGING_SERVICE_SID) ? { name: "Twilio" } : null,
  };
}

export function normalizePhone(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  const digits = s.replace(/[^\d]/g, "");
  if (s.startsWith("+")) return digits.length >= 8 && digits.length <= 15 ? "+" + digits : null;
  if (digits.length === 10) return "+1" + digits; // US/Canada default
  if (digits.length === 11 && digits.startsWith("1")) return "+" + digits;
  return null;
}

export const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s || ""));

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function fill(template, vars) {
  return String(template || "").replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
}

function emailHtml({ body, cta, ctaUrl, unsubscribeUrl }) {
  const paras = esc(body).split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px;line-height:1.55">${p.replace(/\n/g, "<br>")}</p>`).join("");
  return `<!doctype html><html><body style="margin:0;background:#fbf8f8;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#090b0b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fbf8f8;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #ece4e3;border-radius:14px">
<tr><td style="padding:22px 26px 0;font-family:Menlo,monospace;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#6b6b6b">Coder &middot; ${esc(APP_NAME)}</td></tr>
<tr><td style="padding:18px 26px 8px;font-size:16px">${paras}</td></tr>
${ctaUrl ? `<tr><td style="padding:0 26px 24px"><a href="${esc(ctaUrl)}" style="display:inline-block;background:#090b0b;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:600">${esc(cta || "Open")}</a></td></tr>` : ""}
</table>
<p style="font-size:12px;color:#8a8a8a;margin:14px 0 0">${unsubscribeUrl ? `<a href="${esc(unsubscribeUrl)}" style="color:#8a8a8a">Stop reminders for this giveaway</a> &middot; ` : ""}Powered by <a href="https://coder.com" style="color:#8a8a8a">Coder</a></p>
</td></tr></table></body></html>`;
}

async function sendEmail({ to, subject, body, cta, ctaUrl, unsubscribeUrl }) {
  const p = providers().email;
  if (!p) return { status: "logged" };
  const headers = { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" };
  const payload = { from: p.from, to: [to], subject, text: body + (ctaUrl ? `\n\n${ctaUrl}` : "") + (unsubscribeUrl ? `\n\nStop reminders: ${unsubscribeUrl}` : ""), html: emailHtml({ body, cta, ctaUrl, unsubscribeUrl }) };
  if (process.env.EMAIL_REPLY_TO) payload.reply_to = process.env.EMAIL_REPLY_TO;
  if (unsubscribeUrl) payload.headers = { "List-Unsubscribe": `<${unsubscribeUrl}>` };
  const res = await fetch("https://api.resend.com/emails", { method: "POST", headers, body: JSON.stringify(payload) });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return { status: "sent" };
}

async function sendSms({ to, body }) {
  const p = providers().sms;
  if (!p) return { status: "logged" };
  const env = process.env;
  const form = new URLSearchParams({ To: to, Body: body });
  if (env.TWILIO_MESSAGING_SERVICE_SID) form.set("MessagingServiceSid", env.TWILIO_MESSAGING_SERVICE_SID);
  else form.set("From", env.TWILIO_FROM);
  const auth = Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString("base64");
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
    method: "POST", headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" }, body: form,
  });
  if (!res.ok) throw new Error(`Twilio ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return { status: "sent" };
}

// Send one message on one channel and return { status, error }. Never throws.
export async function deliver(channel, msg) {
  try {
    return channel === "sms" ? await sendSms(msg) : await sendEmail(msg);
  } catch (e) {
    return { status: "failed", error: String(e.message || e).slice(0, 300) };
  }
}
