import crypto from "node:crypto";
import { hasDb } from "./store.js";

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function readJson(req) {
  if (req.body && typeof req.body === "object") return Promise.resolve(req.body);
  if (typeof req.body === "string") { try { return Promise.resolve(JSON.parse(req.body)); } catch { return Promise.resolve({}); } }
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => { data += c; if (data.length > 200000) req.destroy(); });
    req.on("end", () => { try { resolve(JSON.parse(data || "{}")); } catch { resolve({}); } });
    req.on("error", () => resolve({}));
  });
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

// Wrap a { GET, POST, ... } map into a Vercel/Express compatible handler.
export function route(methods) {
  return async (req, res) => {
    try {
      if (process.env.VERCEL && !hasDb()) throw new HttpError(503, "Database not configured: add Neon Postgres in Vercel Storage and redeploy.");
      const fn = methods[req.method];
      if (!fn) throw new HttpError(405, "Method not allowed");
      const url = new URL(req.url, "http://local");
      const query = Object.fromEntries(url.searchParams);
      const body = req.method === "GET" || req.method === "HEAD" ? {} : await readJson(req);
      const result = await fn({ req, query, body: body || {} });
      send(res, 200, result ?? { ok: true });
    } catch (e) {
      const status = e.status || 500;
      if (status >= 500) console.error(e);
      send(res, status, { error: e.status ? e.message : "Server error" });
    }
  };
}

export function deviceId(req) {
  const d = String(req.headers["x-device-id"] || "");
  return /^[A-Za-z0-9_-]{8,64}$/.test(d) ? d : null;
}

export function baseUrl(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, "");
  if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  const host = req?.headers?.["x-forwarded-host"] || req?.headers?.host;
  if (host) return `${req.headers["x-forwarded-proto"] || "https"}://${host}`;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

const DEV_PASSWORD = "giveaways";
function adminPassword() {
  const p = process.env.ADMIN_PASSWORD || "";
  if (p) return p;
  return process.env.VERCEL ? "" : DEV_PASSWORD;
}
const tokenFor = (password) => crypto.createHmac("sha256", password).update("coder-giveaways-admin-v1").digest("base64url");
function safeEqual(a, b) {
  const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
export function login(password) {
  const p = adminPassword();
  if (!p) throw new HttpError(503, "ADMIN_PASSWORD is not set on the server.");
  if (process.env.VERCEL && p.length < 12) throw new HttpError(503, "ADMIN_PASSWORD must be at least 12 characters.");
  if (!safeEqual(password || "", p)) throw new HttpError(401, "Wrong password");
  return tokenFor(p);
}
export function isAdmin(req) {
  const p = adminPassword();
  if (!p) return false;
  const h = String(req.headers.authorization || "");
  const t = h.startsWith("Bearer ") ? h.slice(7) : "";
  return Boolean(t) && safeEqual(t, tokenFor(p));
}
export function requireAdmin(req) {
  if (!isAdmin(req)) throw new HttpError(401, "Admin sign-in required");
}
