/**
 * Budjetti-reitti — tilikausikohtainen budjetti
 * GET  /budjetti/:tilikausi
 * PUT  /budjetti/:tilikausi
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { budjetti } from "../db/schema.js";
import { eq } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { Oikeus } from "@kitsas/domain";

export const budjettiRoutes: FastifyPluginAsync = async (server) => {
  const auth = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.BUDJETTI) };

  server.get<{ Params: { tilikausi: string } }>(
    "/budjetti/:tilikausi",
    auth,
    async (request) => {
      return db
        .select()
        .from(budjetti)
        .where(eq(budjetti.tilikausi, request.params.tilikausi));
    }
  );

  server.put<{ Params: { tilikausi: string } }>(
    "/budjetti/:tilikausi",
    auth,
    async (request, reply) => {
      const rivit = request.body as Array<{
        kohdennus: number;
        tili: number;
        sentti: number;
      }>;

      await db
        .delete(budjetti)
        .where(eq(budjetti.tilikausi, request.params.tilikausi));

      if (rivit.length > 0) {
        await db.insert(budjetti).values(
          rivit.map((r) => ({
            tilikausi: request.params.tilikausi,
            kohdennus: r.kohdennus,
            tili: r.tili,
            sentti: BigInt(r.sentti),
          }))
        );
      }

      return reply.status(204).send();
    }
  );
};
