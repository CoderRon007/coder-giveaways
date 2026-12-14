import { route, login } from "./_lib/http.js";

export default route({
  POST: async ({ body }) => ({ token: login(body.password) }),
});
