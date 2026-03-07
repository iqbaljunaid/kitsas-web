/**
 * Raportit-reitti — raportit.json DSL -pohjaiset kirjanpitoraportit
 *
 * GET /raportit           — lista saatavilla olevista raporteista
 * GET /raportit/:tyyppi   — suorita raportti (?alkupvm=&loppupvm=&kieli=en&fmt=json|csv)
 */
import type { FastifyPluginAsync } from "fastify";
import { vaatiKirjanpitoOikeus } from "../auth/middleware.js";
import { db } from "../db/client.js";
import { vienti, tosite, tili } from "../db/schema.js";
import { and, eq, gte, lte, sql } from "drizzle-orm";
import { TositeTila, Oikeus } from "@kitsas/domain";
import {
  muodostaRaportti,
  raporttiLista,
} from "../services/raportti.js";
import { buildRaporttiPdfAsync } from "../services/pdfRaportti.js";

async function haeKirjanpitoTyyppi(bookId: string): Promise<string> {
  const rows = (await db.execute(
    sql`SELECT tyyppi FROM public.kirjanpito WHERE id = ${bookId} LIMIT 1`
  )) as Array<{ tyyppi: string }>;
  return rows[0]?.tyyppi ?? "yritys";
}

export const raporttiRoutes: FastifyPluginAsync = async (server) => {
  const auth = { preHandler: await vaatiKirjanpitoOikeus(Oikeus.RAPORTIT) };

  // GET /raportit — lista raporteista
  server.get("/raportit", auth, async (request) => {
    const { bookId } = request;
    const kieli = (request.query as { kieli?: string }).kieli ?? "en";
    const tyyppi = bookId ? await haeKirjanpitoTyyppi(bookId) : "yritys";
    return raporttiLista(tyyppi, kieli);
  });

  // GET /raportit/:tyyppi — suorita raportti
  server.get<{
    Params: { tyyppi: string };
    Querystring: {
      alkupvm?: string;
      loppupvm?: string;
      kieli?: string;
      fmt?: string;
      kohdennus?: string;
    };
  }>("/raportit/:tyyppi", auth, async (request, reply) => {
    const { tyyppi } = request.params;
    const {
      alkupvm,
      loppupvm,
      kieli = "en",
      fmt = "json",
    } = request.query;

    if (!alkupvm || !loppupvm) {
      return reply.status(400).send({ virhe: "alkupvm ja loppupvm vaaditaan" });
    }

    const { bookId } = request;
    const kirjanpitoTyyppi = bookId
      ? await haeKirjanpitoTyyppi(bookId)
      : "yritys";

    // Hae tilikohtaiset saldot
    const saldoRows = await db
      .select({
        tilinro: vienti.tili,
        debetYht: sql<string>`SUM(COALESCE(${vienti.debetsnt}, 0))`,
        kreditYht: sql<string>`SUM(COALESCE(${vienti.kreditsnt}, 0))`,
      })
      .from(vienti)
      .innerJoin(tosite, eq(vienti.tosite, tosite.id))
      .where(
        and(
          gte(vienti.pvm, alkupvm),
          lte(vienti.pvm, loppupvm),
          gte(tosite.tila, TositeTila.KIRJANPIDOSSA)
        )
      )
      .groupBy(vienti.tili)
      .orderBy(vienti.tili);

    // Hae tilien nimet
    const tilit = await db
      .select({ numero: tili.numero, json: tili.json })
      .from(tili);

    const tiliNimet = new Map<number, string>(
      tilit.map((t) => {
        let nimi = "";
        if (t.json) {
          try {
            const j = JSON.parse(t.json) as Record<string, unknown>;
            const nimiObj = j["nimi"] as Record<string, string> | undefined;
            nimi =
              nimiObj?.[kieli] ??
              nimiObj?.["fi"] ??
              nimiObj?.["en"] ??
              "";
          } catch {
            /* ignore */
          }
        }
        return [t.numero, nimi];
      })
    );

    const saldot = saldoRows
      .filter((r) => r.tilinro !== null)
      .map((r) => ({
        tilinro: r.tilinro!,
        nimi: tiliNimet.get(r.tilinro!) ?? `Tili ${r.tilinro}`,
        saldo: Number(r.kreditYht) - Number(r.debetYht),
      }));

    const raportti = muodostaRaportti(
      kirjanpitoTyyppi,
      tyyppi,
      alkupvm,
      loppupvm,
      kieli,
      saldot
    );

    if (!raportti) {
      return reply.status(404).send({ virhe: `Raporttia '${tyyppi}' ei löydy` });
    }

    if (fmt === "pdf") {
      // Fetch company name for the report header
      const asetukset = await db.execute(sql`SELECT avain, arvo FROM "Asetus"`);
      const aset = Object.fromEntries(
        (asetukset as unknown as Array<{ avain: string; arvo: string | null }>).map((a) => [
          a.avain,
          a.arvo ?? "",
        ])
      );

      const pdf = await buildRaporttiPdfAsync({
        nimi: raportti.nimi,
        alkupvm: raportti.alkupvm,
        loppupvm: raportti.loppupvm,
        rivit: raportti.rivit,
        yritysNimi: aset["nimi"] ?? undefined,
      });

      const safeName = tyyppi.replace(/\//g, "_");
      return reply
        .header("Content-Type", "application/pdf")
        .header(
          "Content-Disposition",
          `attachment; filename="${safeName}_${alkupvm}_${loppupvm}.pdf"`
        )
        .send(pdf);
    }

    if (fmt === "csv") {
      const rivit = raportti.rivit.flatMap((r) => {
        const paarivi = `"${r.label}",${r.saldo / 100}`;
        const tilirivit = (r.tilit ?? []).map(
          (t) => `"  ${t.numero} ${t.nimi}",${t.saldo / 100}`
        );
        return [paarivi, ...tilirivit];
      });
      const csv = ["Label,Amount EUR", ...rivit].join("\n");
      return reply
        .header("Content-Type", "text/csv; charset=utf-8")
        .header(
          "Content-Disposition",
          `attachment; filename="${tyyppi.replace("/", "_")}_${alkupvm}_${loppupvm}.csv"`
        )
        .send(csv);
    }

    return raportti;
  });
};
