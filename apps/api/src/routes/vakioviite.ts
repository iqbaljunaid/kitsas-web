/**
 * Vakioviite-reitti — vakioviitteet (standing reference numbers)
 * GET  /vakioviite
 * POST /vakioviite
 * DELETE /vakioviite/:viite
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { vakioviite } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { Oikeus } from "@kitsas/domain";

export const vakioviiteRoutes: FastifyPluginAsync = async (server) => {
  const luku = await vaatiKirjanpitoOikeus(Oikeus.TOSITE_SELAUS);
  const kirjoitus = await vaatiKirjanpitoOikeus(Oikeus.TOSITE_MUOKKAUS);

  server.get("/vakioviite", { preHandler: luku }, async () => {
    return db.select().from(vakioviite).orderBy(vakioviite.viite);
  });

  server.post("/vakioviite", { preHandler: kirjoitus }, async (request, reply) => {
    const body = request.body as {
      viite: number;
      tili?: number;
      kohdennus?: number;
      otsikko?: string;
      alkaen?: string;
      paattyen?: string;
    };
    const [uusi] = await db.insert(vakioviite).values(body).returning();
    return reply.status(201).send(uusi);
  });

  server.delete<{ Params: { viite: string } }>(
    "/vakioviite/:viite",
    { preHandler: kirjoitus },
    async (request, reply) => {
      await db
        .delete(vakioviite)
        .where(eq(vakioviite.viite, parseInt(request.params.viite, 10)));
      return reply.status(204).send();
    }
  );
};
