import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { kohdennus } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { Oikeus } from "@kitsas/domain";

export const kohdennusRoutes: FastifyPluginAsync = async (server) => {
  const luku = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.TOSITE_SELAUS) };
  const kirjoitus = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.PERUSASETUKSET) };

  server.get("/kohdennus", luku, async () => {
    return db.select().from(kohdennus).orderBy(kohdennus.id);
  });

  server.post("/kohdennus", kirjoitus, async (request, reply) => {
    const body = request.body as {
      tyyppi: number;
      kuuluu?: number;
      json?: string;
    };
    const [uusi] = await db.insert(kohdennus).values(body).returning();
    return reply.status(201).send(uusi);
  });

  server.put<{ Params: { id: string } }>(
    "/kohdennus/:id",
    kirjoitus,
    async (request) => {
      const id = parseInt(request.params.id, 10);
      const body = request.body as { json?: string };
      await db.update(kohdennus).set(body).where(eq(kohdennus.id, id));
      return { id };
    }
  );

  server.delete<{ Params: { id: string } }>(
    "/kohdennus/:id",
    kirjoitus,
    async (request, reply) => {
      await db
        .delete(kohdennus)
        .where(eq(kohdennus.id, parseInt(request.params.id, 10)));
      return reply.status(204).send();
    }
  );
};
