import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { ryhma, kumppaniRyhmassa } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { Oikeus } from "@kitsas/domain";

export const ryhmatRoutes: FastifyPluginAsync = async (server) => {
  const luku = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.LASKU_SELAUS) };
  const kirjoitus = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.RYHMAT) };

  server.get("/ryhmat", luku, async () => {
    return db.select().from(ryhma).orderBy(ryhma.nimi);
  });

  server.post("/ryhmat", kirjoitus, async (request, reply) => {
    const body = request.body as { nimi: string; json?: string };
    const [uusi] = await db.insert(ryhma).values(body).returning();
    return reply.status(201).send(uusi);
  });

  server.delete<{ Params: { id: string } }>(
    "/ryhmat/:id",
    kirjoitus,
    async (request, reply) => {
      await db.delete(ryhma).where(eq(ryhma.id, parseInt(request.params.id, 10)));
      return reply.status(204).send();
    }
  );
};
