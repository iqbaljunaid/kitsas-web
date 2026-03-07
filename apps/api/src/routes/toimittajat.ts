/**
 * Toimittajat-reitti — ostolaskutoimittajat (subset of kumppanit)
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { kumppani, tosite } from "../db/schema.js";
import { and, inArray, like, sql } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { Oikeus } from "@kitsas/domain";

export const toimittajatRoutes: FastifyPluginAsync = async (server) => {
  const luku = await vaatiKirjanpitoOikeus(Oikeus.TOSITE_SELAUS);
  server.get(
    "/toimittajat",
    { preHandler: luku },
    async (request) => {
      const q = (request.query as { haku?: string }).haku;
      const subquery = db
        .selectDistinct({ kumppaniId: tosite.kumppani })
        .from(tosite)
        .where(sql`${tosite.tyyppi} IN (5, 6, 7)`); // ostolaskutyypit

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
