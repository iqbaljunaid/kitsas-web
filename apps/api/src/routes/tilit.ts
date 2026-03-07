/**
 * Tilit-reitti — tilikartta
 * GET    /tilit          — kaikki tilit
 * GET    /tilit/:numero  — yksittäinen tili
 * POST   /tilit          — uusi tili
 * PUT    /tilit/:numero  — päivitä tili (nimi, tyyppi, iban)
 * DELETE /tilit/:numero  — poista tili (409 jos käytössä)
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { tili, otsikko, vienti } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { Oikeus } from "@kitsas/domain";

export const tilitRoutes: FastifyPluginAsync = async (server) => {
  const luku = await vaatiKirjanpitoOikeus(Oikeus.TOSITE_SELAUS);
  const kirjoitus = await vaatiKirjanpitoOikeus(Oikeus.PERUSASETUKSET);

  server.get("/tilit", { preHandler: luku }, async () => {
    const rows = await db.select().from(tili).orderBy(tili.numero);
    const otsikot = await db.select().from(otsikko).orderBy(otsikko.numero);
    return { tilit: rows, otsikot };
  });

  server.get<{ Params: { numero: string } }>(
    "/tilit/:numero",
    { preHandler: luku },
    async (request, reply) => {
      const numero = parseInt(request.params.numero, 10);
      const [t] = await db.select().from(tili).where(eq(tili.numero, numero));
      if (!t) return reply.status(404).send({ virhe: "Tiliä ei löydy" });
      return t;
    }
  );

  server.post<{
    Body: {
      numero: number;
      tyyppi: string;
      nimi?: { fi?: string; sv?: string; en?: string } | undefined;
      iban?: string | undefined;
    };
  }>("/tilit", { preHandler: kirjoitus }, async (request, reply) => {
    const body = request.body;
    const [existing] = await db
      .select()
      .from(tili)
      .where(eq(tili.numero, body.numero));
    if (existing) return reply.status(409).send({ virhe: "Tili on jo olemassa" });
    await db.insert(tili).values({
      numero: body.numero,
      tyyppi: body.tyyppi,
      iban: body.iban,
      json: JSON.stringify({ nimi: body.nimi ?? {} }),
      muokattu: new Date(),
    });
    return reply.status(201).send({ numero: body.numero });
  });

  server.put<{ Params: { numero: string } }>(
    "/tilit/:numero",
    { preHandler: kirjoitus },
    async (request, reply) => {
      const numero = parseInt(request.params.numero, 10);
      const body = request.body as {
        tyyppi?: string | undefined;
        iban?: string | undefined;
        nimi?: { fi?: string; sv?: string; en?: string } | undefined;
      };
      const [existing] = await db
        .select()
        .from(tili)
        .where(eq(tili.numero, numero));
      if (!existing)
        return reply.status(404).send({ virhe: "Tiliä ei löydy" });

      let existingJson: Record<string, unknown> = {};
      try {
        existingJson = existing.json
          ? (JSON.parse(existing.json) as Record<string, unknown>)
          : {};
      } catch {
        /* virheellinen JSON — aloita tyhjästä */
      }
      if (body.nimi !== undefined) existingJson.nimi = body.nimi;

      await db
        .update(tili)
        .set({
          tyyppi: body.tyyppi ?? existing.tyyppi,
          iban: body.iban !== undefined ? body.iban : existing.iban,
          json: JSON.stringify(existingJson),
          muokattu: new Date(),
        })
        .where(eq(tili.numero, numero));
      return { numero };
    }
  );

  server.delete<{ Params: { numero: string } }>(
    "/tilit/:numero",
    { preHandler: kirjoitus },
    async (request, reply) => {
      const numero = parseInt(request.params.numero, 10);
      const [existing] = await db
        .select()
        .from(tili)
        .where(eq(tili.numero, numero));
      if (!existing)
        return reply.status(404).send({ virhe: "Tiliä ei löydy" });

      const [inUse] = await db
        .select()
        .from(vienti)
        .where(eq(vienti.tili, numero))
        .limit(1);
      if (inUse)
        return reply.status(409).send({
          virhe: "Tiliä ei voi poistaa, koska se on käytössä kirjauksissa",
        });

      await db.delete(tili).where(eq(tili.numero, numero));
      return reply.status(204).send();
    }
  );
};
