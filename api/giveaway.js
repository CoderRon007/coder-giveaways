import { route, deviceId } from "./_lib/http.js";
import { getGiveawayOr404 } from "./_lib/service.js";
import { publicView, maybeTick } from "./_lib/engine.js";

export default route({
  GET: async ({ req, query }) => {
    await maybeTick(req);
    const g = await getGiveawayOr404(query.code);
    if (g.archived) return { archived: true, giveaway: { code: g.code, title: g.title, kind: g.kind } };
    return publicView(g, deviceId(req));
  },
});
