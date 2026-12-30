import { FamilyEventsQuery, SetEventAnswers, Uuid } from "@sm/contracts";
import { Hono } from "hono";
import type { AppEnv } from "../context.js";
import { asCaller } from "../db/as-user.js";
import { familyEvents, needsYou, setEventAnswers } from "../db/queries/family.js";
import type { AppDeps } from "../deps.js";
import { parseJson, parseWith } from "../middleware/errors.js";

/** contracts/api.md (015, 016): the signed-in adult's family events and Needs you. Profile gate only: the caller's own children decide the rows. */
export function familyRoutes(deps: AppDeps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.get("/family/events", async (c) => {
    const q = parseWith(FamilyEventsQuery, c.req.query());
    return c.json(await asCaller(deps.sql, c, (tx) => familyEvents(tx, q)));
  });

  // 146: a guardian's Going / Not going. The command decides who and when; its refusals map by SQLSTATE.
  app.put("/family/events/:eventId/answers", async (c) => {
    const eventId = parseWith(Uuid, c.req.param("eventId"));
    const body = await parseJson(c, SetEventAnswers);
    await asCaller(deps.sql, c, (tx) => setEventAnswers(tx, eventId, body));
    return c.body(null, 204);
  });

  // 016: what waits on the caller (acceptances to confirm, open sign-ups); the caller's own children decide the rows.
  app.get("/family/needs-you", async (c) =>
    c.json(await asCaller(deps.sql, c, (tx) => needsYou(tx))),
  );

  return app;
}
