/**
 * Asetukset-reitti — kirjanpidon asetukset
 * GET  /asetukset          — kaikki asetukset
 * GET  /asetukset/:avain   — yksittäinen asetus
 * PUT  /asetukset/:avain   — tallenna asetus
 * DELETE /asetukset/:avain — poista asetus
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { asetus } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { Oikeus } from "@kitsas/domain";

export const asetuksetRoutes: FastifyPluginAsync = async (server) => {
  const luku = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.TOSITE_SELAUS) };
  const kirjoitus = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.PERUSASETUKSET) };

  server.get("/asetukset", luku, async () => {
    const rivit = await db.select().from(asetus);
    // Palauta avain-arvo-karttana
    return Object.fromEntries(rivit.map((r) => [r.avain, r.arvo]));
  });

  server.get<{ Params: { avain: string } }>(
    "/asetukset/:avain",
    luku,
    async (request, reply) => {
      const [a] = await db
        .select()
        .from(asetus)
        .where(eq(asetus.avain, request.params.avain));
      if (!a) return reply.status(404).send({ virhe: "Asetusta ei löydy" });
      return a;
    }
  );

  server.put<{ Params: { avain: string } }>(
    "/asetukset/:avain",
    kirjoitus,
    async (request) => {
      const body = request.body as { arvo: string };
      await db
        .insert(asetus)
        .values({ avain: request.params.avain, arvo: body.arvo })
        .onConflictDoUpdate({
          target: asetus.avain,
          set: { arvo: body.arvo },
        });
      return { ok: true };
    }
  );

  server.delete<{ Params: { avain: string } }>(
    "/asetukset/:avain",
    kirjoitus,
    async (request, reply) => {
      await db.delete(asetus).where(eq(asetus.avain, request.params.avain));
      return reply.status(204).send();
    }
  );
};
