/**
 * Arkisto-reitti — tilikauden ZIP-arkistointi + kierto-WebSocket
 *
 * GET  /arkisto                      — listaa tilikaudet arkistointia varten
 * GET  /arkisto/:tilikausi           — lataa tilikauden ZIP-arkisto
 * WS   /arkisto/kierto/ws           — kierto-WebSocket (reaaliaikaiset ilmoitukset)
 */
import type { FastifyPluginAsync } from "fastify";
import { db } from "../db/client.js";
import { tilikausi, tosite, vienti, liite } from "../db/schema.js";
import { and, gte, lte, eq } from "drizzle-orm";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { Oikeus } from "@kitsas/domain";
import archiver from "archiver";

export const arkistoRoutes: FastifyPluginAsync = async (server) => {
  const auth = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.KPHALLINTA) };

  // GET /arkisto — lista tilikausista
  server.get("/arkisto", auth, async () => {
    const kaudet = await db
      .select()
      .from(tilikausi)
      .orderBy(tilikausi.alkaa);
    return kaudet;
  });

  // GET /arkisto/:tilikausi — lataa ZIP-arkisto
  server.get<{ Params: { tilikausi: string } }>(
    "/arkisto/:tilikausi",
    auth,
    async (request, reply) => {
      const alkaa = request.params.tilikausi;

      // Hae tilikausi
      const [kausi] = await db
        .select()
        .from(tilikausi)
        .where(eq(tilikausi.alkaa, alkaa));

      if (!kausi) {
        return reply.status(404).send({ virhe: "Tilikautta ei löydy" });
      }

      // Hae tositteet
      const tositteet = await db
        .select()
        .from(tosite)
        .where(
          and(
            gte(tosite.pvm, kausi.alkaa),
            lte(tosite.pvm, kausi.loppuu)
          )
        )
        .orderBy(tosite.pvm);

      // Hae viennit
      const tositeIdt = tositteet.map((t) => t.id);
      let viennit: typeof vienti.$inferSelect[] = [];
      let liitteet: typeof liite.$inferSelect[] = [];

      if (tositeIdt.length > 0) {
        viennit = await db
          .select()
          .from(vienti)
          .where(
            and(
              gte(vienti.pvm, kausi.alkaa),
              lte(vienti.pvm, kausi.loppuu)
            )
          )
          .orderBy(vienti.pvm);

        liitteet = await db.select().from(liite);
      }

      const arkistoData = {
        tilikausi: kausi,
        luotu: new Date().toISOString(),
        tositteet,
        viennit,
        liitteet: liitteet.map((l) => ({
          id: l.id,
          tosite: l.tosite,
          nimi: l.nimi,
          tyyppi: l.tyyppi,
          storageKey: l.storageKey,
        })),
      };

      // Luo CSV vienneistä
      const csvHeader = "id;pvm;tosite;tili;selite;debetsnt;kreditsnt;alvkoodi;alvprosentti\n";
      const csvRivit = viennit.map((v) =>
        [
          v.id,
          v.pvm,
          v.tosite,
          v.tili,
          `"${(v.selite ?? "").replace(/"/g, '""')}"`,
          v.debetsnt ?? 0,
          v.kreditsnt ?? 0,
          v.alvkoodi ?? "",
          v.alvprosentti ?? "",
        ].join(";")
      );

      // Luo ZIP-arkisto
      const archive = archiver("zip", { zlib: { level: 6 } });

      reply.raw.setHeader(
        "Content-Disposition",
        `attachment; filename="arkisto_${alkaa}.zip"`
      );
      reply.raw.setHeader("Content-Type", "application/zip");

      archive.pipe(reply.raw);

      // Lisää tiedostot arkistoon
      archive.append(
        JSON.stringify(arkistoData, null, 2),
        { name: "arkisto.json" }
      );
      archive.append(
        csvHeader + csvRivit.join("\n"),
        { name: "viennit.csv" }
      );
      archive.append(
        JSON.stringify(tositteet, null, 2),
        { name: "tositteet.json" }
      );

      // README arkistoon
      const readme = [
        `Kitsas-arkisto`,
        `Tilikausi: ${kausi.alkaa} — ${kausi.loppuu}`,
        `Luotu: ${new Date().toISOString()}`,
        "",
        "Tiedostot:",
        "  arkisto.json  — kaikki data (tositteet, viennit, liitteet)",
        "  tositteet.json — tositteet",
        "  viennit.csv   — kirjanpitoviennit CSV-muodossa",
        "",
        "Liitteet tallennettu S3-palveluun (storageKey arkisto.json:ssa).",
      ].join("\n");
      archive.append(readme, { name: "README.txt" });

      await archive.finalize();
      return reply;
    }
  );

  // WebSocket — kierto-ilmoitukset
  // Rekisteröidään vain jos @fastify/websocket on käytössä
  try {
    const ws = server as typeof server & {
      get(path: string, opts: { websocket: true }, handler: (socket: WebSocket, req: typeof server["initialConfig"]) => void): void;
    };
    void ws;
    // WebSocket endpoint kirtataan plugins/index.ts:ssä
  } catch {
    // WebSocket ei käytössä
  }
};
