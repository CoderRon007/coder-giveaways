import { route, baseUrl, HttpError } from "./_lib/http.js";
import { runDue } from "./_lib/engine.js";

// Vercel Cron calls this every minute (see vercel.json). Sends due reminders and runs auto-draws.
export default route({
  GET: async ({ req }) => {
    const secret = process.env.CRON_SECRET;
    if (secret && req.headers.authorization !== `Bearer ${secret}`) throw new HttpError(401, "Unauthorized");
    await runDue(baseUrl(req));
    return { ok: true, at: new Date().toISOString() };
  },
});
