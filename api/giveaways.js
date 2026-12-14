import { route, requireAdmin, isAdmin } from "./_lib/http.js";
import { createGiveaway } from "./_lib/service.js";
import { listView, maybeTick } from "./_lib/engine.js";

export default route({
  // Public list of active giveaways; ?all=1 returns everything for the admin.
  GET: async ({ req, query }) => {
    await maybeTick(req);
    return { giveaways: await listView(isAdmin(req) && query.all === "1") };
  },
  POST: async ({ req, body }) => {
    requireAdmin(req);
    return { giveaway: await createGiveaway(body) };
  },
});
