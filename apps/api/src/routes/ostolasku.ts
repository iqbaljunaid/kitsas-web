/**
 * Ostolasku-reitti
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { tosite } from "../db/schema.js";
import { and, eq, gte, lte } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { TositeTila, Oikeus } from "@kitsas/domain";

export const ostolaskutRoutes: FastifyPluginAsync = async (server) => {
  const luku = await vaatiKirjanpitoOikeus(Oikeus.TOSITE_SELAUS);
  server.get(
    "/ostolasku",
    { preHandler: luku },
    async (request) => {
      const q = request.query as {
        alkupvm?: string;
        loppupvm?: string;
        kumppani?: string;
      };

      const ehdot = [gte(tosite.tila, TositeTila.KIRJANPIDOSSA)];
      if (q.alkupvm) ehdot.push(gte(tosite.pvm, q.alkupvm));
      if (q.loppupvm) ehdot.push(lte(tosite.pvm, q.loppupvm));
      if (q.kumppani)
        ehdot.push(eq(tosite.kumppani, parseInt(q.kumppani, 10)));

      return db
        .select({
          id: tosite.id,
          pvm: tosite.pvm,
          tila: tosite.tila,
          otsikko: tosite.otsikko,
          kumppani: tosite.kumppani,
          erapvm: tosite.erapvm,
          viite: tosite.viite,
        })
        .from(tosite)
        .where(and(...ehdot))
        .orderBy(tosite.pvm);
    }
  );
};
