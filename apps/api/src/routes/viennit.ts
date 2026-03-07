/**
 * Viennit-reitti — kirjanpitoviennit suoraan ilman tositetta
 * GET /viennit?alkupvm=&loppupvm=&tili=&kohdennus=
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { vienti } from "../db/schema.js";
import { and, eq, gte, lte } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { Oikeus } from "@kitsas/domain";

export const viennitRoutes: FastifyPluginAsync = async (server) => {
  const luku = await vaatiKirjanpitoOikeus(Oikeus.TOSITE_SELAUS);
  server.get(
    "/viennit",
    { preHandler: luku },
    async (request) => {
      const q = request.query as {
        alkupvm?: string;
        loppupvm?: string;
        tili?: string;
        kohdennus?: string;
      };
      const ehdot = [];
      if (q.alkupvm) ehdot.push(gte(vienti.pvm, q.alkupvm));
      if (q.loppupvm) ehdot.push(lte(vienti.pvm, q.loppupvm));
      if (q.tili) ehdot.push(eq(vienti.tili, parseInt(q.tili, 10)));
      if (q.kohdennus)
        ehdot.push(eq(vienti.kohdennus, parseInt(q.kohdennus, 10)));

      return db
        .select()
        .from(vienti)
        .where(ehdot.length ? and(...ehdot) : undefined)
        .orderBy(vienti.pvm);
    }
  );
};
