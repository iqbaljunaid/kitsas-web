/**
 * Tilikaudet-reitti
 * GET  /tilikaudet         — lista kaikista tilikausista
 * POST /tilikaudet         — uusi tilikausi
 * PUT  /tilikaudet/:alkaa  — päivitä tilikauden tiedot
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { tilikausi } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { vaatiKirjautuminen } from "../auth/middleware.js";

export const tilikaudetRoutes: FastifyPluginAsync = async (server) => {
  const auth = { preHandler: vaatiKirjautuminen };

  server.get("/tilikaudet", auth, async () => {
    return db.select().from(tilikausi).orderBy(tilikausi.alkaa);
  });

  server.post("/tilikaudet", auth, async (request, reply) => {
    const body = request.body as { alkaa: string; loppuu: string; json?: string };
    const [uusi] = await db.insert(tilikausi).values(body).returning();
    return reply.status(201).send(uusi);
  });

  server.put<{ Params: { alkaa: string } }>(
    "/tilikaudet/:alkaa",
    auth,
    async (request, reply) => {
      const body = request.body as { loppuu?: string; json?: string };
      await db
        .update(tilikausi)
        .set(body)
        .where(eq(tilikausi.alkaa, request.params.alkaa));
      return { alkaa: request.params.alkaa };
    }
  );
};
