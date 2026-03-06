/**
 * Tilit-reitti — tilikartta
 * GET  /tilit          — kaikki tilit
 * GET  /tilit/:numero  — yksittäinen tili
 * PUT  /tilit/:numero  — päivitä tili (esim. ota käyttöön / piilota)
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { tili, otsikko } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { vaatiKirjautuminen } from "../auth/middleware.js";

export const tilitRoutes: FastifyPluginAsync = async (server) => {
  const auth = { preHandler: vaatiKirjautuminen };

  server.get("/tilit", auth, async () => {
    const tilit = await db.select().from(tili).orderBy(tili.numero);
    const otsikot = await db.select().from(otsikko).orderBy(otsikko.numero);
    return { tilit, otsikot };
  });

  server.get<{ Params: { numero: string } }>(
    "/tilit/:numero",
    auth,
    async (request, reply) => {
      const numero = parseInt(request.params.numero, 10);
      const [t] = await db.select().from(tili).where(eq(tili.numero, numero));
      if (!t) return reply.status(404).send({ virhe: "Tiliä ei löydy" });
      return t;
    }
  );

  server.put<{ Params: { numero: string } }>(
    "/tilit/:numero",
    auth,
    async (request, reply) => {
      const numero = parseInt(request.params.numero, 10);
      const body = request.body as { json?: string };
      await db
        .update(tili)
        .set({ json: body.json })
        .where(eq(tili.numero, numero));
      return { numero };
    }
  );
};
