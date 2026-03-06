/**
 * Asiakkaat-reitti — laskutusasiakkaat (subset of kumppanit)
 * GET /asiakkaat    — kumppanit joilla on avoin lasku tai aiempi myyntilasku
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { kumppani, tosite } from "../db/schema.js";
import { eq, inArray, sql } from "drizzle-orm";
import { vaatiKirjautuminen } from "../auth/middleware.js";

export const asiakkaatRoutes: FastifyPluginAsync = async (server) => {
  server.get(
    "/asiakkaat",
    { preHandler: vaatiKirjautuminen },
    async (request) => {
      const q = (request.query as { haku?: string }).haku;
      // Palauta kumppanit jotka esiintyvät myyntitositteissa
      const subquery = db
        .selectDistinct({ kumppaniId: tosite.kumppani })
        .from(tosite)
        .where(sql`${tosite.tyyppi} IN (1, 2, 3, 4)`); // myyntilaskutyypit

      let kysely = db
        .select()
        .from(kumppani)
        .where(inArray(kumppani.id, subquery));

      return kysely.orderBy(kumppani.nimi).limit(200);
    }
  );
};
