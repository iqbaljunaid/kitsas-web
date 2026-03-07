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
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { Oikeus } from "@kitsas/domain";

export const tilikaudetRoutes: FastifyPluginAsync = async (server) => {
  const luku = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.TOSITE_SELAUS) };
  const kirjoitus = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.PERUSASETUKSET) };

  server.get("/tilikaudet", luku, async () => {
    return db.select().from(tilikausi).orderBy(tilikausi.alkaa);
  });

  server.post("/tilikaudet", kirjoitus, async (request, reply) => {
    const body = request.body as { alkaa: string; loppuu: string; json?: string };
    const [uusi] = await db.insert(tilikausi).values(body).returning();
    return reply.status(201).send(uusi);
  });

  server.put<{ Params: { alkaa: string } }>(
    "/tilikaudet/:alkaa",
    kirjoitus,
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
