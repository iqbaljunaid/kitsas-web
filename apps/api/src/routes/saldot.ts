/**
 * Saldot-reitti — tilien saldot
 * GET /saldot?alkupvm=&loppupvm=&kohdennus=
 *
 * Palauttaa tileittäin debet- ja kredit-summat annetulla aikavälillä.
 * Käytetään raporteissa ja kirjauseditorissa taseen tarkistukseen.
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { vienti, tosite } from "../db/schema.js";
import { and, eq, gte, lte, sql } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { TositeTila, Oikeus } from "@kitsas/domain";

export const saldotRoutes: FastifyPluginAsync = async (server) => {
  const luku = await vaatiKirjanpitoOikeus(Oikeus.TOSITE_SELAUS);
  server.get(
    "/saldot",
    { preHandler: luku },
    async (request) => {
      const q = request.query as {
        alkupvm?: string;
        loppupvm?: string;
        kohdennus?: string;
        tili?: string;
      };

      const ehdot = [gte(tosite.tila, TositeTila.KIRJANPIDOSSA)];
      if (q.alkupvm) ehdot.push(gte(vienti.pvm, q.alkupvm));
      if (q.loppupvm) ehdot.push(lte(vienti.pvm, q.loppupvm));
      if (q.kohdennus)
        ehdot.push(eq(vienti.kohdennus, parseInt(q.kohdennus, 10)));
      if (q.tili) ehdot.push(eq(vienti.tili, parseInt(q.tili, 10)));

      const saldot = await db
        .select({
          tili: vienti.tili,
          debetYht: sql<string>`SUM(COALESCE(${vienti.debetsnt}, 0))`,
          kreditYht: sql<string>`SUM(COALESCE(${vienti.kreditsnt}, 0))`,
        })
        .from(vienti)
        .innerJoin(tosite, eq(vienti.tosite, tosite.id))
        .where(and(...ehdot))
        .groupBy(vienti.tili)
        .orderBy(vienti.tili);

      return saldot;
    }
  );
};
