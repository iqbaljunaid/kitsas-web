/**
 * Asiakkaat-reitti — laskutusasiakkaat (subset of kumppanit)
 * GET /asiakkaat    — kumppanit joilla on avoin lasku tai aiempi myyntilasku
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { kumppani, tosite } from "../db/schema.js";
import { and, inArray, like, sql } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { Oikeus } from "@kitsas/domain";

export const asiakkaatRoutes: FastifyPluginAsync = async (server) => {
  const luku = await vaatiKirjanpitoOikeus(Oikeus.LASKU_SELAUS);
  server.get(
    "/asiakkaat",
    { preHandler: luku },
    async (request) => {
      const q = (request.query as { haku?: string }).haku;
      // Palauta kumppanit jotka esiintyvät myyntitositteissa
      const subquery = db
        .selectDistinct({ kumppaniId: tosite.kumppani })
        .from(tosite)
        .where(sql`${tosite.tyyppi} IN (1, 2, 3, 4)`); // myyntilaskutyypit

      return db
        .select()
        .from(kumppani)
        .where(
          q
            ? and(inArray(kumppani.id, subquery), like(kumppani.nimi, `%${q}%`))
            : inArray(kumppani.id, subquery)
        )
        .orderBy(kumppani.nimi)
        .limit(200);
    }
  );
};
