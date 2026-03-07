/**
 * Era-reitti — avoimet erät (maksusuoritukset)
 * GET /era           — avoimet erät
 * POST /era/:id/suorita — merkitse suoritetuksi
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { vienti, tosite } from "../db/schema.js";
import { and, eq, isNull, sql } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { TositeTila, Oikeus } from "@kitsas/domain";

export const eraRoutes: FastifyPluginAsync = async (server) => {
  const auth = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.MAKSETTAVAT) };

  // Avoimet erät — viennit joilla on eraid mutta joihin ei ole täyttä suoritusta
  server.get("/era", auth, async (request) => {
    const q = request.query as {
      kumppani?: string;
      alkupvm?: string;
      loppupvm?: string;
    };

    // Yksinkertainen toteutus: palauta myynti- ja osto-viennit eräkäsittelyyn
    const ehdot = [
      sql`${vienti.eraid} IS NULL`,
      sql`(${vienti.debetsnt} > 0 OR ${vienti.kreditsnt} > 0)`,
      eq(tosite.tila, TositeTila.KIRJANPIDOSSA),
    ];

    if (q.kumppani)
      ehdot.push(eq(vienti.kumppani, parseInt(q.kumppani, 10)));

    return db
      .select({
        id: vienti.id,
        tosite: vienti.tosite,
        pvm: vienti.pvm,
        tili: vienti.tili,
        kumppani: vienti.kumppani,
        debetsnt: vienti.debetsnt,
        kreditsnt: vienti.kreditsnt,
        selite: vienti.selite,
      })
      .from(vienti)
      .innerJoin(tosite, eq(vienti.tosite, tosite.id))
      .where(and(...ehdot))
      .orderBy(vienti.pvm)
      .limit(500);
  });
};
