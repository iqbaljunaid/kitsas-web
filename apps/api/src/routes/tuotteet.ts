import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { tuote } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { Oikeus } from "@kitsas/domain";

export const tuotteetRoutes: FastifyPluginAsync = async (server) => {
  const luku = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.LASKU_SELAUS) };
  const kirjoitus = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.TUOTTEET) };

  server.get("/tuotteet", luku, async () => {
    return db.select().from(tuote).orderBy(tuote.nimike);
  });

  server.post("/tuotteet", kirjoitus, async (request, reply) => {
    const body = request.body as { nimike: string; json?: string };
    const [uusi] = await db.insert(tuote).values(body).returning();
    return reply.status(201).send(uusi);
  });

  server.put<{ Params: { id: string } }>(
    "/tuotteet/:id",
    kirjoitus,
    async (request) => {
      const id = parseInt(request.params.id, 10);
      const body = request.body as { nimike?: string; json?: string };
      await db.update(tuote).set(body).where(eq(tuote.id, id));
      return { id };
    }
  );

  server.delete<{ Params: { id: string } }>(
    "/tuotteet/:id",
    kirjoitus,
    async (request, reply) => {
      await db
        .delete(tuote)
        .where(eq(tuote.id, parseInt(request.params.id, 10)));
      return reply.status(204).send();
    }
  );
};
