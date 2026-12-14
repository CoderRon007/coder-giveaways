const DEVICE_KEY = "gv.device";
const TOKEN_KEY = "gv.adminToken";

function randomId() {
  if (window.crypto?.randomUUID) return crypto.randomUUID().replace(/-/g, "");
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
}

export function deviceId() {
  let d = localStorage.getItem(DEVICE_KEY);
  if (!d) {
    d = randomId();
    localStorage.setItem(DEVICE_KEY, d);
  }
  return d;
}

export const adminToken = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function api(path, { method = "GET", body, admin = false } = {}) {
  const headers = { "X-Device-Id": deviceId() };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const t = adminToken.get();
  if (admin && t) headers.Authorization = `Bearer ${t}`;
  let res;
  try {
    res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store" });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || `Request failed (${res.status})`);
  return data;
}

export const enc = encodeURIComponent;
