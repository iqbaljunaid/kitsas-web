/**
 * Init-reitti — kirjanpidon alustus ja perustiedot
 * GET /init — palauttaa kaikki perustiedot (tilit, tilikaudet, asetukset, kohdennus)
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { tili, tilikausi, asetus, kohdennus, otsikko } from "../db/schema.js";
import { vaatiKirjautuminen } from "../auth/middleware.js";

export const initRoutes: FastifyPluginAsync = async (server) => {
  server.get("/init", { preHandler: vaatiKirjautuminen }, async () => {
    const [tilit, tilikaudet, asetukset, kohdennukset, otsikot] =
      await Promise.all([
        db.select().from(tili).orderBy(tili.numero),
        db.select().from(tilikausi).orderBy(tilikausi.alkaa),
        db.select().from(asetus),
        db.select().from(kohdennus).orderBy(kohdennus.id),
        db.select().from(otsikko).orderBy(otsikko.numero),
      ]);

    return {
      tilit,
      otsikot,
      tilikaudet,
      asetukset: Object.fromEntries(asetukset.map((a) => [a.avain, a.arvo])),
      kohdennukset,
    };
  });
};
