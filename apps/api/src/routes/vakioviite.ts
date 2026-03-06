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
import { vaatiKirjautuminen } from "../auth/middleware.js";

export const vakioviiteRoutes: FastifyPluginAsync = async (server) => {
  const auth = { preHandler: vaatiKirjautuminen };

  server.get("/vakioviite", auth, async () => {
    return db.select().from(vakioviite).orderBy(vakioviite.viite);
  });

  server.post("/vakioviite", auth, async (request, reply) => {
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
    auth,
    async (request, reply) => {
      await db
        .delete(vakioviite)
        .where(eq(vakioviite.viite, parseInt(request.params.viite, 10)));
      return reply.status(204).send();
    }
  );
};
