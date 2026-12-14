// Local dev/preview server: runs the /api functions (same handlers Vercel uses) + Vite,
// and ticks the scheduler every 20s (Vercel Cron does this in production).
import express from "express";
import path from "node:path";

const PORT = Number(process.env.PORT || 3000);
const prod = process.env.NODE_ENV === "production";
const app = express();
app.use(express.json({ limit: "200kb" }));

for (const name of ["login", "giveaways", "giveaway", "enter", "ticket", "admin", "cron"]) {
  const mod = await import(`./api/${name}.js`);
  app.all(`/api/${name}`, (req, res) => mod.default(req, res));
}

if (prod) {
  const dist = path.resolve("dist");
  app.use(express.static(dist));
  app.get("*", (_req, res) => res.sendFile(path.join(dist, "index.html")));
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({ server: { middlewareMode: true, allowedHosts: true, hmr: false }, appType: "spa" });
  app.use(vite.middlewares);
}

const { runDue } = await import("./api/_lib/engine.js");
setInterval(() => runDue(process.env.PUBLIC_URL || `http://localhost:${PORT}`).catch((e) => console.error(e)), 20000);

app.listen(PORT, "0.0.0.0", () => {
  const db = process.env.DATABASE_URL || process.env.POSTGRES_URL ? "Postgres" : "local file store (.data/dev.json)";
  console.log(`Giveaways on http://localhost:${PORT} (${prod ? "production build" : "dev"}, ${db})`);
  if (!process.env.ADMIN_PASSWORD) console.log("Admin password (dev default): giveaways");
});
