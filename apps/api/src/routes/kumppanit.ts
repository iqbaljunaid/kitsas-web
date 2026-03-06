/**
 * Kumppanit-reitti — asiakkaat ja toimittajat
 * GET    /kumppanit        — lista (haku: ?haku=nimi)
 * GET    /kumppanit/:id    — yksittäinen kumppani
 * POST   /kumppanit        — uusi kumppani
 * PUT    /kumppanit/:id    — päivitä kumppani
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { kumppani } from "../db/schema.js";
import { eq, like, sql } from "drizzle-orm";
import { vaatiKirjautuminen } from "../auth/middleware.js";

export const kumppanitRoutes: FastifyPluginAsync = async (server) => {
  const auth = { preHandler: vaatiKirjautuminen };

  server.get("/kumppanit", auth, async (request) => {
    const q = (request.query as { haku?: string }).haku;
    if (q) {
      return db
        .select()
        .from(kumppani)
        .where(like(kumppani.nimi, `%${q}%`))
        .limit(50);
    }
    return db.select().from(kumppani).orderBy(kumppani.nimi).limit(200);
  });

  server.get<{ Params: { id: string } }>(
    "/kumppanit/:id",
    auth,
    async (request, reply) => {
      const [k] = await db
        .select()
        .from(kumppani)
        .where(eq(kumppani.id, parseInt(request.params.id, 10)));
      if (!k) return reply.status(404).send({ virhe: "Kumppania ei löydy" });
      return k;
    }
  );

  server.post("/kumppanit", auth, async (request, reply) => {
    const body = request.body as {
      nimi: string;
      alvtunnus?: string;
      json?: string;
    };
    const [uusi] = await db.insert(kumppani).values(body).returning();
    return reply.status(201).send(uusi);
  });

  server.put<{ Params: { id: string } }>(
    "/kumppanit/:id",
    auth,
    async (request) => {
      const id = parseInt(request.params.id, 10);
      const body = request.body as {
        nimi?: string;
        alvtunnus?: string;
        json?: string;
      };
      await db.update(kumppani).set(body).where(eq(kumppani.id, id));
      return { id };
    }
  );
};
