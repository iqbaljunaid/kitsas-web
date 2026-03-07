/**
 * Kumppanit-reitti — asiakkaat ja toimittajat
 * GET    /kumppanit        — lista (haku: ?haku=nimi)
 * GET    /kumppanit/:id    — yksittäinen kumppani
 * POST   /kumppanit        — uusi kumppani
 * PUT    /kumppanit/:id    — päivitä kumppani
 * DELETE /kumppanit/:id    — poista kumppani (409 jos viitattu)
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { kumppani, tosite, vienti } from "../db/schema.js";
import { eq, like, sql } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { Oikeus } from "@kitsas/domain";

export const kumppanitRoutes: FastifyPluginAsync = async (server) => {
  const luku = await vaatiKirjanpitoOikeus(Oikeus.TOSITE_SELAUS);
  const kirjoitus = await vaatiKirjanpitoOikeus(Oikeus.TOSITE_MUOKKAUS);

  server.get("/kumppanit", { preHandler: luku }, async (request) => {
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
    { preHandler: luku },
    async (request, reply) => {
      const [k] = await db
        .select()
        .from(kumppani)
        .where(eq(kumppani.id, parseInt(request.params.id, 10)));
      if (!k) return reply.status(404).send({ virhe: "Kumppania ei löydy" });
      return k;
    }
  );

  server.post("/kumppanit", { preHandler: kirjoitus }, async (request, reply) => {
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
    { preHandler: kirjoitus },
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

  server.delete<{ Params: { id: string } }>(
    "/kumppanit/:id",
    { preHandler: kirjoitus },
    async (request, reply) => {
      const id = parseInt(request.params.id, 10);
      if (isNaN(id)) return reply.status(400).send({ virhe: "Virheellinen ID" });

      const [t] = await db
        .select({ lkm: sql<number>`COUNT(*)::int` })
        .from(tosite)
        .where(eq(tosite.kumppani, id));
      const [v] = await db
        .select({ lkm: sql<number>`COUNT(*)::int` })
        .from(vienti)
        .where(eq(vienti.kumppani, id));

      const yhtLkm = (t?.lkm ?? 0) + (v?.lkm ?? 0);
      if (yhtLkm > 0) {
        return reply.status(409).send({
          virhe: `Kumppania ei voi poistaa — siihen viittaa ${yhtLkm} tosite tai vienti`,
        });
      }

      await db.delete(kumppani).where(eq(kumppani.id, id));
      return reply.status(204).send();
    }
  );
};
