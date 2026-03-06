/**
 * Toimittajat-reitti — ostolaskutoimittajat (subset of kumppanit)
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { kumppani, tosite } from "../db/schema.js";
import { inArray, sql } from "drizzle-orm";
import { vaatiKirjautuminen } from "../auth/middleware.js";

export const toimittajatRoutes: FastifyPluginAsync = async (server) => {
  server.get(
    "/toimittajat",
    { preHandler: vaatiKirjautuminen },
    async () => {
      const subquery = db
        .selectDistinct({ kumppaniId: tosite.kumppani })
        .from(tosite)
        .where(sql`${tosite.tyyppi} IN (5, 6, 7)`); // ostolaskutyypit

      return db
        .select()
        .from(kumppani)
        .where(inArray(kumppani.id, subquery))
        .orderBy(kumppani.nimi)
        .limit(200);
    }
  );
};
